package com.vvfoods.model;

import jakarta.persistence.*;
import java.util.UUID;

@Entity
@Table(name = "item_variants", indexes = @Index(name = "ix_variant_item", columnList = "itemId"))
public class ItemVariant {
    @Id public String id = UUID.randomUUID().toString();
    @Column(nullable = false) public String itemId;
    @Column(nullable = false, length = 40) public String name;
    public double price;
    public int sort;
    public boolean isAvailable = true;
}
