package com.vvfoods.service;

import com.vvfoods.config.ApiException;
import com.vvfoods.model.*;
import com.vvfoods.repo.*;
import com.vvfoods.web.Dto;
import org.springframework.data.domain.PageRequest;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.security.SecureRandom;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.*;

/**
 * All order rules live here (ported from the old Postgres functions):
 * pricing/quote, placing, the status state machine, rider assignment, delivery OTP, reviews.
 * The browser only ever sends item ids + quantities; every amount is computed on the server.
 */
@Service
public class OrderService {
    public static final List<String> ACTIVE = List.of("placed", "accepted", "preparing", "ready", "assigned", "picked_up", "out_for_delivery");
    public static final List<String> RIDER_ACTIVE = List.of("accepted", "preparing", "ready", "assigned", "picked_up", "out_for_delivery");
    private static final SecureRandom RND = new SecureRandom();

    private final OrderRepo orders;
    private final OrderItemRepo orderItems;
    private final StatusHistoryRepo history;
    private final AddressRepo addresses;
    private final CouponRepo coupons;
    private final CatalogService catalog;
    private final UserRepo users;
    private final RiderStatusRepo riderStatus;
    private final RiderLocationRepo riderLocations;
    private final ReviewRepo reviews;
    private final EventHub events;

    public OrderService(OrderRepo orders, OrderItemRepo orderItems, StatusHistoryRepo history, AddressRepo addresses, CouponRepo coupons,
                        CatalogService catalog, UserRepo users, RiderStatusRepo riderStatus, RiderLocationRepo riderLocations,
                        ReviewRepo reviews, EventHub events) {
        this.orders = orders; this.orderItems = orderItems; this.history = history; this.addresses = addresses; this.coupons = coupons;
        this.catalog = catalog; this.users = users; this.riderStatus = riderStatus; this.riderLocations = riderLocations;
        this.reviews = reviews; this.events = events;
    }

    // ------------------------------------------------------------------ quote
    public Dto.Quote quote(Dto.OrderInput in, User me) { return quote(in, me, false); }

    /**
     * takeaway = staff food ordered by a delivery partner: collected at the counter, so no address, delivery fee,
     * packaging fee, minimum order or coupon. Item prices, availability and GST work exactly as for customers.
     */
    public Dto.Quote quote(Dto.OrderInput in, User me, boolean takeaway) {
        RestaurantSettings s = catalog.settings();
        Dto.Quote q = new Dto.Quote();
        q.isOpen = Money.isOpenNow(s.isOpen, s.openTime, s.closeTime);
        if (!q.isOpen) q.errors.add(s.restaurantName + " is closed right now. Please order during opening hours.");

        Map<String, MenuItem> menu = new HashMap<>();
        catalog.menu().forEach(m -> menu.put(m.id, m));
        Map<String, Category> cats = new HashMap<>();
        catalog.categories().forEach(c -> cats.put(c.id, c));

        double items = 0;
        if (in.lines == null || in.lines.isEmpty()) q.errors.add("Your cart is empty.");
        else if (in.lines.size() > 60) q.errors.add("Too many items in one order.");
        else for (Dto.CartLine l : in.lines) {
            MenuItem mi = menu.get(l.itemId);
            if (mi == null) { q.errors.add("An item in your cart is no longer on the menu."); continue; }
            Category cat = cats.get(mi.categoryId);
            if (!mi.isAvailable || cat == null || !cat.isActive) { q.errors.add(mi.name + " is currently unavailable."); continue; }
            if (l.qty < 1 || l.qty > 50) { q.errors.add("Quantity must be between 1 and 50."); continue; }
            double price = mi.price; String vname = null;
            if (l.variantId != null) {
                ItemVariant v = mi.variants.stream().filter(x -> x.id.equals(l.variantId)).findFirst().orElse(null);
                if (v == null || !v.isAvailable) { q.errors.add("The selected option for " + mi.name + " is unavailable."); continue; }
                price = v.price; vname = v.name;
            } else if (mi.variants.stream().anyMatch(v -> v.isAvailable)) {
                q.errors.add("Please choose an option for " + mi.name + "."); continue;
            }
            Dto.QuoteLine ql = new Dto.QuoteLine();
            ql.itemId = mi.id; ql.variantId = l.variantId; ql.qty = l.qty; ql.name = mi.name; ql.variantName = vname;
            ql.price = price; ql.isVeg = mi.isVeg; ql.lineTotal = Money.r2(price * l.qty);
            q.lines.add(ql);
            items = Money.r2(items + price * l.qty);
        }
        if (!takeaway && items > 0 && items < s.minOrder) q.errors.add("Minimum order is ₹" + fmt(s.minOrder) + ". Add ₹" + fmt(Money.r2(s.minOrder - items)) + " more.");

        if (!takeaway && in.addressId != null && !in.addressId.isBlank()) {
            Address a = me == null ? null : addresses.findByIdAndUserId(in.addressId, me.id).orElse(null);
            if (a == null) q.errors.add("Delivery address not found.");
            else {
                double d = Money.distanceKm(s.lat, s.lng, a.lat, a.lng);
                q.distanceKm = Money.r2(d);
                if (d > s.deliveryRadiusKm) q.errors.add(String.format("Sorry, this address is %.1f km away. We deliver within %s km.", d, fmt(s.deliveryRadiusKm)));
            }
        }

        double discount = 0;
        String code = in.couponCode == null ? null : in.couponCode.trim();
        if (takeaway && code != null && !code.isEmpty()) q.couponError = "Coupons cannot be used on staff orders.";
        else if (code != null && !code.isEmpty()) {
            Coupon c = coupons.findByCodeIgnoreCase(code).orElse(null);
            Instant now = Instant.now();
            List<Order> mine = me == null ? List.of() : orders.findByCustomerId(me.id).stream()
                    .filter(o -> !List.of("cancelled", "rejected", "payment_pending").contains(o.status)).toList();
            if (c == null || !c.active) q.couponError = "Invalid coupon code.";
            else if (c.validFrom != null && now.isBefore(c.validFrom)) q.couponError = "This coupon is not active yet.";
            else if (c.validTo != null && now.isAfter(c.validTo)) q.couponError = "This coupon has expired.";
            else if (items < c.minOrder) q.couponError = "Add items worth ₹" + fmt(Money.r2(c.minOrder - items)) + " more to use " + c.code + ".";
            else if (c.usageLimit != null && orders.countCouponUses(c.code) >= c.usageLimit) q.couponError = "This coupon has been fully redeemed.";
            else if (c.perUserLimit != null && mine.stream().filter(o -> c.code.equalsIgnoreCase(o.couponCode)).count() >= c.perUserLimit) q.couponError = "You have already used this coupon.";
            else if (c.firstOrderOnly && !mine.isEmpty()) q.couponError = "This coupon is valid on your first order only.";
            else {
                discount = "flat".equals(c.type) ? c.value : Money.r2(items * c.value / 100);
                if ("percent".equals(c.type) && c.maxDiscount != null) discount = Math.min(discount, c.maxDiscount);
                discount = Math.min(discount, items);
                q.couponCode = c.code;
            }
        }

        q.itemsTotal = items;
        q.discount = discount;
        q.packagingFee = items > 0 && !takeaway ? s.packagingFee : 0;
        q.deliveryFee = items > 0 && !takeaway ? (items >= s.freeDeliveryAbove ? 0 : s.deliveryFee) : 0;
        q.gstPercent = s.gstPercent;
        q.tax = Money.r2((items - discount + q.packagingFee) * s.gstPercent / 100);
        q.grandTotal = Money.r2(items - discount + q.packagingFee + q.deliveryFee + q.tax);
        q.ok = q.errors.isEmpty();
        return q;
    }

    private static String fmt(double v) { return v == Math.rint(v) ? String.valueOf((long) v) : String.format("%.2f", v); }

    // ------------------------------------------------------------------ place
    @Transactional
    public synchronized String place(Dto.OrderInput in, User me) {
        if (me.role == User.Role.delivery) throw ApiException.bad("Delivery partners can order staff food (takeaway) from the Staff food page in the delivery app.");
        if (me.fullName == null || me.fullName.isBlank() || me.phone == null) throw ApiException.bad("Please add your name and phone number before ordering");
        if (in.addressId == null || in.addressId.isBlank()) throw ApiException.bad("Please select a delivery address");
        if (!"cod".equals(in.paymentMethod) && !"online".equals(in.paymentMethod)) throw ApiException.bad("Choose a payment method");
        if (orders.countByCustomerIdAndStatusIn(me.id, ACTIVE) >= 3) throw ApiException.bad("You already have 3 active orders. Please wait for them to complete.");
        Dto.Quote q = quote(in, me);
        if (!q.ok) throw ApiException.bad(q.errors.get(0));
        if (q.couponError != null) throw ApiException.bad(q.couponError);
        Address a = addresses.findByIdAndUserId(in.addressId, me.id).orElseThrow(() -> ApiException.bad("Delivery address not found."));

        Order o = new Order();
        o.orderNo = orders.maxOrderNo() + 1;
        o.customerId = me.id; o.contactName = me.fullName; o.contactPhone = me.phone;
        o.address.label = a.label; o.address.line = a.line; o.address.landmark = a.landmark; o.address.lat = a.lat; o.address.lng = a.lng;
        o.distanceKm = q.distanceKm; o.itemsTotal = q.itemsTotal; o.discount = q.discount; o.couponCode = q.couponCode;
        o.packagingFee = q.packagingFee; o.deliveryFee = q.deliveryFee; o.tax = q.tax; o.grandTotal = q.grandTotal;
        o.paymentMethod = in.paymentMethod;
        o.orderType = "delivery";
        o.placedByRole = me.role.name();
        o.prepEtaMinutes = prepEta(q);
        o.deliveryEtaMinutes = rideEta(q.distanceKm);
        o.note = in.note == null || in.note.isBlank() ? null : in.note.trim().substring(0, Math.min(300, in.note.trim().length()));
        o.otp = String.format("%04d", RND.nextInt(10000));
        o.status = "payment_pending";
        orders.save(o);
        for (Dto.QuoteLine l : q.lines) {
            OrderItem it = new OrderItem();
            it.orderId = o.id; it.itemId = l.itemId; it.variantId = l.variantId; it.name = l.name; it.variantName = l.variantName;
            it.price = l.price; it.qty = l.qty; it.isVeg = l.isVeg; it.lineTotal = l.lineTotal;
            orderItems.save(it);
        }
        setStatus(o, "cod".equals(in.paymentMethod) ? "placed" : "payment_pending", null, me.id);
        return o.id;
    }

    /** Staff takeaway order placed by a delivery partner: pay at the counter (cash), no rider, no OTP needed. */
    @Transactional
    public synchronized String placeStaff(Dto.OrderInput in, User me) {
        if (me.role != User.Role.delivery) throw ApiException.forbidden("Only delivery partners can place staff orders");
        long active = orders.findByCustomerIdAndOrderTypeAndStatusIn(me.id, "takeaway", ACTIVE).size();
        if (active >= 3) throw ApiException.bad("You already have 3 staff orders in progress. Please collect them first.");
        in.addressId = null; in.couponCode = null;
        Dto.Quote q = quote(in, me, true);
        if (!q.ok) throw ApiException.bad(q.errors.get(0));
        RestaurantSettings s = catalog.settings();

        Order o = new Order();
        o.orderNo = orders.maxOrderNo() + 1;
        o.customerId = me.id; o.contactName = me.fullName; o.contactPhone = me.phone;
        o.orderType = "takeaway"; o.placedByRole = me.role.name();
        o.address.label = "Takeaway"; o.address.line = "Staff takeaway · collect at the counter"; o.address.lat = s.lat; o.address.lng = s.lng;
        o.itemsTotal = q.itemsTotal; o.discount = 0; o.packagingFee = 0; o.deliveryFee = 0; o.tax = q.tax; o.grandTotal = q.grandTotal;
        o.paymentMethod = "cod"; // pay at the counter
        o.prepEtaMinutes = prepEta(q);
        o.note = in.note == null || in.note.isBlank() ? null : in.note.trim().substring(0, Math.min(300, in.note.trim().length()));
        o.otp = String.format("%04d", RND.nextInt(10000));
        o.status = "placed";
        orders.save(o);
        for (Dto.QuoteLine l : q.lines) {
            OrderItem it = new OrderItem();
            it.orderId = o.id; it.itemId = l.itemId; it.variantId = l.variantId; it.name = l.name; it.variantName = l.variantName;
            it.price = l.price; it.qty = l.qty; it.isVeg = l.isVeg; it.lineTotal = l.lineTotal;
            orderItems.save(it);
        }
        setStatus(o, "placed", "Staff takeaway order by " + me.fullName, me.id);
        return o.id;
    }

    public List<Order> myStaffOrders(User me) {
        return orders.findByCustomerIdAndOrderTypeOrderByCreatedAtDesc(me.id, "takeaway", PageRequest.of(0, 50));
    }

    /** Kitchen estimate: the restaurant's prep time setting, or the slowest dish in the order if that takes longer. */
    private int prepEta(Dto.Quote q) {
        int base = catalog.settings().prepMinutes();
        Map<String, Integer> prep = new HashMap<>();
        catalog.menu().forEach(m -> prep.put(m.id, m.prepMinutes));
        int slowest = q.lines.stream().mapToInt(l -> prep.getOrDefault(l.itemId, 0)).max().orElse(0);
        return Math.max(base, slowest);
    }

    /** Ride estimate: 5 min handover + distance at the average rider speed, at least 10 minutes. */
    private Integer rideEta(Double distanceKm) {
        if (distanceKm == null) return null;
        double speed = catalog.settings().speedKmph();
        return (int) Math.max(10, Math.round(5 + distanceKm / speed * 60));
    }

    // ------------------------------------------------------------------ helpers
    void setStatus(Order o, String status, String note, String by) {
        o.status = status;
        Instant now = Instant.now();
        switch (status) {
            case "placed" -> o.placedAt = now;
            case "accepted" -> o.acceptedAt = now;
            case "preparing" -> o.preparingAt = now;
            case "ready" -> o.readyAt = now;
            case "assigned" -> o.assignedAt = now;
            case "picked_up" -> o.pickedUpAt = now;
            case "out_for_delivery" -> o.outForDeliveryAt = now;
            case "delivered" -> o.deliveredAt = now;
            case "cancelled" -> o.cancelledAt = now;
            case "rejected" -> o.rejectedAt = now;
            default -> { }
        }
        o.updatedAt = now;
        orders.save(o);
        addHistory(o, note, by);
        events.orderChanged(o);
    }

    private void addHistory(Order o, String note, String by) {
        StatusHistory h = new StatusHistory();
        h.orderId = o.id; h.status = o.status; h.note = note; h.changedBy = by;
        history.save(h);
    }

    private void note(Order o, String note, String by) {
        o.updatedAt = Instant.now();
        orders.save(o);
        addHistory(o, note, by);
        events.orderChanged(o);
    }

    private Order lock(String id) { return orders.lockById(id).orElseThrow(() -> ApiException.notFound("Order not found")); }

    // ------------------------------------------------------------------ customer
    public List<Order> mine(User me) { return orders.findByCustomerIdOrderByCreatedAtDesc(me.id, PageRequest.of(0, 100)); }

    public Dto.OrderDetail detail(String id, User me) {
        Order o = orders.findById(id).orElseThrow(() -> ApiException.notFound("Order not found"));
        boolean can = me.role == User.Role.admin || o.customerId.equals(me.id) || (me.role == User.Role.delivery && me.id.equals(o.riderId));
        if (!can) throw ApiException.notFound("Order not found");
        Dto.OrderDetail d = new Dto.OrderDetail();
        d.order = o;
        d.items = orderItems.findByOrderId(id);
        d.history = history.findByOrderIdOrderByIdAsc(id);
        d.otp = (me.role == User.Role.admin || o.customerId.equals(me.id)) ? o.otp : null; // riders never see the OTP
        d.review = reviews.findByOrderId(id).orElse(null);
        return d;
    }

    @Transactional
    public void customerCancel(String id, String reason, User me) {
        Order o = lock(id);
        if (!o.customerId.equals(me.id)) throw ApiException.notFound("Order not found");
        if (!List.of("payment_pending", "placed").contains(o.status))
            throw ApiException.bad("This order is already being prepared and can no longer be cancelled. Please call the restaurant.");
        o.cancelReason = reason == null || reason.isBlank() ? "Cancelled by customer" : reason.trim();
        if ("paid".equals(o.paymentStatus)) o.paymentStatus = "refund_pending";
        setStatus(o, "cancelled", o.cancelReason, me.id);
    }

    @Transactional
    public void review(String orderId, Dto.ReviewReq r, User me) {
        Order o = orders.findById(orderId).orElseThrow(() -> ApiException.notFound("Order not found"));
        if (!o.customerId.equals(me.id) || !"delivered".equals(o.status)) throw ApiException.bad("You can rate delivered orders only");
        if (reviews.existsByOrderId(orderId)) throw ApiException.conflict("Already rated");
        Review rv = new Review();
        rv.orderId = orderId; rv.customerId = me.id; rv.rating = r.rating;
        rv.comment = r.comment == null || r.comment.isBlank() ? null : r.comment.trim();
        reviews.save(rv);
    }

    public RiderLocation riderLocationFor(String orderId, User me) {
        Order o = orders.findById(orderId).orElseThrow(() -> ApiException.notFound("Order not found"));
        if (me.role != User.Role.admin && !o.customerId.equals(me.id)) throw ApiException.notFound("Order not found");
        if (me.role != User.Role.admin && !List.of("picked_up", "out_for_delivery").contains(o.status)) return null;
        return riderLocations.findFirstByOrderId(orderId).orElse(null);
    }

    // ------------------------------------------------------------------ admin
    public List<Order> adminList(Instant since, List<String> statuses, int limit) {
        var page = PageRequest.of(0, Math.max(1, Math.min(limit, 20000)));
        Instant from = since == null ? Instant.EPOCH : since;
        return statuses == null || statuses.isEmpty()
                ? orders.findByCreatedAtGreaterThanEqualOrderByCreatedAtDesc(from, page)
                : orders.findByCreatedAtGreaterThanEqualAndStatusInOrderByCreatedAtDesc(from, statuses, page);
    }

    public List<OrderItem> itemsFor(List<String> ids) { return ids.isEmpty() ? List.of() : orderItems.findByOrderIdIn(ids); }

    public List<OrderItem> customerItemsFor(List<String> ids, User customer) {
        if (ids.isEmpty()) return List.of();
        List<String> ownedIds = orders.findByIdInAndCustomerId(ids, customer.id).stream().map(o -> o.id).toList();
        return ownedIds.isEmpty() ? List.of() : orderItems.findByOrderIdIn(ownedIds);
    }

    @Transactional
    public void adminSetStatus(String id, String status, String reason, User me) {
        Order o = lock(id);
        boolean ok = switch (status) {
            case "accepted", "rejected" -> "placed".equals(o.status);
            case "preparing" -> "accepted".equals(o.status);
            case "ready" -> List.of("accepted", "preparing").contains(o.status);
            case "delivered" -> o.isTakeaway() && "ready".equals(o.status); // staff takeaway handed over at the counter
            case "cancelled" -> !List.of("delivered", "cancelled", "rejected").contains(o.status);
            default -> false;
        };
        if (!ok) throw ApiException.bad("Cannot move order #" + o.orderNo + " from " + o.status + " to " + status);
        String note = null;
        if (status.equals("rejected") || status.equals("cancelled")) {
            if (reason == null || reason.isBlank()) throw ApiException.bad("Please give a reason");
            o.cancelReason = reason.trim(); note = o.cancelReason;
            if ("paid".equals(o.paymentStatus)) o.paymentStatus = "refund_pending";
            if (o.riderId != null) events.riderRefresh(o.riderId);
        }
        if (status.equals("delivered")) {
            o.paymentStatus = "paid"; // paid at the counter
            setStatus(o, "delivered", "Handed over at the counter", me.id);
            return;
        }
        if (status.equals("ready")) {
            o.readyAt = Instant.now();
            if (o.riderId != null) { setStatus(o, "assigned", "Food is ready · rider assigned", me.id); return; }
        }
        setStatus(o, status, note, me.id);
    }

    @Transactional
    public void adminAssignRider(String id, String riderId, User me) {
        Order o = lock(id);
        if (o.isTakeaway()) throw ApiException.bad("Staff takeaway orders are collected at the counter; no rider is needed");
        if (!List.of("accepted", "preparing", "ready", "assigned").contains(o.status))
            throw ApiException.bad("A rider can only be assigned to an accepted order that has not been picked up");
        User r = users.findById(riderId).filter(u -> u.role == User.Role.delivery && u.isActive)
                .orElseThrow(() -> ApiException.bad("Rider not found or inactive"));
        if (!riderStatus.findById(riderId).map(s -> s.isOnline).orElse(false)) throw ApiException.bad(r.fullName + " is offline");
        String previous = o.riderId;
        o.riderId = r.id; o.riderName = r.fullName; o.riderPhone = r.phone; o.riderAcceptedAt = null; o.assignedAt = Instant.now();
        if (previous != null && !previous.equals(r.id)) events.riderRefresh(previous);
        if (List.of("ready", "assigned").contains(o.status)) setStatus(o, "assigned", "Rider assigned: " + r.fullName, me.id);
        else note(o, "Rider assigned: " + r.fullName, me.id);
    }

    public List<Dto.RiderInfo> riders() {
        LocalDate today = LocalDate.now(Money.IST);
        List<Order> active = orders.findByStatusIn(RIDER_ACTIVE);
        List<Order> recent = orders.findByCreatedAtGreaterThanEqualAndStatusInOrderByCreatedAtDesc(
                Instant.now().minus(2, ChronoUnit.DAYS), List.of("delivered"), PageRequest.of(0, 5000));
        return users.findByRoleOrderByFullName(User.Role.delivery).stream().map(p -> {
            Dto.RiderInfo ri = new Dto.RiderInfo();
            ri.profile = p;
            ri.status = riderStatus.findById(p.id).orElse(null);
            ri.activeOrders = active.stream().filter(o -> p.id.equals(o.riderId)).count();
            ri.deliveredToday = recent.stream().filter(o -> p.id.equals(o.riderId) && o.deliveredAt != null
                    && o.deliveredAt.atZone(Money.IST).toLocalDate().equals(today)).count();
            return ri;
        }).toList();
    }

    /**
     * Admin "Rider earnings": per rider, deliveries completed between two IST dates (inclusive), with the same
     * earnings calculation as the rider's own Earnings screen (sum of the payout recorded on each delivered order),
     * cash collected for COD orders and the value of orders delivered. Staff takeaway orders are listed separately.
     */
    public Dto.RiderEarningsReport riderEarnings(LocalDate from, LocalDate to) {
        if (to.isBefore(from)) { LocalDate t = from; from = to; to = t; }
        if (ChronoUnit.DAYS.between(from, to) > 92) throw ApiException.bad("Choose a range of up to 3 months");
        Instant start = from.atStartOfDay(Money.IST).toInstant(), end = to.plusDays(1).atStartOfDay(Money.IST).toInstant();
        List<Order> delivered = orders.findByStatusAndDeliveredAtGreaterThanEqualAndDeliveredAtLessThan("delivered", start, end);
        Map<String, Dto.RiderEarningsRow> rows = new LinkedHashMap<>();
        for (User r : users.findByRoleOrderByFullName(User.Role.delivery)) {
            Dto.RiderEarningsRow row = new Dto.RiderEarningsRow();
            row.riderId = r.id; row.riderName = r.fullName; row.phone = r.phone; row.isActive = r.isActive;
            rows.put(r.id, row);
        }
        for (Order o : delivered) {
            if (o.isTakeaway()) {
                Dto.RiderEarningsRow row = rows.get(o.customerId);
                if (row != null) { row.staffOrders++; row.staffOrderValue = Money.r2(row.staffOrderValue + o.grandTotal); }
                continue;
            }
            if (o.riderId == null) continue;
            Dto.RiderEarningsRow row = rows.computeIfAbsent(o.riderId, k -> {
                Dto.RiderEarningsRow n = new Dto.RiderEarningsRow(); n.riderId = k; n.riderName = o.riderName; n.phone = o.riderPhone; return n;
            });
            row.deliveries++;
            row.earnings = Money.r2(row.earnings + o.riderFee);
            row.orderValue = Money.r2(row.orderValue + o.grandTotal);
            if ("cod".equals(o.paymentMethod)) row.codCollected = Money.r2(row.codCollected + o.grandTotal);
        }
        Dto.RiderEarningsReport rep = new Dto.RiderEarningsReport();
        rep.from = from.toString(); rep.to = to.toString();
        rep.rows = new ArrayList<>(rows.values());
        rep.rows.sort(Comparator.comparingDouble((Dto.RiderEarningsRow r) -> -r.earnings).thenComparing(r -> r.riderName == null ? "" : r.riderName));
        Dto.RiderEarningsRow t = new Dto.RiderEarningsRow();
        t.riderName = "Total"; t.isActive = true;
        for (Dto.RiderEarningsRow r : rep.rows) {
            t.deliveries += r.deliveries; t.earnings += r.earnings; t.codCollected += r.codCollected; t.orderValue += r.orderValue;
            t.staffOrders += r.staffOrders; t.staffOrderValue += r.staffOrderValue;
        }
        t.earnings = Money.r2(t.earnings); t.codCollected = Money.r2(t.codCollected); t.orderValue = Money.r2(t.orderValue); t.staffOrderValue = Money.r2(t.staffOrderValue);
        rep.totals = t;
        return rep;
    }

    public List<Dto.CustomerInfo> customers() {
        Map<String, List<Order>> by = new HashMap<>();
        for (Order o : orders.findAll()) {
            if ("delivered".equals(o.status) || ACTIVE.contains(o.status)) by.computeIfAbsent(o.customerId, k -> new ArrayList<>()).add(o);
        }
        return users.findByRoleOrderByCreatedAtDesc(User.Role.customer).stream().map(p -> {
            Dto.CustomerInfo ci = new Dto.CustomerInfo();
            List<Order> mine = by.getOrDefault(p.id, List.of());
            ci.profile = p; ci.orders = mine.size();
            ci.spent = Money.r2(mine.stream().mapToDouble(o -> o.grandTotal).sum());
            ci.lastOrderAt = mine.stream().map(o -> o.createdAt).max(Comparator.naturalOrder()).orElse(null);
            return ci;
        }).toList();
    }

    // ------------------------------------------------------------------ rider
    public RiderStatus myRiderStatus(User me) { return riderStatus.findById(me.id).orElse(null); }

    @Transactional
    public void setOnline(User me, boolean online) {
        RiderStatus s = riderStatus.findById(me.id).orElseGet(() -> { RiderStatus n = new RiderStatus(); n.riderId = me.id; return n; });
        s.isOnline = online; s.lastSeenAt = Instant.now();
        riderStatus.save(s);
        events.riderStatus();
    }

    public List<Order> myDeliveries(User me, boolean active) {
        return active ? orders.findByRiderIdAndStatusInOrderByCreatedAtDesc(me.id, RIDER_ACTIVE, PageRequest.of(0, 50))
                : orders.findByRiderIdAndStatusInOrderByCreatedAtDesc(me.id, List.of("delivered", "cancelled"), PageRequest.of(0, 200));
    }

    @Transactional
    public void riderAction(String id, String action, User me) {
        Order o = lock(id);
        if (!me.id.equals(o.riderId)) throw ApiException.bad("Order not assigned to you");
        List<String> pre = List.of("accepted", "preparing", "ready", "assigned");
        switch (action) {
            case "accept" -> {
                if (!pre.contains(o.status)) throw ApiException.bad("Order cannot be accepted now");
                o.riderAcceptedAt = Instant.now();
                note(o, "Rider accepted the delivery", me.id);
            }
            case "decline" -> {
                if (!pre.contains(o.status)) throw ApiException.bad("Order cannot be declined now");
                o.riderId = null; o.riderName = null; o.riderPhone = null; o.riderAcceptedAt = null;
                if ("assigned".equals(o.status)) setStatus(o, "ready", "Rider declined the delivery", me.id);
                else note(o, "Rider declined the delivery", me.id);
                events.riderRefresh(me.id);
            }
            case "picked_up" -> {
                if (!"assigned".equals(o.status)) throw ApiException.bad("Order is not ready for pickup yet");
                if (o.riderAcceptedAt == null) throw ApiException.bad("Accept the delivery first");
                setStatus(o, "picked_up", null, me.id);
            }
            case "out_for_delivery" -> {
                if (!"picked_up".equals(o.status)) throw ApiException.bad("Mark the order as picked up first");
                setStatus(o, "out_for_delivery", null, me.id);
            }
            default -> throw ApiException.bad("Unknown action");
        }
    }

    @Transactional(noRollbackFor = ApiException.class)
    public void completeDelivery(String id, String otp, User me) {
        Order o = lock(id);
        if (!me.id.equals(o.riderId)) throw ApiException.bad("Order not assigned to you");
        if (!List.of("picked_up", "out_for_delivery").contains(o.status)) throw ApiException.bad("Order is not out for delivery");
        if (o.otpAttempts >= 10) throw ApiException.bad("Too many wrong OTP attempts. Please call the restaurant.");
        if (otp == null || !otp.trim().equals(o.otp)) {
            o.otpAttempts++;
            orders.save(o);
            throw ApiException.bad("Wrong OTP. Ask the customer for the 4-digit code shown in their app.");
        }
        if ("cod".equals(o.paymentMethod)) o.paymentStatus = "paid";
        o.riderFee = catalog.settings().riderFeePerDelivery;
        setStatus(o, "delivered", null, me.id);
        riderLocations.findById(me.id).ifPresent(l -> { l.orderId = null; riderLocations.save(l); });
    }

    @Transactional
    public void pushLocation(User me, Dto.Location in) {
        if (Math.abs(in.lat) > 90 || Math.abs(in.lng) > 180) throw ApiException.bad("Invalid location");
        Order o = null;
        if (in.orderId != null) {
            o = orders.findById(in.orderId).filter(x -> me.id.equals(x.riderId)).orElse(null);
            if (o == null) throw ApiException.bad("Order not assigned to you");
        }
        RiderLocation l = riderLocations.findById(me.id).orElseGet(() -> { RiderLocation n = new RiderLocation(); n.riderId = me.id; return n; });
        l.orderId = in.orderId; l.lat = in.lat; l.lng = in.lng; l.heading = in.heading; l.updatedAt = Instant.now();
        riderLocations.save(l);
        riderStatus.findById(me.id).ifPresent(s -> { s.lastSeenAt = Instant.now(); riderStatus.save(s); });
        events.riderLocation(l, o);
    }

    // ------------------------------------------------------------------ payments
    @Transactional
    public void markPaid(String razorpayOrderId, String paymentId, Long amountPaise) {
        Order o = orders.findByRazorpayOrderId(razorpayOrderId).orElseThrow(() -> ApiException.notFound("Order not found"));
        o = lock(o.id);
        if ("paid".equals(o.paymentStatus)) return; // idempotent
        if (amountPaise != null && amountPaise != Math.round(o.grandTotal * 100)) throw ApiException.bad("Amount mismatch");
        o.paymentStatus = "paid";
        o.razorpayPaymentId = paymentId;
        if ("payment_pending".equals(o.status)) setStatus(o, "placed", "Payment received", null);
        else if ("cancelled".equals(o.status)) { o.paymentStatus = "refund_pending"; orders.save(o); }
        else orders.save(o);
    }

    /** Online orders whose payment never completed are cancelled after 30 minutes. */
    @Scheduled(fixedRate = 5 * 60_000, initialDelay = 60_000)
    @Transactional
    public void cancelStaleUnpaid() {
        for (Order o : orders.findByStatusAndPaymentMethodAndCreatedAtBefore("payment_pending", "online", Instant.now().minus(30, ChronoUnit.MINUTES))) {
            o.cancelReason = "Payment not completed";
            o.paymentStatus = "failed";
            setStatus(o, "cancelled", o.cancelReason, null);
        }
    }
}
