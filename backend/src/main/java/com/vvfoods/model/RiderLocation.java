package com.vvfoods.model;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "rider_locations", indexes = @Index(name = "ix_loc_order", columnList = "orderId"))
public class RiderLocation {
    @Id public String riderId;
    public String orderId;
    public double lat;
    public double lng;
    public Double heading;
    public Instant updatedAt = Instant.now();
}
