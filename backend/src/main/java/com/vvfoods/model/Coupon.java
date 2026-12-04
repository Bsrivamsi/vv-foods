package com.vvfoods.model;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "coupons")
public class Coupon {
    @Id public String id = UUID.randomUUID().toString();
    @Column(nullable = false, unique = true, length = 20) public String code;
    @Column(length = 200) public String description = "";
    @Column(nullable = false, length = 10) public String type = "flat"; // percent | flat
    public double value;
    public double minOrder;
    public Double maxDiscount;
    public Instant validFrom;
    public Instant validTo;
    public Integer usageLimit;
    public Integer perUserLimit;
    public boolean firstOrderOnly;
    public boolean isPublic = true;
    public boolean active = true;
    public Instant createdAt = Instant.now();
}
