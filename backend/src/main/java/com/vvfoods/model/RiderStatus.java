package com.vvfoods.model;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "rider_status")
public class RiderStatus {
    @Id public String riderId;
    public boolean isOnline;
    public Instant lastSeenAt = Instant.now();
}
