package com.vvfoods.web;

import com.vvfoods.model.*;
import jakarta.validation.constraints.*;
import java.util.ArrayList;
import java.util.List;

/** Request / response shapes. JSON uses snake_case (see application.yml), matching the React app's types. */
public final class Dto {
    private Dto() {}

    // ---------- auth ----------
    public static class RegisterReq {
        @NotBlank(message = "Please enter your name") @Size(min = 2, max = 80, message = "Name must be 2–80 characters") public String fullName;
        @NotBlank(message = "Enter your email address") @Email(message = "Enter a valid email address") public String email;
        @NotBlank(message = "Enter your mobile number") public String phone;
        @NotBlank(message = "Choose a password") @Size(min = 8, max = 72, message = "Password must be at least 8 characters") public String password;
    }
    public static class LoginReq {
        @NotBlank(message = "Enter your email or mobile number") public String identifier;
        @NotBlank(message = "Enter your password") public String password;
    }
    public static class AuthRes {
        public String token; public User profile;
        public AuthRes(String token, User profile) { this.token = token; this.profile = profile; }
    }
    public static class ProfilePatch { public String fullName; public String phone; }
    public static class PasswordChange {
        @NotBlank(message = "Enter your current password") public String currentPassword;
        @NotBlank @Size(min = 8, max = 72, message = "New password must be at least 8 characters") public String newPassword;
    }

    public static class ForgotReq { @NotBlank(message = "Enter your email or mobile number") public String identifier; }
    public static class ResetReq {
        @NotBlank(message = "Enter your email or mobile number") public String identifier;
        @NotBlank(message = "Enter the 6-digit code") public String code;
        @NotBlank(message = "Choose a new password") @Size(min = 8, max = 72, message = "Password must be at least 8 characters") public String newPassword;
    }
    public static class TempPassword {
        @NotBlank @Size(min = 8, max = 72, message = "Temporary password must be at least 8 characters") public String password;
    }
    public static class Message { public String message; public Message(String m) { message = m; } }

    // ---------- catalog ----------
    public static class MenuItemInput {
        public String id;
        @NotBlank(message = "Choose a category") public String categoryId;
        @NotBlank(message = "Name is required") @Size(max = 80) public String name;
        @Size(max = 300) public String description = "";
        @PositiveOrZero public double price;
        public boolean isVeg;
        @Min(0) @Max(3) public int spiceLevel;
        public String imageUrl;
        public boolean isAvailable = true;
        public boolean isBestseller;
        @Min(0) @Max(240) public int prepMinutes = 15;
        public int sort;
        public List<VariantInput> variants = new ArrayList<>();
    }
    public static class VariantInput { public String id; public String name; public double price; public int sort; public boolean isAvailable = true; }
    public static class MenuPatch { public Boolean isAvailable; public Boolean isBestseller; public Boolean isVeg; }

    // ---------- orders ----------
    public static class CartLine { public String itemId; public String variantId; public int qty; }
    public static class OrderInput {
        public List<CartLine> lines = new ArrayList<>();
        public String addressId;
        public String couponCode;
        public String paymentMethod; // place only
        public String note;          // place only
    }
    public static class QuoteLine extends CartLine {
        public String name; public String variantName; public double price; public boolean isVeg; public double lineTotal;
    }
    public static class Quote {
        public boolean ok; public List<String> errors = new ArrayList<>(); public String couponError; public String couponCode;
        public List<QuoteLine> lines = new ArrayList<>();
        public double itemsTotal, discount, packagingFee, deliveryFee, tax, gstPercent, grandTotal;
        public Double distanceKm; public boolean isOpen;
    }
    public static class OrderDetail {
        public Order order; public List<OrderItem> items; public List<StatusHistory> history; public String otp; public Review review;
    }
    public static class Reason { public String reason; }
    public static class StatusChange { @NotBlank public String status; public String reason; }
    public static class Assign { @NotBlank public String riderId; }
    public static class ReviewReq { @Min(1) @Max(5) public int rating; @Size(max = 500) public String comment; }
    public static class IdList { public List<String> ids = new ArrayList<>(); }

    // ---------- payments ----------
    public static class RazorpayStart {
        public String keyId, razorpayOrderId, currency = "INR", name, phone, email; public long amount; public long orderNo; public boolean demo;
    }
    public static class VerifyPayment { public String razorpayOrderId, razorpayPaymentId, razorpaySignature; }

    // ---------- admin ----------
    public static class RiderCreate {
        @NotBlank(message = "Name is required") public String fullName;
        @NotBlank(message = "Mobile number is required") public String phone;
        @NotBlank @Email(message = "Enter a valid email") public String email;
        @NotBlank @Size(min = 8, message = "Password must be at least 8 characters") public String password;
    }
    public static class Active { public boolean active; }
    public static class RiderInfo { public User profile; public RiderStatus status; public long activeOrders; public long deliveredToday; }
    /** One rider's numbers for a day / date range (admin "Rider earnings"). */
    public static class RiderEarningsRow {
        public String riderId, riderName, phone; public boolean isActive;
        public long deliveries; public double earnings, codCollected, orderValue;
        public long staffOrders; public double staffOrderValue; // staff takeaway food: shown separately, never part of earnings
    }
    public static class RiderEarningsReport {
        public String from, to; public List<RiderEarningsRow> rows = new ArrayList<>(); public RiderEarningsRow totals;
    }
    public static class CustomerInfo { public User profile; public long orders; public double spent; public java.time.Instant lastOrderAt; }

    // ---------- rider ----------
    public static class Online { public boolean online; }
    public static class RiderActionReq { @NotBlank public String action; }
    public static class Otp { @NotBlank(message = "Enter the 4-digit OTP") public String otp; }
    public static class Location { public double lat; public double lng; public String orderId; public Double heading; }
}
