package com.ada.hapticbelt;

import android.os.Bundle;
import android.os.Handler;
import android.preference.PreferenceManager;
import android.view.View;
import android.widget.TextView;
import android.widget.LinearLayout;

import androidx.annotation.NonNull;
import androidx.appcompat.app.AppCompatActivity;

import com.ada.hapticbelt.firebase.FirebaseSync;
import com.ada.hapticbelt.firebase.TelemetryModel;
import com.ada.hapticbelt.utils.NavigationUtils;
import com.google.firebase.database.DataSnapshot;
import com.google.firebase.database.DatabaseError;
import com.google.firebase.database.ValueEventListener;

import org.osmdroid.config.Configuration;
import org.osmdroid.tileprovider.tilesource.TileSourceFactory;
import org.osmdroid.util.GeoPoint;
import org.osmdroid.views.MapView;
import org.osmdroid.views.overlay.Marker;

/**
 * MapActivity — Patient location tracking with OLA Maps.
 * Falls back to text display if OLA SDK is not available.
 */
public class MapActivity extends AppCompatActivity {

    private FirebaseSync firebaseSync;
    private ValueEventListener telemetryListener;
    private ValueEventListener commandListener;
    
    private Handler demoHandler = new Handler();
    private boolean isDemoMode = false;
    private long demoStartTime = 0;

    private TextView tvDistance, tvPosition, tvBearing, tvCurrentModeMap;
    private LinearLayout overlayReachedHome;
    private MapView mapView;
    private Marker patientMarker;
    private Marker homeMarker;

    // Destination (SJT VIT Vellore)
    private final double destLat = FirebaseSync.HOME_LAT;
    private final double destLng = FirebaseSync.HOME_LNG;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // Initialize OSM config before creating layout
        Configuration.getInstance().load(getApplicationContext(), PreferenceManager.getDefaultSharedPreferences(getApplicationContext()));
        Configuration.getInstance().setUserAgentValue(getPackageName());

        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_map);

        firebaseSync = FirebaseSync.getInstance();

        tvDistance = findViewById(R.id.tvDistance);
        tvPosition = findViewById(R.id.tvPosition);
        tvBearing = findViewById(R.id.tvBearing);
        tvCurrentModeMap = findViewById(R.id.tvCurrentModeMap);
        overlayReachedHome = findViewById(R.id.overlayReachedHome);
        mapView = findViewById(R.id.mapView);

        findViewById(R.id.btnBack).setOnClickListener(v -> finish());

        // Initialize OSMDroid Map
        initMap();

        // Subscribe to telemetry
        telemetryListener = new ValueEventListener() {
            @Override
            public void onDataChange(@NonNull DataSnapshot snapshot) {
                if (snapshot.exists()) {
                    TelemetryModel data = TelemetryModel.fromSnapshot(snapshot);
                    updateMapData(data);
                }
            }
            @Override
            public void onCancelled(@NonNull DatabaseError error) {}
        };
        firebaseSync.subscribeTelemetry(telemetryListener);

        // Subscribe to commands to trigger Demo Sequence
        commandListener = new ValueEventListener() {
            @Override
            public void onDataChange(@NonNull DataSnapshot snapshot) {
                if (snapshot.exists() && snapshot.hasChild("mode")) {
                    String mode = snapshot.child("mode").getValue(String.class);
                    tvCurrentModeMap.setText("Mode: " + (mode != null ? mode.toUpperCase() : "IDLE"));
                    
                    if ("guide_home".equals(mode)) {
                        Long updated = snapshot.child("updated_at").getValue(Long.class);
                        if (updated != null && (System.currentTimeMillis() - updated < 30000)) {
                            // Demo Active
                            isDemoMode = true;
                            overlayReachedHome.setVisibility(View.GONE);
                        } else {
                            isDemoMode = false;
                        }
                    } else {
                        isDemoMode = false;
                        if (!"arrived".equals(mode)) {
                            overlayReachedHome.setVisibility(View.GONE);
                        }
                    }
                }
            }
            @Override
            public void onCancelled(@NonNull DatabaseError error) {}
        };
        firebaseSync.subscribeCommands(commandListener);
    }

    private void updateMapData(TelemetryModel data) {
        // If in demo mode and 25s elapsed, show Reached Home
        if (isDemoMode) {
             long elapsed = System.currentTimeMillis() - demoStartTime;
             if (elapsed >= 25000) {
                 overlayReachedHome.setVisibility(View.VISIBLE);
                 tvCurrentModeMap.setText("Mode: REACHED HOME");
             }
        }
        updateMapDataInternal(data.lat, data.lng);
    }

    private void initMap() {
        mapView.setTileSource(TileSourceFactory.MAPNIK);
        mapView.setMultiTouchControls(true);
        mapView.getController().setZoom(16.0);
        mapView.getController().setCenter(new GeoPoint(destLat, destLng));

        // Setup Home Marker
        homeMarker = new Marker(mapView);
        homeMarker.setPosition(new GeoPoint(destLat, destLng));
        homeMarker.setTitle("Home Zone (SJT)");
        homeMarker.setAnchor(Marker.ANCHOR_CENTER, Marker.ANCHOR_BOTTOM);
        mapView.getOverlays().add(homeMarker);

        // Setup Patient Marker
        patientMarker = new Marker(mapView);
        patientMarker.setPosition(new GeoPoint(destLat, destLng));
        patientMarker.setTitle("Patient Location");
        patientMarker.setAnchor(Marker.ANCHOR_CENTER, Marker.ANCHOR_BOTTOM);
        mapView.getOverlays().add(patientMarker);
    }
    
    private void updateMapDataInternal(double lat, double lng) {
        runOnUiThread(() -> {
            double distance = NavigationUtils.haversineDistance(lat, lng, destLat, destLng);
            double bearing = NavigationUtils.computeBearing(lat, lng, destLat, destLng);
            String compass = NavigationUtils.bearingToCompass(bearing);

            tvDistance.setText(NavigationUtils.formatDistance(distance));
            tvPosition.setText(String.format("%.6f, %.6f", lat, lng));
            tvBearing.setText(String.format("%.1f° %s", bearing, compass));

            // Update real map marker and center camera
            GeoPoint patientPos = new GeoPoint(lat, lng);
            patientMarker.setPosition(patientPos);
            mapView.getController().animateTo(patientPos);
            mapView.invalidate(); // redraw map
        });
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (mapView != null) mapView.onResume();
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (mapView != null) mapView.onPause();
    }

    @Override
    protected void onDestroy() {
        super.onDestroy();
        if (telemetryListener != null) {
            firebaseSync.unsubscribeTelemetry(telemetryListener);
        }
        if (commandListener != null) {
            firebaseSync.getCommandsRef().removeEventListener(commandListener);
        }
    }
}
