package com.vvfoods.model;

import jakarta.persistence.*;
import java.util.UUID;

@Entity
@Table(name = "order_items", indexes = @Index(name = "ix_order_items_order", columnList = "orderId"))
public class OrderItem {
    @Id public String id = UUID.randomUUID().toString();
    @Column(nullable = false) public String orderId;
    public String itemId;
    public String variantId;
    public String name;
    public String variantName;
    public double price;
    public int qty;
    public boolean isVeg;
    public double lineTotal;
}
