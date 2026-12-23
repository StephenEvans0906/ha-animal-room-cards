package io.github.stephenevans0906.fishroom;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(SiphonWidgetPlugin.class); // home screen widget: the app asks it to redraw after a change
        registerPlugin(SiphonBackupPlugin.class); // automatic backup to a folder the person picks (Google Drive or any other)
        registerPlugin(SiphonPhotosPlugin.class); // Share Tank: Save To Photos
        registerPlugin(SiphonRemindersPlugin.class); // phone reminders with Log It and Snooze
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }
}
