package com.vvfoods.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "app")
public record AppProps(String corsOrigins, Jwt jwt, String uploadDir, String publicBaseUrl, Razorpay razorpay, Bootstrap bootstrap) {
    public record Jwt(String secret, int ttlHours) {}
    public record Razorpay(String keyId, String keySecret, String webhookSecret) {
        public boolean configured() { return keyId != null && !keyId.isBlank() && keySecret != null && !keySecret.isBlank(); }
    }
    public record Bootstrap(String adminEmail, String adminPassword, String adminPhone, boolean demoRider) {}
}
