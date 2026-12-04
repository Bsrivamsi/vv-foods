package com.vvfoods.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

/** A person who can sign in: customer, admin (owner/staff) or delivery partner. Serialised as the frontend's Profile. */
@Entity
@Table(name = "users", indexes = {
        @Index(name = "ux_users_email", columnList = "email", unique = true),
        @Index(name = "ux_users_phone", columnList = "phone", unique = true)})
public class User {
    @Id public String id = UUID.randomUUID().toString();
    @Column(nullable = false) public String fullName = "";
    public String phone;
    public String email;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 20) public Role role = Role.customer;
    public boolean isActive = true;
    public Instant createdAt = Instant.now();
    @JsonIgnore @Column(nullable = false) public String passwordHash;

    public enum Role { customer, admin, delivery }
}
