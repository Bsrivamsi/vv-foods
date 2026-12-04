package com.vvfoods.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "orders", indexes = {
        @Index(name = "ix_orders_customer", columnList = "customerId"),
        @Index(name = "ix_orders_rider", columnList = "riderId"),
        @Index(name = "ix_orders_created", columnList = "createdAt"),
        @Index(name = "ix_orders_rzp", columnList = "razorpayOrderId")})
public class Order {
    @Id public String id = UUID.randomUUID().toString();
    @Column(unique = true) public long orderNo;
    @Column(nullable = false) public String customerId;
    public String contactName;
    public String contactPhone;
    @Embedded public AddressSnapshot address = new AddressSnapshot();
    public Double distanceKm;
    public double itemsTotal;
    public double discount;
    public String couponCode;
    public double packagingFee;
    public double deliveryFee;
    public double tax;
    public double grandTotal;
    /** delivery (default; null on rows created before this column existed) | takeaway (staff food, collected at the counter). */
    @Column(length = 10) public String orderType = "delivery";
    /** Role of the account that placed the order: customer | delivery | admin (null on old rows). */
    @Column(length = 20) public String placedByRole;
    /** Estimated kitchen time and ride time in minutes, fixed when the order is placed (null on old rows). */
    public Integer prepEtaMinutes;
    public Integer deliveryEtaMinutes;
    @Column(length = 10) public String paymentMethod; // cod | online
    @Column(length = 20) public String paymentStatus = "pending";
    public String razorpayOrderId;
    public String razorpayPaymentId;
    @Column(length = 300) public String note;
    @Column(length = 20) public String status;
    public String riderId;
    public String riderName;
    public String riderPhone;
    public Instant riderAcceptedAt;
    public double riderFee;
    @Column(length = 300) public String cancelReason;
    public Instant createdAt = Instant.now();
    public Instant updatedAt = Instant.now();
    public Instant placedAt, acceptedAt, preparingAt, readyAt, assignedAt, pickedUpAt, outForDeliveryAt, deliveredAt, cancelledAt, rejectedAt;

    /** Delivery OTP: never serialised with the order; exposed only to the customer and admins via OrderDetail. */
    @JsonIgnore @Column(length = 4) public String otp;
    @JsonIgnore public int otpAttempts;

    public boolean isTakeaway() { return "takeaway".equals(orderType); }
}
