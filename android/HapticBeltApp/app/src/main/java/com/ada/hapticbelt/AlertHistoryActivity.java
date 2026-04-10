package com.ada.hapticbelt;

import android.os.Bundle;
import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.widget.TextView;

import androidx.annotation.NonNull;
import androidx.appcompat.app.AppCompatActivity;
import androidx.recyclerview.widget.LinearLayoutManager;
import androidx.recyclerview.widget.RecyclerView;

import com.ada.hapticbelt.firebase.FirebaseSync;
import com.google.firebase.database.DataSnapshot;
import com.google.firebase.database.DatabaseError;
import com.google.firebase.database.ValueEventListener;

import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Locale;

/**
 * AlertHistoryActivity — Shows historical telemetry entries and alerts.
 */
public class AlertHistoryActivity extends AppCompatActivity {

    private RecyclerView rvAlerts;
    private TextView tvAlertCount;
    private AlertAdapter adapter;
    private final List<AlertItem> alerts = new ArrayList<>();
    private FirebaseSync firebaseSync;
    private ValueEventListener historyListener;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_alert_history);

        firebaseSync = FirebaseSync.getInstance();

        tvAlertCount = findViewById(R.id.tvAlertCount);
        rvAlerts = findViewById(R.id.rvAlerts);
        rvAlerts.setLayoutManager(new LinearLayoutManager(this));
        adapter = new AlertAdapter(alerts);
        rvAlerts.setAdapter(adapter);

        findViewById(R.id.btnBack).setOnClickListener(v -> finish());

        // Subscribe to history
        historyListener = new ValueEventListener() {
            @Override
            public void onDataChange(@NonNull DataSnapshot snapshot) {
                alerts.clear();
                SimpleDateFormat sdf = new SimpleDateFormat("HH:mm:ss", Locale.getDefault());
                
                for (DataSnapshot entry : snapshot.getChildren()) {
                    AlertItem item = new AlertItem();
                    
                    Object tsObj = entry.child("timestamp").getValue();
                    if (tsObj instanceof Number) {
                        item.time = sdf.format(new Date(((Number) tsObj).longValue()));
                    } else {
                        item.time = "—";
                    }
                    
                    Object bpmObj = entry.child("bpm").getValue();
                    int bpm = bpmObj instanceof Number ? ((Number) bpmObj).intValue() : 0;
                    
                    Object spo2Obj = entry.child("spo2").getValue();
                    int spo2 = spo2Obj instanceof Number ? ((Number) spo2Obj).intValue() : 0;
                    
                    Object battObj = entry.child("battery").getValue();
                    int battery = battObj instanceof Number ? ((Number) battObj).intValue() : 0;
                    
                    item.message = String.format("BPM: %d | SpO2: %d%% | Battery: %d%%", bpm, spo2, battery);
                    
                    // Determine alert level
                    if (bpm > 140 || spo2 < 90) {
                        item.level = "critical";
                    } else if (bpm > 100 || spo2 < 95 || battery < 20) {
                        item.level = "warning";
                    } else {
                        item.level = "info";
                    }
                    
                    alerts.add(0, item); // newest first
                }
                
                runOnUiThread(() -> {
                    adapter.notifyDataSetChanged();
                    tvAlertCount.setText(String.valueOf(alerts.size()));
                });
            }

            @Override
            public void onCancelled(@NonNull DatabaseError error) {}
        };
        firebaseSync.subscribeHistory(historyListener);
    }

    @Override
    protected void onDestroy() {
        super.onDestroy();
        // Clean up listener
    }

    // ─── Data Model ───
    static class AlertItem {
        String time;
        String message;
        String level; // "info", "warning", "critical"
    }

    // ─── RecyclerView Adapter ───
    static class AlertAdapter extends RecyclerView.Adapter<AlertAdapter.ViewHolder> {
        private final List<AlertItem> items;

        AlertAdapter(List<AlertItem> items) { this.items = items; }

        @NonNull
        @Override
        public ViewHolder onCreateViewHolder(@NonNull ViewGroup parent, int viewType) {
            View view = LayoutInflater.from(parent.getContext()).inflate(
                    android.R.layout.simple_list_item_2, parent, false);
            return new ViewHolder(view);
        }

        @Override
        public void onBindViewHolder(@NonNull ViewHolder holder, int position) {
            AlertItem item = items.get(position);
            holder.tvTime.setText(item.time);
            holder.tvTime.setTextColor(0xFF8B949E);
            holder.tvMessage.setText(item.message);
            
            switch (item.level) {
                case "critical":
                    holder.tvMessage.setTextColor(0xFFFF3344);
                    break;
                case "warning":
                    holder.tvMessage.setTextColor(0xFFFFCC00);
                    break;
                default:
                    holder.tvMessage.setTextColor(0xFFE6EDF3);
                    break;
            }
        }

        @Override
        public int getItemCount() { return items.size(); }

        static class ViewHolder extends RecyclerView.ViewHolder {
            TextView tvTime, tvMessage;
            ViewHolder(@NonNull View itemView) {
                super(itemView);
                tvTime = itemView.findViewById(android.R.id.text1);
                tvMessage = itemView.findViewById(android.R.id.text2);
                itemView.setBackgroundColor(0xFF21283B);
            }
        }
    }
}
