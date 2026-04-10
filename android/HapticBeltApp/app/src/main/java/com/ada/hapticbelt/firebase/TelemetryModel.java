package com.ada.hapticbelt.firebase;

/**
 * Data model for belt telemetry payload from Firebase.
 * Mirrors the JSON structure in /belt_telemetry.
 */
public class TelemetryModel {

    // IMU
    public double accelX, accelY, accelZ;
    public double gyroX, gyroY, gyroZ;
    public double pitch, roll, yaw;

    // Environment
    public double temperature;
    public double humidity;

    // Health
    public int bpm;
    public int spo2;
    public double bodyTemp;
    public double gsr;

    // Location
    public double lat, lng;
    public double accuracy;

    // Battery
    public int batteryLevel;
    public boolean charging;
    public double voltage;

    // Actuators
    public boolean motorLeftActive;
    public int motorLeftPwm;
    public boolean motorRightActive;
    public int motorRightPwm;
    public boolean[] leds = new boolean[4];

    // Sources
    public String imuSource, tempSource, bpmSource, spo2Source;
    public String gpsSource, batterySource;

    // Meta
    public long timestamp;
    public String deviceId;
    public String firmwareVersion;

    /**
     * Parse from Firebase DataSnapshot
     */
    public static TelemetryModel fromSnapshot(com.google.firebase.database.DataSnapshot snapshot) {
        TelemetryModel model = new TelemetryModel();

        try {
            // Timestamp
            model.timestamp = getLong(snapshot, "timestamp");
            model.deviceId = getString(snapshot, "device_id");
            model.firmwareVersion = getString(snapshot, "firmware_version");

            // IMU
            com.google.firebase.database.DataSnapshot imu = snapshot.child("imu");
            com.google.firebase.database.DataSnapshot accel = imu.child("accel");
            model.accelX = getDouble(accel, "x");
            model.accelY = getDouble(accel, "y");
            model.accelZ = getDouble(accel, "z");
            com.google.firebase.database.DataSnapshot gyro = imu.child("gyro");
            model.gyroX = getDouble(gyro, "x");
            model.gyroY = getDouble(gyro, "y");
            model.gyroZ = getDouble(gyro, "z");
            model.pitch = getDouble(imu, "pitch");
            model.roll = getDouble(imu, "roll");
            model.yaw = getDouble(imu, "yaw");

            // Environment
            com.google.firebase.database.DataSnapshot env = snapshot.child("environment");
            model.temperature = getDouble(env, "temperature");
            model.humidity = getDouble(env, "humidity");

            // Health
            com.google.firebase.database.DataSnapshot health = snapshot.child("health");
            model.bpm = getInt(health, "bpm");
            model.spo2 = getInt(health, "spo2");
            model.bodyTemp = getDouble(health, "body_temp");
            model.gsr = getDouble(health, "gsr");

            // Location
            com.google.firebase.database.DataSnapshot loc = snapshot.child("location");
            model.lat = getDouble(loc, "lat");
            model.lng = getDouble(loc, "lng");
            model.accuracy = getDouble(loc, "accuracy");

            // Battery
            com.google.firebase.database.DataSnapshot batt = snapshot.child("battery");
            model.batteryLevel = getInt(batt, "level");
            model.charging = getBool(batt, "charging");
            model.voltage = getDouble(batt, "voltage");

            // Actuators
            com.google.firebase.database.DataSnapshot act = snapshot.child("actuators");
            com.google.firebase.database.DataSnapshot mL = act.child("motor_left");
            model.motorLeftActive = getBool(mL, "active");
            model.motorLeftPwm = getInt(mL, "pwm");
            com.google.firebase.database.DataSnapshot mR = act.child("motor_right");
            model.motorRightActive = getBool(mR, "active");
            model.motorRightPwm = getInt(mR, "pwm");

            com.google.firebase.database.DataSnapshot ledSnap = act.child("leds");
            int i = 0;
            for (com.google.firebase.database.DataSnapshot led : ledSnap.getChildren()) {
                if (i < 4) model.leds[i++] = Boolean.TRUE.equals(led.getValue(Boolean.class));
            }

            // Sources
            com.google.firebase.database.DataSnapshot src = snapshot.child("source");
            model.imuSource = getString(src, "imu");
            model.tempSource = getString(src, "temperature");
            model.bpmSource = getString(src, "bpm");
            model.spo2Source = getString(src, "spo2");
            model.gpsSource = getString(src, "gps_lat");
            model.batterySource = getString(src, "battery");

        } catch (Exception e) {
            e.printStackTrace();
        }

        return model;
    }

    // ─── Safe getters ───

    private static double getDouble(com.google.firebase.database.DataSnapshot snap, String key) {
        Object val = snap.child(key).getValue();
        if (val instanceof Number) return ((Number) val).doubleValue();
        return 0;
    }

    private static int getInt(com.google.firebase.database.DataSnapshot snap, String key) {
        Object val = snap.child(key).getValue();
        if (val instanceof Number) return ((Number) val).intValue();
        return 0;
    }

    private static long getLong(com.google.firebase.database.DataSnapshot snap, String key) {
        Object val = snap.child(key).getValue();
        if (val instanceof Number) return ((Number) val).longValue();
        return 0;
    }

    private static String getString(com.google.firebase.database.DataSnapshot snap, String key) {
        Object val = snap.child(key).getValue();
        return val != null ? val.toString() : "";
    }

    private static boolean getBool(com.google.firebase.database.DataSnapshot snap, String key) {
        Object val = snap.child(key).getValue();
        return Boolean.TRUE.equals(val);
    }
}
