package com.vvfoods.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.vvfoods.config.ApiException;
import com.vvfoods.config.AppProps;
import com.vvfoods.model.Order;
import com.vvfoods.model.User;
import com.vvfoods.repo.OrderRepo;
import com.vvfoods.web.Dto;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Map;
import java.util.UUID;

/**
 * Razorpay integration. The amount always comes from the order in the database.
 * If RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET are not set, a "demo" gateway is used so the flow can be tested locally.
 */
@Service
public class PaymentService {
    private static final Logger log = LoggerFactory.getLogger(PaymentService.class);
    private final AppProps.Razorpay cfg;
    private final OrderRepo orders;
    private final OrderService orderService;
    private final ObjectMapper json;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();

    public PaymentService(AppProps props, OrderRepo orders, OrderService orderService, ObjectMapper json) {
        this.cfg = props.razorpay(); this.orders = orders; this.orderService = orderService; this.json = json;
    }

    public Dto.RazorpayStart start(String orderId, User me) {
        Order o = orders.findById(orderId).filter(x -> x.customerId.equals(me.id)).orElseThrow(() -> ApiException.notFound("Order not found"));
        if (!"payment_pending".equals(o.status)) throw ApiException.bad("Order can no longer be paid");
        long amount = Math.round(o.grandTotal * 100);
        Dto.RazorpayStart s = new Dto.RazorpayStart();
        if (o.razorpayOrderId == null) {
            if (cfg.configured()) {
                try {
                    String body = json.writeValueAsString(Map.of("amount", amount, "currency", "INR", "receipt", "VV" + o.orderNo,
                            "notes", Map.of("order_id", o.id)));
                    HttpRequest req = HttpRequest.newBuilder(URI.create("https://api.razorpay.com/v1/orders"))
                            .header("Authorization", "Basic " + Base64.getEncoder().encodeToString((cfg.keyId() + ":" + cfg.keySecret()).getBytes(StandardCharsets.UTF_8)))
                            .header("Content-Type", "application/json").timeout(Duration.ofSeconds(20))
                            .POST(HttpRequest.BodyPublishers.ofString(body)).build();
                    HttpResponse<String> res = http.send(req, HttpResponse.BodyHandlers.ofString());
                    if (res.statusCode() >= 300) { log.error("Razorpay error {}: {}", res.statusCode(), res.body()); throw ApiException.bad("Could not start payment. Please try again."); }
                    o.razorpayOrderId = json.readTree(res.body()).get("id").asText();
                } catch (ApiException e) { throw e; }
                catch (Exception e) { log.error("Razorpay call failed", e); throw ApiException.bad("Could not reach the payment gateway. Please try again."); }
            } else {
                o.razorpayOrderId = "order_demo_" + UUID.randomUUID().toString().substring(0, 10);
            }
            orders.save(o);
        }
        s.demo = !cfg.configured();
        s.keyId = cfg.configured() ? cfg.keyId() : "rzp_test_demo";
        s.razorpayOrderId = o.razorpayOrderId; s.amount = amount; s.orderNo = o.orderNo;
        s.name = o.contactName; s.phone = o.contactPhone; s.email = me.email;
        return s;
    }

    public void verify(Dto.VerifyPayment p) {
        if (p.razorpayOrderId == null || p.razorpayPaymentId == null) throw ApiException.bad("Invalid payment response");
        if (cfg.configured()) {
            String expected = hmac(cfg.keySecret(), p.razorpayOrderId + "|" + p.razorpayPaymentId);
            if (p.razorpaySignature == null || !MessageDigest.isEqual(expected.getBytes(), p.razorpaySignature.getBytes()))
                throw ApiException.bad("Payment verification failed");
        } else if (!p.razorpayOrderId.startsWith("order_demo_")) {
            throw ApiException.bad("Payment verification failed");
        }
        orderService.markPaid(p.razorpayOrderId, p.razorpayPaymentId, null);
    }

    /** Razorpay webhook (payment.captured / order.paid). Signature = HMAC-SHA256(raw body, webhook secret). */
    public void webhook(String rawBody, String signature) {
        String secret = cfg.webhookSecret();
        if (secret == null || secret.isBlank()) throw ApiException.forbidden("Webhook not configured");
        String expected = hmac(secret, rawBody);
        if (signature == null || !MessageDigest.isEqual(expected.getBytes(), signature.getBytes())) throw ApiException.forbidden("Bad signature");
        try {
            JsonNode root = json.readTree(rawBody);
            String event = root.path("event").asText();
            if (!event.equals("payment.captured") && !event.equals("order.paid")) return;
            JsonNode pay = root.path("payload").path("payment").path("entity");
            String rzpOrder = pay.path("order_id").asText(null);
            if (rzpOrder == null) return;
            orderService.markPaid(rzpOrder, pay.path("id").asText(null), pay.path("amount").asLong());
        } catch (ApiException e) { log.warn("Webhook ignored: {}", e.getMessage()); }
        catch (Exception e) { log.error("Webhook parse error", e); }
    }

    private static String hmac(String key, String data) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(key.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            return HexFormat.of().formatHex(mac.doFinal(data.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) { throw new IllegalStateException(e); }
    }
}
