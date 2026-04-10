package com.ada.hapticbelt;

import android.os.Bundle;
import androidx.appcompat.app.AppCompatActivity;

/**
 * DashboardActivity — Extended dashboard (can be used for detailed sensor view).
 * Currently redirects to MainActivity which serves as primary dashboard.
 */
public class DashboardActivity extends AppCompatActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        // DashboardActivity is an alias — main dashboard is in MainActivity
        // This activity can be extended for a detailed sensor-by-sensor view
        setContentView(R.layout.activity_main);
        
        // Initialize same as MainActivity for now
        // In a full implementation, this would show more detailed sensor cards
        // with individual REAL/MANUAL/RANDOM mode indicators for each sensor
    }
}
