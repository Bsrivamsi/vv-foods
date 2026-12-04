package com.vvfoods.service;

import java.time.LocalTime;
import java.time.ZoneId;

public final class Money {
    private Money() {}
    public static final ZoneId IST = ZoneId.of("Asia/Kolkata");
    public static double r2(double v) { return Math.round(v * 100.0) / 100.0; }

    public static double distanceKm(double lat1, double lng1, double lat2, double lng2) {
        double R = 6371.0088, dLat = Math.toRadians(lat2 - lat1), dLng = Math.toRadians(lng2 - lng1);
        double a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
        return 2 * R * Math.asin(Math.sqrt(a));
    }

    /** Open now in IST. Equal times = 24h; overnight windows (e.g. 18:00–02:00) supported. */
    public static boolean isOpenNow(boolean isOpen, String open, String close) {
        if (!isOpen) return false;
        String t = LocalTime.now(IST).toString().substring(0, 5);
        String o = open.substring(0, 5), c = close.substring(0, 5);
        if (o.equals(c)) return true;
        if (o.compareTo(c) < 0) return t.compareTo(o) >= 0 && t.compareTo(c) < 0;
        return t.compareTo(o) >= 0 || t.compareTo(c) < 0;
    }
}
