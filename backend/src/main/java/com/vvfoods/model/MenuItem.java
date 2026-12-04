package com.vvfoods.model;

import jakarta.persistence.*;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Entity
@Table(name = "menu_items", indexes = @Index(name = "ix_menu_category", columnList = "categoryId"))
public class MenuItem {
    @Id public String id = UUID.randomUUID().toString();
    @Column(nullable = false) public String categoryId;
    @Column(nullable = false, length = 80) public String name;
    @Column(length = 300) public String description = "";
    public double price;
    public boolean isVeg;
    public int spiceLevel;
    @Column(length = 1000) public String imageUrl;
    public boolean isAvailable = true;
    public boolean isBestseller;
    public int prepMinutes = 15;
    public int sort;
    /** Filled from item_variants when serialised. */
    @Transient public List<ItemVariant> variants = new ArrayList<>();
}
