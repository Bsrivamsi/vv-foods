package com.vvfoods.service;

import com.vvfoods.model.Order;
import com.vvfoods.model.RiderLocation;
import com.vvfoods.model.User;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;
import java.io.IOException;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.function.Predicate;

/**
 * Real-time updates over Server-Sent Events (replaces Supabase Realtime).
 * Each event only goes to people allowed to see it: admins, the order's customer and its rider.
 */
@Service
public class EventHub {
    private record Client(SseEmitter emitter, String userId, User.Role role) {}
    private final CopyOnWriteArrayList<Client> clients = new CopyOnWriteArrayList<>();

    public SseEmitter connect(User u) {
        SseEmitter em = new SseEmitter(0L);
        Client c = new Client(em, u.id, u.role);
        clients.add(c);
        em.onCompletion(() -> clients.remove(c));
        em.onTimeout(() -> clients.remove(c));
        em.onError(e -> clients.remove(c));
        try { em.send(SseEmitter.event().name("ready").data("{}")); } catch (IOException e) { clients.remove(c); }
        return em;
    }

    public void orderChanged(Order o) {
        Map<String, Object> d = new HashMap<>();
        d.put("id", o.id); d.put("customer_id", o.customerId); d.put("rider_id", o.riderId); d.put("status", o.status);
        d.put("order_type", o.orderType == null ? "delivery" : o.orderType);
        String rider = o.riderId, customer = o.customerId;
        afterCommit(() -> send("order", d, c -> c.role == User.Role.admin || c.userId.equals(customer) || (rider != null && c.userId.equals(rider))));
    }

    /** A rider lost an assignment (decline / reassignment) — tell them to refresh. */
    public void riderRefresh(String riderId) {
        if (riderId == null) return;
        afterCommit(() -> send("order", Map.of("rider_id", riderId), c -> c.userId.equals(riderId)));
    }

    public void riderLocation(RiderLocation l, Order o) {
        Map<String, Object> d = new HashMap<>();
        d.put("rider_id", l.riderId); d.put("order_id", l.orderId); d.put("lat", l.lat); d.put("lng", l.lng);
        d.put("heading", l.heading); d.put("updated_at", l.updatedAt.toString());
        String customer = o == null ? null : o.customerId;
        afterCommit(() -> send("rider_location", d, c -> c.role == User.Role.admin || (customer != null && c.userId.equals(customer))));
    }

    public void riderStatus() {
        afterCommit(() -> send("rider_status", Map.of(), c -> c.role == User.Role.admin));
    }

    private void send(String name, Object data, Predicate<Client> who) {
        for (Client c : clients) {
            if (!who.test(c)) continue;
            try { c.emitter.send(SseEmitter.event().name(name).data(data)); }
            catch (Exception e) { clients.remove(c); }
        }
    }

    private static void afterCommit(Runnable r) {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override public void afterCommit() { r.run(); }
            });
        } else r.run();
    }

    /** Keeps connections alive through proxies. */
    @Scheduled(fixedRate = 25_000)
    void heartbeat() {
        for (Client c : clients) {
            try { c.emitter.send(SseEmitter.event().comment("ping")); } catch (Exception e) { clients.remove(c); }
        }
    }
}
