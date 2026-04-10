package com.ada.hapticbelt.utils;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Context;
import android.os.Build;
import android.os.VibrationEffect;
import android.os.Vibrator;

import androidx.core.app.NotificationCompat;

/**
 * Alert manager for health threshold monitoring and notifications.
 */
public class AlertManager {

    private static final String CHANNEL_ID = "haptic_belt_alerts";
    private static final String CHANNEL_NAME = "Belt Alerts";

    // Health thresholds
    public static final int BPM_LOW = 50;
    public static final int BPM_HIGH = 140;
    public static final int SPO2_LOW = 90;
    public static final double BODY_TEMP_HIGH = 38.5;
    public static final double GSR_HIGH = 7.0;
    public static final int BATTERY_LOW = 15;

    private final Context context;
    private final NotificationManager notificationManager;
    private int notificationId = 1000;

    public AlertManager(Context context) {
        this.context = context;
        notificationManager = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        createNotificationChannel();
    }

    private void createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                    CHANNEL_ID, CHANNEL_NAME, NotificationManager.IMPORTANCE_HIGH);
            channel.setDescription("Alerts from Haptic Compass Belt");
            channel.enableVibration(true);
            notificationManager.createNotificationChannel(channel);
        }
    }

    /**
     * Check all health values and fire alerts if thresholds exceeded.
     */
    public void checkThresholds(int bpm, int spo2, double bodyTemp, double gsr, int battery) {
        if (bpm > 0 && bpm < BPM_LOW)
            fireAlert("⚠️ Low Heart Rate", "BPM dropped to " + bpm);
        if (bpm > BPM_HIGH)
            fireAlert("⚠️ High Heart Rate", "BPM spiked to " + bpm);
        if (spo2 > 0 && spo2 < SPO2_LOW)
            fireAlert("🚨 Low SpO2", "Blood oxygen at " + spo2 + "%");
        if (bodyTemp > BODY_TEMP_HIGH)
            fireAlert("🌡️ High Body Temperature", String.format("%.1f°C detected", bodyTemp));
        if (gsr > GSR_HIGH)
            fireAlert("⚡ High Stress Detected", String.format("GSR: %.1f µS", gsr));
        if (battery > 0 && battery < BATTERY_LOW)
            fireAlert("🔋 Low Battery", "Battery at " + battery + "%");
    }

    /**
     * Fire a notification alert.
     */
    public void fireAlert(String title, String message) {
        NotificationCompat.Builder builder = new NotificationCompat.Builder(context, CHANNEL_ID)
                .setSmallIcon(android.R.drawable.ic_dialog_alert)
                .setContentTitle(title)
                .setContentText(message)
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setAutoCancel(true);

        notificationManager.notify(notificationId++, builder.build());

        // Vibrate phone
        try {
            Vibrator vibrator = (Vibrator) context.getSystemService(Context.VIBRATOR_SERVICE);
            if (vibrator != null && vibrator.hasVibrator()) {
                vibrator.vibrate(VibrationEffect.createOneShot(500, VibrationEffect.DEFAULT_AMPLITUDE));
            }
        } catch (Exception ignored) {}
    }
}
