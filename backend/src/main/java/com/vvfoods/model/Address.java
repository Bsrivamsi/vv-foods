package com.vvfoods.model;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "addresses", indexes = @Index(name = "ix_addresses_user", columnList = "userId"))
public class Address {
    @Id public String id = UUID.randomUUID().toString();
    @Column(nullable = false) public String userId;
    @Column(nullable = false, length = 30) public String label;
    @Column(nullable = false, length = 300) public String line;
    @Column(length = 100) public String landmark;
    public double lat;
    public double lng;
    public boolean isDefault;
    public Instant createdAt = Instant.now();
}
