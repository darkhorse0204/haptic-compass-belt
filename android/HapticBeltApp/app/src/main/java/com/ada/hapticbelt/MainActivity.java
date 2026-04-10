package com.ada.hapticbelt;

import android.content.Intent;
import android.os.Bundle;
import android.widget.TextView;

import androidx.annotation.NonNull;
import androidx.appcompat.app.AppCompatActivity;
import androidx.cardview.widget.CardView;

import com.ada.hapticbelt.firebase.FirebaseSync;
import com.ada.hapticbelt.firebase.TelemetryModel;
import com.ada.hapticbelt.utils.AlertManager;
import com.google.firebase.database.DataSnapshot;
import com.google.firebase.database.DatabaseError;
import com.google.firebase.database.ValueEventListener;

/**
 * MainActivity — Main dashboard showing vital status cards and navigation to sub-screens.
 * Subscribes to Firebase telemetry in real-time.
 */
public class MainActivity extends AppCompatActivity {

    private TextView tvBPM, tvSpO2, tvBattery;
    private TextView tvCurrentMode, tvMotorL, tvMotorR;
    private TextView tvTemp, tvHumidity, tvBodyTemp;
    private TextView tvConnectionStatus, tvLastAlert;
    private FirebaseSync firebaseSync;
    private AlertManager alertManager;
    private ValueEventListener telemetryListener;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_main);

        // Initialize Firebase
        firebaseSync = FirebaseSync.getInstance();
        alertManager = new AlertManager(this);

        // Bind views
        tvBPM = findViewById(R.id.tvBPM);
        tvSpO2 = findViewById(R.id.tvSpO2);
        tvBattery = findViewById(R.id.tvBattery);
        tvCurrentMode = findViewById(R.id.tvCurrentMode);
        tvMotorL = findViewById(R.id.tvMotorL);
        tvMotorR = findViewById(R.id.tvMotorR);
        tvTemp = findViewById(R.id.tvTemp);
        tvHumidity = findViewById(R.id.tvHumidity);
        tvBodyTemp = findViewById(R.id.tvBodyTemp);
        tvConnectionStatus = findViewById(R.id.tvConnectionStatus);
        tvLastAlert = findViewById(R.id.tvLastAlert);

        // Navigation card click listeners
        CardView cardMap = findViewById(R.id.cardMap);
        CardView cardHealth = findViewById(R.id.cardHealth);
        CardView cardControl = findViewById(R.id.cardControl);
        CardView cardAlerts = findViewById(R.id.cardAlerts);

        cardMap.setOnClickListener(v -> startActivity(new Intent(this, MapActivity.class)));
        cardHealth.setOnClickListener(v -> startActivity(new Intent(this, HealthMonitorActivity.class)));
        cardControl.setOnClickListener(v -> startActivity(new Intent(this, ControlPanelActivity.class)));
        cardAlerts.setOnClickListener(v -> startActivity(new Intent(this, AlertHistoryActivity.class)));

        // Subscribe to telemetry
        subscribeTelemetry();
    }

    private void subscribeTelemetry() {
        telemetryListener = new ValueEventListener() {
            @Override
            public void onDataChange(@NonNull DataSnapshot snapshot) {
                if (snapshot.exists()) {
                    TelemetryModel data = TelemetryModel.fromSnapshot(snapshot);
                    updateUI(data);
                    alertManager.checkThresholds(data.bpm, data.spo2, data.bodyTemp, data.gsr, data.batteryLevel);
                }
            }

            @Override
            public void onCancelled(@NonNull DatabaseError error) {
                tvConnectionStatus.setText("✗ Disconnected");
                tvConnectionStatus.setTextColor(getColor(R.color.accent_red));
            }
        };

        firebaseSync.subscribeTelemetry(telemetryListener);
    }

    private void updateUI(TelemetryModel data) {
        runOnUiThread(() -> {
            // Vital stats
            tvBPM.setText(String.valueOf(data.bpm));
            tvSpO2.setText(String.valueOf(data.spo2));
            tvBattery.setText(String.valueOf(data.batteryLevel));

            // Color BPM by value
            if (data.bpm > 100) tvBPM.setTextColor(getColor(R.color.accent_red));
            else tvBPM.setTextColor(getColor(R.color.accent_red));

            // Battery color
            if (data.batteryLevel < 20) tvBattery.setTextColor(getColor(R.color.accent_red));
            else tvBattery.setTextColor(getColor(R.color.accent_green));

            // Actuator status
            tvMotorL.setText(data.motorLeftActive ? "PWM " + data.motorLeftPwm : "OFF");
            tvMotorR.setText(data.motorRightActive ? "PWM " + data.motorRightPwm : "OFF");

            // Environment
            tvTemp.setText(String.format("%.1f°C", data.temperature));
            tvHumidity.setText(String.format("%.0f%%", data.humidity));
            tvBodyTemp.setText(String.format("%.1f°C", data.bodyTemp));

            // Connection status
            tvConnectionStatus.setText("● Connected");
            tvConnectionStatus.setTextColor(getColor(R.color.accent_green));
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
