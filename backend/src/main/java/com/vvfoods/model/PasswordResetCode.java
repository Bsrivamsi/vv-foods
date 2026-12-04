package com.vvfoods.model;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

/** A one-time 6-digit password reset code. Only a BCrypt hash of the code is stored. */
@Entity
@Table(name = "password_reset_codes", indexes = @Index(name = "ix_pwreset_user", columnList = "userId"))
public class PasswordResetCode {
    @Id public String id = UUID.randomUUID().toString();
    @Column(nullable = false) public String userId;
    @Column(nullable = false) public String codeHash;
    public Instant createdAt = Instant.now();
    public Instant expiresAt;
    public Integer attempts = 0;
    public Instant usedAt;
}
