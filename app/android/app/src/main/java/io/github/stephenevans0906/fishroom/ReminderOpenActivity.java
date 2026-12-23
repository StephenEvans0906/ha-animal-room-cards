package io.github.stephenevans0906.fishroom;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import org.json.JSONObject;

/**
 * An invisible screen for a reminder's Open button (a water test, a treatment course, quarantine done): it leaves the
 * same "open" note a widget row does (SiphonWidget prefs, read by the app's widgetTake through takeQueue), so Siphon
 * opens on that tank (the test form for a test), then closes. An activity, because Android doesn't let a notification
 * button's broadcast start the app.
 */
public class ReminderOpenActivity extends Activity {
    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        Intent it = getIntent();
        try {
            String tank = it == null ? null : it.getStringExtra("tank"), open = it == null ? null : it.getStringExtra("open"), key = it == null ? null : it.getStringExtra("key");
            if (tank != null && !tank.isEmpty() && open != null && !open.isEmpty())
                SiphonWidget.prefs(this).edit().putString("open", new JSONObject().put("tank", tank).put("open", open).toString()).commit();
            else if (it != null && it.getBooleanExtra("today", false)) // a reminder: Siphon opens on Today
                SiphonWidget.prefs(this).edit().putString("open", new JSONObject().put("today", true).toString()).commit();
            if (key != null) { SiphonReminders.cancelTask(this, key); SiphonReminders.tidy(this, key); }
        } catch (Exception e) { /* Siphon still opens */ }
        startActivity(new Intent(this, MainActivity.class).setAction(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        finish();
        overridePendingTransition(0, 0);
    }
}
