package io.github.stephenevans0906.fishroom;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(SiphonWidgetPlugin.class); // home screen widget: the app asks it to redraw after a change
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }
}
