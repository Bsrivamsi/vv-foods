package com.vvfoods.repo;

import com.vvfoods.model.OrderItem;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Collection;
import java.util.List;

public interface OrderItemRepo extends JpaRepository<OrderItem, String> {
    List<OrderItem> findByOrderId(String orderId);
    List<OrderItem> findByOrderIdIn(Collection<String> orderIds);
}
