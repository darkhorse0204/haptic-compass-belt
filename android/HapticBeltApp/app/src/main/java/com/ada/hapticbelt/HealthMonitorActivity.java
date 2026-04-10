package com.ada.hapticbelt;

import android.graphics.Color;
import android.os.Bundle;
import android.widget.TextView;

import androidx.annotation.NonNull;
import androidx.appcompat.app.AppCompatActivity;

import com.ada.hapticbelt.firebase.FirebaseSync;
import com.ada.hapticbelt.firebase.TelemetryModel;
import com.github.mikephil.charting.charts.LineChart;
import com.github.mikephil.charting.components.XAxis;
import com.github.mikephil.charting.components.YAxis;
import com.github.mikephil.charting.data.Entry;
import com.github.mikephil.charting.data.LineData;
import com.github.mikephil.charting.data.LineDataSet;
import com.google.firebase.database.DataSnapshot;
import com.google.firebase.database.DatabaseError;
import com.google.firebase.database.ValueEventListener;

import java.util.ArrayList;
import java.util.List;

/**
 * HealthMonitorActivity — Live charts for BPM, SpO2, and health vitals.
 */
public class HealthMonitorActivity extends AppCompatActivity {

    private LineChart chartBPM, chartSpO2;
    private TextView tvBpmCurrent, tvSpo2Current, tvGSR, tvBodyTempHealth;
    private FirebaseSync firebaseSync;
    private ValueEventListener telemetryListener;

    private final List<Entry> bpmEntries = new ArrayList<>();
    private final List<Entry> spo2Entries = new ArrayList<>();
    private int dataIndex = 0;
    private static final int MAX_DATA_POINTS = 60;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_health_monitor);

        firebaseSync = FirebaseSync.getInstance();

        // Bind views
        chartBPM = findViewById(R.id.chartBPM);
        chartSpO2 = findViewById(R.id.chartSpO2);
        tvBpmCurrent = findViewById(R.id.tvBpmCurrent);
        tvSpo2Current = findViewById(R.id.tvSpo2Current);
        tvGSR = findViewById(R.id.tvGSR);
        tvBodyTempHealth = findViewById(R.id.tvBodyTempHealth);

        findViewById(R.id.btnBack).setOnClickListener(v -> finish());

        // Setup charts
        setupChart(chartBPM, Color.parseColor("#FF4757"), 40f, 180f);
        setupChart(chartSpO2, Color.parseColor("#3742FA"), 85f, 100f);

        // Subscribe
        telemetryListener = new ValueEventListener() {
            @Override
            public void onDataChange(@NonNull DataSnapshot snapshot) {
                if (snapshot.exists()) {
                    TelemetryModel data = TelemetryModel.fromSnapshot(snapshot);
                    updateCharts(data);
                }
            }
            @Override
            public void onCancelled(@NonNull DatabaseError error) {}
        };
        firebaseSync.subscribeTelemetry(telemetryListener);
    }

    private void setupChart(LineChart chart, int color, float yMin, float yMax) {
        chart.setTouchEnabled(false);
        chart.setDragEnabled(false);
        chart.setScaleEnabled(false);
        chart.setDrawGridBackground(false);
        chart.getDescription().setEnabled(false);
        chart.getLegend().setEnabled(false);
        chart.setBackgroundColor(Color.TRANSPARENT);
        chart.setNoDataTextColor(Color.parseColor("#8B949E"));

        XAxis xAxis = chart.getXAxis();
        xAxis.setDrawLabels(false);
        xAxis.setDrawGridLines(false);
        xAxis.setDrawAxisLine(false);

        YAxis leftAxis = chart.getAxisLeft();
        leftAxis.setAxisMinimum(yMin);
        leftAxis.setAxisMaximum(yMax);
        leftAxis.setTextColor(Color.parseColor("#8B949E"));
        leftAxis.setTextSize(9f);
        leftAxis.setGridColor(Color.parseColor("#1A1A2E"));
        leftAxis.setDrawAxisLine(false);

        chart.getAxisRight().setEnabled(false);
    }

    private void updateCharts(TelemetryModel data) {
        runOnUiThread(() -> {
            dataIndex++;

            // BPM
            tvBpmCurrent.setText(data.bpm + " bpm");
            bpmEntries.add(new Entry(dataIndex, data.bpm));
            if (bpmEntries.size() > MAX_DATA_POINTS) bpmEntries.remove(0);

            LineDataSet bpmSet = new LineDataSet(bpmEntries, "BPM");
            styleDataSet(bpmSet, Color.parseColor("#FF4757"));
            chartBPM.setData(new LineData(bpmSet));
            chartBPM.invalidate();

            // SpO2
            tvSpo2Current.setText(data.spo2 + "%");
            spo2Entries.add(new Entry(dataIndex, data.spo2));
            if (spo2Entries.size() > MAX_DATA_POINTS) spo2Entries.remove(0);

            LineDataSet spo2Set = new LineDataSet(spo2Entries, "SpO2");
            styleDataSet(spo2Set, Color.parseColor("#3742FA"));
            chartSpO2.setData(new LineData(spo2Set));
            chartSpO2.invalidate();

            // Other metrics
            tvGSR.setText(String.format("%.1f µS", data.gsr));
            tvBodyTempHealth.setText(String.format("%.1f°C", data.bodyTemp));
        });
    }

    private void styleDataSet(LineDataSet set, int color) {
        set.setColor(color);
        set.setLineWidth(2f);
        set.setDrawCircles(false);
        set.setDrawValues(false);
        set.setMode(LineDataSet.Mode.CUBIC_BEZIER);
        set.setCubicIntensity(0.2f);
        set.setDrawFilled(true);
        set.setFillColor(color);
        set.setFillAlpha(20);
    }

    @Override
    protected void onDestroy() {
        super.onDestroy();
        if (telemetryListener != null) {
            firebaseSync.unsubscribeTelemetry(telemetryListener);
        }
    }
}
