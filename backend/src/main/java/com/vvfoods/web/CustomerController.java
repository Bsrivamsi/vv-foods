package com.vvfoods.web;

import com.vvfoods.config.ApiException;
import com.vvfoods.config.Current;
import com.vvfoods.model.*;
import com.vvfoods.repo.AddressRepo;
import com.vvfoods.service.OrderService;
import com.vvfoods.service.PaymentService;
import jakarta.validation.Valid;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import java.time.Instant;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class CustomerController {
    private final Current current; private final AddressRepo addresses; private final OrderService orders; private final PaymentService payments;
    public CustomerController(Current current, AddressRepo addresses, OrderService orders, PaymentService payments) {
        this.current = current; this.addresses = addresses; this.orders = orders; this.payments = payments;
    }

    // ---- addresses
    @GetMapping("/addresses") public List<Address> list() { return addresses.findByUserIdOrderByIsDefaultDescCreatedAtAsc(current.user().id); }

    @PostMapping("/addresses") @Transactional
    public Address save(@RequestBody Address in) {
        User me = current.user();
        if (in.label == null || in.label.isBlank() || in.label.length() > 30) throw ApiException.bad("Give this address a name");
        if (in.line == null || in.line.trim().length() < 10) throw ApiException.bad("Enter house / flat no., building and street");
        if (Math.abs(in.lat) > 90 || Math.abs(in.lng) > 180 || (in.lat == 0 && in.lng == 0)) throw ApiException.bad("Pin the address on the map");
        Address row = in.id == null ? new Address() : addresses.findByIdAndUserId(in.id, me.id).orElseGet(Address::new);
        row.userId = me.id; row.label = in.label.trim(); row.line = in.line.trim();
        row.landmark = in.landmark == null || in.landmark.isBlank() ? null : in.landmark.trim();
        row.lat = in.lat; row.lng = in.lng; row.isDefault = in.isDefault;
        if (row.createdAt == null) row.createdAt = Instant.now();
        List<Address> mine = addresses.findByUserIdOrderByIsDefaultDescCreatedAtAsc(me.id);
        if (row.isDefault) mine.stream().filter(a -> !a.id.equals(row.id) && a.isDefault).forEach(a -> { a.isDefault = false; addresses.save(a); });
        else if (mine.stream().noneMatch(a -> a.isDefault && !a.id.equals(row.id))) row.isDefault = true;
        return addresses.save(row);
    }

    @DeleteMapping("/addresses/{id}") @Transactional
    public void delete(@PathVariable String id) { addresses.findByIdAndUserId(id, current.user().id).ifPresent(addresses::delete); }

    // ---- orders
    @PostMapping("/orders/quote") public Dto.Quote quote(@RequestBody Dto.OrderInput in) { return orders.quote(in, current.user()); }
    @PostMapping("/orders") public Map<String, String> place(@RequestBody Dto.OrderInput in) { return Map.of("id", orders.place(in, current.user())); }
    @GetMapping("/orders/mine") public List<Order> mine() { return orders.mine(current.user()); }
    @PostMapping("/orders/items") public List<OrderItem> orderItems(@RequestBody Dto.IdList ids) { return orders.customerItemsFor(ids.ids, current.user()); }
    @GetMapping("/orders/{id}") public Dto.OrderDetail detail(@PathVariable String id) { return orders.detail(id, current.user()); }
    @PostMapping("/orders/{id}/cancel") public void cancel(@PathVariable String id, @RequestBody Dto.Reason r) { orders.customerCancel(id, r.reason, current.user()); }
    @PostMapping("/orders/{id}/review") public void review(@PathVariable String id, @Valid @RequestBody Dto.ReviewReq r) { orders.review(id, r, current.user()); }
    @GetMapping("/orders/{id}/rider-location") public RiderLocation riderLocation(@PathVariable String id) { return orders.riderLocationFor(id, current.user()); }

    // ---- payments
    @PostMapping("/orders/{id}/pay") public Dto.RazorpayStart pay(@PathVariable String id) { return payments.start(id, current.user()); }
    @PostMapping("/payments/verify") public void verify(@RequestBody Dto.VerifyPayment p) { current.user(); payments.verify(p); }
    @PostMapping("/payments/webhook")
    public void webhook(@RequestBody String raw, @RequestHeader(value = "X-Razorpay-Signature", required = false) String sig) { payments.webhook(raw, sig); }
}
