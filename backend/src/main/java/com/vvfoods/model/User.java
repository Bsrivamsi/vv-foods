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
    /** Bumped on every password change/reset; tokens carrying an older version are rejected. Nullable for old rows (= 0). */
    @JsonIgnore public Integer tokenVersion = 0;
    @JsonIgnore public Instant passwordChangedAt;
    /** Set when an admin gives the user a temporary password; the app asks them to choose a new one. Nullable for old rows. */
    public Boolean mustChangePassword = false;

    public int tokenVersion() { return tokenVersion == null ? 0 : tokenVersion; }

    public enum Role { customer, admin, delivery }
}
