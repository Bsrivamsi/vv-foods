package com.vvfoods.web;

import com.vvfoods.config.Current;
import com.vvfoods.model.Order;
import com.vvfoods.model.RiderStatus;
import com.vvfoods.service.OrderService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/rider")
public class RiderController {
    private final Current current; private final OrderService orders;
    public RiderController(Current current, OrderService orders) { this.current = current; this.orders = orders; }

    @GetMapping("/status") public RiderStatus status() { return orders.myRiderStatus(current.user()); }
    @PostMapping("/online") public void online(@RequestBody Dto.Online o) { orders.setOnline(current.user(), o.online); }
    @GetMapping("/deliveries") public List<Order> deliveries(@RequestParam(defaultValue = "true") boolean active) { return orders.myDeliveries(current.user(), active); }
    @PostMapping("/orders/{id}/action") public void action(@PathVariable String id, @Valid @RequestBody Dto.RiderActionReq a) { orders.riderAction(id, a.action, current.user()); }
    @PostMapping("/orders/{id}/complete") public void complete(@PathVariable String id, @Valid @RequestBody Dto.Otp o) { orders.completeDelivery(id, o.otp, current.user()); }
    @PostMapping("/location") public void location(@RequestBody Dto.Location l) { orders.pushLocation(current.user(), l); }

    // ---- staff food (takeaway only, pay at the counter)
    @PostMapping("/staff-orders/quote") public Dto.Quote staffQuote(@RequestBody Dto.OrderInput in) { in.addressId = null; in.couponCode = null; return orders.quote(in, current.user(), true); }
    @PostMapping("/staff-orders") public java.util.Map<String, String> placeStaff(@RequestBody Dto.OrderInput in) { return java.util.Map.of("id", orders.placeStaff(in, current.user())); }
    @GetMapping("/staff-orders") public List<Order> staffOrders() { return orders.myStaffOrders(current.user()); }
}
