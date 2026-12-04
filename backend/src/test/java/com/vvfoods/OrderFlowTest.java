package com.vvfoods;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.vvfoods.model.RestaurantSettings;
import com.vvfoods.repo.SettingsRepo;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/** End-to-end: register → address → quote → order → admin → rider → OTP delivery, plus security checks. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class OrderFlowTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired SettingsRepo settings;

    @BeforeEach
    void open24h() {
        RestaurantSettings s = settings.findById(1).orElseThrow();
        s.isOpen = true; s.openTime = "00:00"; s.closeTime = "00:00";
        settings.save(s);
    }

    /** 8 random digits for unique test mobile numbers (System.nanoTime() can be shorter than 13 digits on some machines). */
    private static String rnd8() { return String.format("%08d", java.util.concurrent.ThreadLocalRandom.current().nextInt(100_000_000)); }

    private JsonNode call(String method, String url, String token, Object body, int expect) throws Exception {
        var req = request(org.springframework.http.HttpMethod.valueOf(method), url).contentType(MediaType.APPLICATION_JSON);
        if (token != null) req.header("Authorization", "Bearer " + token);
        if (body != null) req.content(json.writeValueAsString(body));
        ResultActions r = mvc.perform(req).andExpect(status().is(expect));
        String s = r.andReturn().getResponse().getContentAsString();
        return s.isBlank() ? null : json.readTree(s);
    }

    private String login(String id, String pw) throws Exception {
        return call("POST", "/api/auth/login", null, Map.of("identifier", id, "password", pw), 200).get("token").asText();
    }

    @Test
    void registrationValidatesAndRejectsDuplicates() throws Exception {
        String email = "u" + UUID.randomUUID().toString().substring(0, 6) + "@example.com";
        call("POST", "/api/auth/register", null, Map.of("full_name", "A", "email", email, "phone", "9876500000", "password", "abc12345"), 400);
        call("POST", "/api/auth/register", null, Map.of("full_name", "Asha", "email", email, "phone", "12345", "password", "abc12345"), 400);
        call("POST", "/api/auth/register", null, Map.of("full_name", "Asha", "email", email, "phone", "9876500000", "password", "short"), 400);
        JsonNode ok = call("POST", "/api/auth/register", null, Map.of("full_name", "Asha", "email", email, "phone", "+91 98765 00000", "password", "abc12345"), 200);
        assertThat(ok.get("profile").get("role").asText()).isEqualTo("customer");
        assertThat(ok.get("profile").get("phone").asText()).isEqualTo("+919876500000");
        assertThat(ok.get("profile").has("password_hash")).isFalse();
        call("POST", "/api/auth/register", null, Map.of("full_name", "Asha", "email", email.toUpperCase(), "phone", "9876500001", "password", "abc12345"), 409);
        login("9876500000", "abc12345");
        call("POST", "/api/auth/login", null, Map.of("identifier", email, "password", "wrong123"), 401);
    }

    @Test
    void fullOrderLifecycle() throws Exception {
        String email = "c" + UUID.randomUUID().toString().substring(0, 6) + "@example.com";
        String phone = "98" + rnd8();
        String c = call("POST", "/api/auth/register", null, Map.of("full_name", "Ravi Teja", "email", email, "phone", phone, "password", "pass1234"), 200).get("token").asText();
        String admin = login("owner@vvfoods.in", "Admin@123");
        String rider = login("ravi@vvfoods.in", "Rider@123");
        String riderId = call("GET", "/api/me", rider, null, 200).get("id").asText();

        // customers cannot use admin endpoints; anonymous users cannot order
        call("GET", "/api/admin/orders", c, null, 403);
        call("POST", "/api/orders", null, Map.of(), 401);

        String addr = call("POST", "/api/addresses", c, Map.of("label", "Home", "line", "Flat 1, Kondapur Main Road, Hyderabad", "lat", 17.4625, "lng", 78.3571), 200).get("id").asText();
        JsonNode menu = call("GET", "/api/menu", null, null, 200);
        String itemId = null;
        for (JsonNode m : menu) if (m.get("variants").isEmpty() && m.get("price").asDouble() > 200) { itemId = m.get("id").asText(); break; }
        var lines = java.util.List.of(Map.of("item_id", itemId, "qty", 2));

        JsonNode q = call("POST", "/api/orders/quote", c, Map.of("lines", lines, "address_id", addr, "coupon_code", "WELCOME50"), 200);
        assertThat(q.get("ok").asBoolean()).isTrue();
        assertThat(q.get("discount").asDouble()).isEqualTo(50.0);

        String orderId = call("POST", "/api/orders", c, Map.of("lines", lines, "address_id", addr, "coupon_code", "WELCOME50", "payment_method", "cod"), 200).get("id").asText();
        JsonNode ownItems = call("POST", "/api/orders/items", c, Map.of("ids", java.util.List.of(orderId)), 200);
        assertThat(ownItems.size()).isGreaterThan(0);
        String other = call("POST", "/api/auth/register", null, Map.of("full_name", "Other Customer", "email", "other" + UUID.randomUUID().toString().substring(0, 6) + "@example.com", "phone", "97" + rnd8(), "password", "pass1234"), 200).get("token").asText();
        assertThat(call("POST", "/api/orders/items", other, Map.of("ids", java.util.List.of(orderId)), 200).size()).isZero();
        call("POST", "/api/admin/order-items", c, Map.of("ids", java.util.List.of(orderId)), 403);
        String otp = call("GET", "/api/orders/" + orderId, c, null, 200).get("otp").asText();
        assertThat(otp).hasSize(4);

        call("POST", "/api/admin/orders/" + orderId + "/status", admin, Map.of("status", "preparing"), 400); // must accept first
        call("POST", "/api/admin/orders/" + orderId + "/status", admin, Map.of("status", "accepted"), 200);
        call("POST", "/api/rider/online", rider, Map.of("online", true), 200);
        call("POST", "/api/admin/orders/" + orderId + "/assign", admin, Map.of("rider_id", riderId), 200);
        call("POST", "/api/admin/orders/" + orderId + "/status", admin, Map.of("status", "ready"), 200);
        call("POST", "/api/rider/orders/" + orderId + "/action", rider, Map.of("action", "accept"), 200);
        call("POST", "/api/rider/orders/" + orderId + "/action", rider, Map.of("action", "picked_up"), 200);
        assertThat(call("GET", "/api/orders/" + orderId, rider, null, 200).get("otp").isNull()).isTrue(); // riders never see the OTP
        call("POST", "/api/rider/orders/" + orderId + "/complete", rider, Map.of("otp", "x"), 400);
        call("POST", "/api/rider/orders/" + orderId + "/complete", rider, Map.of("otp", otp), 200);

        JsonNode done = call("GET", "/api/orders/" + orderId, c, null, 200).get("order");
        assertThat(done.get("status").asText()).isEqualTo("delivered");
        assertThat(done.get("payment_status").asText()).isEqualTo("paid");

        // WELCOME50 cannot be used again
        JsonNode q2 = call("POST", "/api/orders/quote", c, Map.of("lines", lines, "address_id", addr, "coupon_code", "WELCOME50"), 200);
        assertThat(q2.get("coupon_error").isNull()).isFalse(); // WELCOME50 is one use, first order only
        call("POST", "/api/orders/" + orderId + "/review", c, Map.of("rating", 5, "comment", "Superb"), 200);
    }

    @Test
    void staffTakeawayOrderAndRiderEarnings() throws Exception {
        String admin = login("owner@vvfoods.in", "Admin@123");
        String rider = login("ravi@vvfoods.in", "Rider@123");
        String riderId = call("GET", "/api/me", rider, null, 200).get("id").asText();
        JsonNode menu = call("GET", "/api/menu", null, null, 200);
        String itemId = null;
        for (JsonNode m : menu) if (m.get("variants").isEmpty() && m.get("price").asDouble() < 100) { itemId = m.get("id").asText(); break; }
        var lines = java.util.List.of(Map.of("item_id", itemId, "qty", 1));

        // riders cannot place delivery orders; staff orders have no delivery/packaging fee and no minimum order
        call("POST", "/api/orders", rider, Map.of("lines", lines, "payment_method", "cod"), 400);
        JsonNode q = call("POST", "/api/rider/staff-orders/quote", rider, Map.of("lines", lines), 200);
        assertThat(q.get("ok").asBoolean()).isTrue();
        assertThat(q.get("delivery_fee").asDouble()).isZero();
        assertThat(q.get("packaging_fee").asDouble()).isZero();
        assertThat(q.get("tax").asDouble()).isGreaterThan(0);
        String id = call("POST", "/api/rider/staff-orders", rider, Map.of("lines", lines, "note", "less spicy"), 200).get("id").asText();
        // customers cannot use the staff endpoints
        String c = call("POST", "/api/auth/register", null, Map.of("full_name", "Staff Test", "email", "s" + UUID.randomUUID().toString().substring(0, 6) + "@example.com", "phone", "96" + rnd8(), "password", "pass1234"), 200).get("token").asText();
        call("POST", "/api/rider/staff-orders", c, Map.of("lines", lines), 403);

        JsonNode o = call("GET", "/api/orders/" + id, rider, null, 200).get("order");
        assertThat(o.get("order_type").asText()).isEqualTo("takeaway");
        assertThat(o.get("status").asText()).isEqualTo("placed");
        assertThat(o.get("grand_total").asDouble()).isEqualTo(q.get("grand_total").asDouble());
        assertThat(call("GET", "/api/rider/staff-orders", rider, null, 200).get(0).get("id").asText()).isEqualTo(id);

        call("POST", "/api/admin/orders/" + id + "/status", admin, Map.of("status", "delivered"), 400); // not ready yet
        call("POST", "/api/admin/orders/" + id + "/status", admin, Map.of("status", "accepted"), 200);
        call("POST", "/api/rider/online", rider, Map.of("online", true), 200);
        call("POST", "/api/admin/orders/" + id + "/assign", admin, Map.of("rider_id", riderId), 400); // no rider for takeaway
        call("POST", "/api/admin/orders/" + id + "/status", admin, Map.of("status", "preparing"), 200);
        call("POST", "/api/admin/orders/" + id + "/status", admin, Map.of("status", "ready"), 200);
        assertThat(call("GET", "/api/orders/" + id, rider, null, 200).get("order").get("status").asText()).isEqualTo("ready");
        call("POST", "/api/admin/orders/" + id + "/status", admin, Map.of("status", "delivered"), 200);
        JsonNode done = call("GET", "/api/orders/" + id, rider, null, 200).get("order");
        assertThat(done.get("status").asText()).isEqualTo("delivered");
        assertThat(done.get("payment_status").asText()).isEqualTo("paid");
        assertThat(done.get("rider_fee").asDouble()).isZero();

        // admin rider earnings: staff food is separate and never part of earnings
        call("GET", "/api/admin/reports/rider-earnings", rider, null, 403);
        JsonNode rep = call("GET", "/api/admin/reports/rider-earnings", admin, null, 200);
        JsonNode row = null;
        for (JsonNode r : rep.get("rows")) if (r.get("rider_id").asText().equals(riderId)) row = r;
        assertThat(row).isNotNull();
        assertThat(row.get("staff_orders").asLong()).isGreaterThanOrEqualTo(1);
        assertThat(row.get("earnings").asDouble()).isEqualTo(row.get("deliveries").asLong() * settings.findById(1).orElseThrow().riderFeePerDelivery);
        assertThat(rep.get("totals").get("deliveries").asLong()).isGreaterThanOrEqualTo(row.get("deliveries").asLong());
        call("GET", "/api/admin/reports/rider-earnings?from=bad", admin, null, 400);
    }

    @Test
    void adminTemporaryPasswordAndChangePasswordInvalidateOldTokens() throws Exception {
        String admin = login("owner@vvfoods.in", "Admin@123");
        String email = "r" + UUID.randomUUID().toString().substring(0, 6) + "@vvfoods.in";
        String newRiderId = call("POST", "/api/admin/riders", admin, Map.of("full_name", "Temp Rider", "phone", "95" + rnd8(), "email", email, "password", "First123"), 200).get("id").asText();
        String oldToken = login(email, "First123");
        call("POST", "/api/admin/users/" + newRiderId + "/temp-password", admin, Map.of("password", "short"), 400);
        call("POST", "/api/admin/users/" + newRiderId + "/temp-password", oldToken, Map.of("password", "Temp1234"), 403);
        call("POST", "/api/admin/users/" + newRiderId + "/temp-password", admin, Map.of("password", "Temp1234"), 200);
        call("GET", "/api/me", oldToken, null, 401); // signed out everywhere
        String t = login(email, "Temp1234");
        assertThat(call("GET", "/api/me", t, null, 200).get("must_change_password").asBoolean()).isTrue();
        JsonNode changed = call("POST", "/api/me/password", t, Map.of("current_password", "Temp1234", "new_password", "nopassword"), 400);
        changed = call("POST", "/api/me/password", t, Map.of("current_password", "Temp1234", "new_password", "Final1234"), 200);
        String fresh = changed.get("token").asText();
        call("GET", "/api/me", t, null, 401);
        assertThat(call("GET", "/api/me", fresh, null, 200).get("must_change_password").asBoolean()).isFalse();
        login(email, "Final1234");
        // admins cannot be given a temporary password
        String adminId = call("GET", "/api/me", admin, null, 200).get("id").asText();
        call("POST", "/api/admin/users/" + adminId + "/temp-password", admin, Map.of("password", "Temp1234"), 400);
    }
}
