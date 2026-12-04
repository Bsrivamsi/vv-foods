package com.vvfoods.service;

import com.vvfoods.config.ApiException;

public final class Phones {
    private Phones() {}
    /** Accepts "98765 43210", "+91 98765-43210", "09876543210" → "+919876543210". */
    public static String normalize(String raw) {
        if (raw == null) throw ApiException.bad("Enter your mobile number");
        String d = raw.replaceAll("[^0-9]", "");
        if (d.length() == 12 && d.startsWith("91")) d = d.substring(2);
        else if (d.length() == 11 && d.startsWith("0")) d = d.substring(1);
        if (!d.matches("[6-9]\\d{9}")) throw ApiException.bad("Enter a valid 10-digit Indian mobile number");
        return "+91" + d;
    }
    public static boolean looksLikePhone(String s) { return s != null && s.replaceAll("[\\s()+-]", "").matches("\\d{10,12}"); }
}
