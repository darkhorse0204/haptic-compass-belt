package com.ada.hapticbelt;

import android.os.Bundle;
import android.widget.EditText;
import android.widget.TextView;

import androidx.annotation.NonNull;
import androidx.appcompat.app.AppCompatActivity;

import com.ada.hapticbelt.firebase.FirebaseSync;
import com.ada.hapticbelt.firebase.TelemetryModel;
import com.ada.hapticbelt.utils.NavigationUtils;
import com.google.android.material.button.MaterialButton;
import com.google.firebase.database.DataSnapshot;
import com.google.firebase.database.DatabaseError;
import com.google.firebase.database.ValueEventListener;

/**
 * ControlPanelActivity — Send commands to the belt device.
 * Supports IDLE, GUIDE_HOME, and PANIC modes with destination configuration.
 */
public class ControlPanelActivity extends AppCompatActivity {

    private FirebaseSync firebaseSync;
    private String currentMode = "idle";
    private double destLat = FirebaseSync.HOME_LAT;
    private double destLng = FirebaseSync.HOME_LNG;

    private MaterialButton btnIdle, btnGuideHome, btnPanic;
    private EditText etDestLat, etDestLng;
    private TextView tvControlStatus;
    private ValueEventListener telemetryListener;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_control_panel);

        firebaseSync = FirebaseSync.getInstance();

        // Bind views
        btnIdle = findViewById(R.id.btnIdle);
        btnGuideHome = findViewById(R.id.btnGuideHome);
        btnPanic = findViewById(R.id.btnPanic);
        etDestLat = findViewById(R.id.etDestLat);
        etDestLng = findViewById(R.id.etDestLng);
        tvControlStatus = findViewById(R.id.tvControlStatus);

        // Back button
        findViewById(R.id.btnBack).setOnClickListener(v -> finish());

        // Mode buttons
        btnIdle.setOnClickListener(v -> setMode("idle"));
        btnGuideHome.setOnClickListener(v -> setMode("guide_home"));
        btnPanic.setOnClickListener(v -> setMode("panic"));

        // Set destination button
        findViewById(R.id.btnSetDest).setOnClickListener(v -> {
            try {
                destLat = Double.parseDouble(etDestLat.getText().toString());
                destLng = Double.parseDouble(etDestLng.getText().toString());
                publishCommand();
            } catch (NumberFormatException e) {
                tvControlStatus.setText("Invalid coordinates");
            }
        });

        // Listen for telemetry to update status
        telemetryListener = new ValueEventListener() {
            @Override
            public void onDataChange(@NonNull DataSnapshot snapshot) {
                if (snapshot.exists()) {
                    TelemetryModel data = TelemetryModel.fromSnapshot(snapshot);
                    updateStatus(data);
                }
            }
            @Override
            public void onCancelled(@NonNull DatabaseError error) {}
        };
        firebaseSync.subscribeTelemetry(telemetryListener);
    }

    private void setMode(String mode) {
        currentMode = mode;
        publishCommand();

        // Update button visual state
        btnIdle.setAlpha(mode.equals("idle") ? 1.0f : 0.5f);
        btnGuideHome.setAlpha(mode.equals("guide_home") ? 1.0f : 0.5f);
        btnPanic.setAlpha(mode.equals("panic") ? 1.0f : 0.5f);
    }

    private void publishCommand() {
        firebaseSync.publishCommand(currentMode, destLat, destLng);
    }

    private void updateStatus(TelemetryModel data) {
        runOnUiThread(() -> {
            double distance = NavigationUtils.haversineDistance(data.lat, data.lng, destLat, destLng);
            double bearing = NavigationUtils.computeBearing(data.lat, data.lng, destLat, destLng);
            String compass = NavigationUtils.bearingToCompass(bearing);

            String status = String.format(
                    "Mode: %s\nDistance: %s\nBearing: %.1f° %s\nMotors: L=%d R=%d\nPatient: %.4f, %.4f",
                    currentMode.toUpperCase(),
                    NavigationUtils.formatDistance(distance),
                    bearing, compass,
                    data.motorLeftPwm, data.motorRightPwm,
                    data.lat, data.lng);

            tvControlStatus.setText(status);
        });
    }

    @Override
    protected void onDestroy() {
        super.onDestroy();
        if (telemetryListener != null) {
            firebaseSync.unsubscribeTelemetry(telemetryListener);
        }
    }
}
