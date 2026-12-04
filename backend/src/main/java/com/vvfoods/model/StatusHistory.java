package com.vvfoods.model;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "order_status_history", indexes = @Index(name = "ix_hist_order", columnList = "orderId"))
public class StatusHistory {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) public Long id;
    @Column(nullable = false) public String orderId;
    @Column(length = 20) public String status;
    @Column(length = 300) public String note;
    public String changedBy;
    public Instant createdAt = Instant.now();
}
