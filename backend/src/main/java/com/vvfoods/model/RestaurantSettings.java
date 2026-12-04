package com.vvfoods.model;

import jakarta.persistence.*;

@Entity
@Table(name = "restaurant_settings")
public class RestaurantSettings {
    @Id public Integer id = 1;
    public String restaurantName = "VV Foods";
    public boolean isOpen = true;
    @Column(length = 5) public String openTime = "11:00";
    @Column(length = 5) public String closeTime = "23:30";
    public double deliveryFee = 40;
    public double freeDeliveryAbove = 499;
    public double minOrder = 149;
    public double deliveryRadiusKm = 8;
    public double lat = 17.4483;
    public double lng = 78.3915;
    public double gstPercent = 5;
    public double packagingFee = 20;
    public double riderFeePerDelivery = 40;
    /** Typical kitchen time for an order (minutes). Nullable for old rows; see prepMinutes(). */
    public Integer prepTimeMinutes = 20;
    /** Average rider speed used for delivery ETAs (km/h). Nullable for old rows; see speedKmph(). */
    public Double avgSpeedKmph = 20.0;
    public String phone;
    public String email;
    @Column(length = 300) public String address;
    public String fssaiNo;
    public String gstin;

    public int prepMinutes() { return prepTimeMinutes == null || prepTimeMinutes <= 0 ? 20 : prepTimeMinutes; }
    public double speedKmph() { return avgSpeedKmph == null || avgSpeedKmph <= 0 ? 20.0 : avgSpeedKmph; }
}
