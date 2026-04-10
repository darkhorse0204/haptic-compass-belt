package com.ada.hapticbelt.firebase;

import com.google.firebase.database.DatabaseReference;
import com.google.firebase.database.FirebaseDatabase;
import com.google.firebase.database.ValueEventListener;
import com.google.firebase.database.DataSnapshot;
import com.google.firebase.database.DatabaseError;

import androidx.annotation.NonNull;

import java.util.HashMap;
import java.util.Map;

/**
 * Firebase Realtime Database synchronization layer.
 * Handles all read/write operations for telemetry, commands, and history.
 */
public class FirebaseSync {

    private static FirebaseSync instance;
    private final FirebaseDatabase database;
    private final DatabaseReference telemetryRef;
    private final DatabaseReference commandsRef;
    private final DatabaseReference historyRef;

    // Safe location: SJT, VIT Vellore
    public static final double HOME_LAT = 12.9692;
    public static final double HOME_LNG = 79.1559;

    private FirebaseSync() {
        database = FirebaseDatabase.getInstance();
        
        // Enable offline persistence MUST be done before getting references
        try {
            database.setPersistenceEnabled(true);
        } catch (Exception e) {
            // Persistence may already be enabled elsewhere
        }
        
        telemetryRef = database.getReference("belt_telemetry");
        commandsRef = database.getReference("belt_commands");
        historyRef = database.getReference("belt_history");

        telemetryRef.keepSynced(true);
        commandsRef.keepSynced(true);
    }

    public static synchronized FirebaseSync getInstance() {
        if (instance == null) {
            instance = new FirebaseSync();
        }
        return instance;
    }

    // ─── Telemetry ───

    public void subscribeTelemetry(ValueEventListener listener) {
        telemetryRef.addValueEventListener(listener);
    }

    public void unsubscribeTelemetry(ValueEventListener listener) {
        telemetryRef.removeEventListener(listener);
    }

    // ─── Commands ───

    public void publishCommand(String mode, double destLat, double destLng) {
        Map<String, Object> command = new HashMap<>();
        command.put("mode", mode);

        Map<String, Object> dest = new HashMap<>();
        dest.put("lat", destLat);
        dest.put("lng", destLng);
        command.put("destination", dest);

        command.put("alert_level", mode.equals("panic") ? "critical" : "normal");
        command.put("led_pattern", mode);
        command.put("updated_at", System.currentTimeMillis());
        command.put("source", "android");

        commandsRef.setValue(command);
    }

    public void subscribeCommands(ValueEventListener listener) {
        commandsRef.addValueEventListener(listener);
    }

    // ─── History ───

    public void subscribeHistory(ValueEventListener listener) {
        historyRef.orderByChild("timestamp").limitToLast(100)
                .addValueEventListener(listener);
    }

    // ─── Utility ───

    public DatabaseReference getTelemetryRef() { return telemetryRef; }
    public DatabaseReference getCommandsRef() { return commandsRef; }
    public DatabaseReference getHistoryRef() { return historyRef; }
}
