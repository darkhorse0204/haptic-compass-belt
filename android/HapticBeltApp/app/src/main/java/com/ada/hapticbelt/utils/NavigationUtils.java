package com.ada.hapticbelt.utils;

/**
 * Navigation utility methods — Bearing computation and motor mapping.
 * Mirrors the web dashboard's navigation-engine.js.
 */
public class NavigationUtils {

    private static final double DEG2RAD = Math.PI / 180.0;
    private static final double RAD2DEG = 180.0 / Math.PI;
    private static final double EARTH_RADIUS = 6371000; // meters

    // Home: SJT, VIT Vellore
    public static final double HOME_LAT = 12.9692;
    public static final double HOME_LNG = 79.1559;

    /**
     * Haversine distance between two GPS coordinates in meters.
     */
    public static double haversineDistance(double lat1, double lng1, double lat2, double lng2) {
        double dLat = (lat2 - lat1) * DEG2RAD;
        double dLng = (lng2 - lng1) * DEG2RAD;
        double a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
                Math.cos(lat1 * DEG2RAD) * Math.cos(lat2 * DEG2RAD) *
                        Math.sin(dLng / 2) * Math.sin(dLng / 2);
        double c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        return EARTH_RADIUS * c;
    }

    /**
     * Compute bearing from point 1 to point 2 in degrees (0=North, clockwise).
     */
    public static double computeBearing(double lat1, double lng1, double lat2, double lng2) {
        double phi1 = lat1 * DEG2RAD;
        double phi2 = lat2 * DEG2RAD;
        double dLambda = (lng2 - lng1) * DEG2RAD;

        double y = Math.sin(dLambda) * Math.cos(phi2);
        double x = Math.cos(phi1) * Math.sin(phi2) -
                Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLambda);
        return (Math.atan2(y, x) * RAD2DEG + 360) % 360;
    }

    /**
     * Compute directional error in [-180, 180].
     * Positive = turn right, negative = turn left.
     */
    public static double computeDirectionalError(double bearing, double heading) {
        return ((bearing - heading) + 540) % 360 - 180;
    }

    /**
     * Compass direction label from bearing.
     */
    public static String bearingToCompass(double bearing) {
        String[] dirs = {"N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE",
                "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"};
        int index = (int) Math.round(bearing / 22.5) % 16;
        return dirs[index];
    }

    /**
     * Format distance human-readable.
     */
    public static String formatDistance(double meters) {
        if (meters < 1000) return Math.round(meters) + "m";
        return String.format("%.1fkm", meters / 1000.0);
    }
}
