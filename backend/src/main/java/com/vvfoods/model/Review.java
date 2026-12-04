package com.vvfoods.model;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "reviews")
public class Review {
    @Id public String id = UUID.randomUUID().toString();
    @Column(nullable = false, unique = true) public String orderId;
    @Column(nullable = false) public String customerId;
    public int rating;
    @Column(length = 500) public String comment;
    public Instant createdAt = Instant.now();
}
