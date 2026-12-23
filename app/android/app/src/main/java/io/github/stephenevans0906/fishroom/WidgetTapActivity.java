package io.github.stephenevans0906.fishroom;

import android.app.Activity;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Bundle;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * An invisible screen for a widget row tap (an activity, so a water test row may open Siphon: Android doesn't let a
 * widget's background code start the app). First tap arms the row for 5 seconds, the second queues it, a tap on a
 * queued row takes it back out. Siphon logs the queue when it next opens.
 */
public class WidgetTapActivity extends Activity {
    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        try { handle(getIntent()); } catch (Exception e) { /* a tap that can't be read does nothing */ }
        SiphonWidget.updateAll(this);
        finish();
        overridePendingTransition(0, 0);
    }

    void handle(Intent it) throws Exception {
        if (it != null && it.getBooleanExtra("pro", false)) { // the Free footer: open Siphon on the Siphon Pro sheet
            SiphonWidget.prefs(this).edit().putString("open", new JSONObject().put("pro", true).toString()).apply();
            startActivity(new Intent(this, MainActivity.class).setAction(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            return;
        }
        if (it != null && it.getBooleanExtra("today", false)) { // the Today / Next Up widget: open Siphon on Today
            SiphonWidget.prefs(this).edit().putString("open", new JSONObject().put("today", true).toString()).apply();
            startActivity(new Intent(this, MainActivity.class).setAction(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            return;
        }
        String tank = it == null ? null : it.getStringExtra("openTank");
        if (tank != null && !tank.isEmpty()) { // a Tank or Water widget's header: open Siphon on that tank
            String form = "test".equals(it.getStringExtra("form")) ? "test" : "tank";
            SiphonWidget.prefs(this).edit().putString("open", new JSONObject().put("tank", tank).put("open", form).toString()).apply();
            startActivity(new Intent(this, MainActivity.class).setAction(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            return;
        }
        String key = it == null ? null : it.getStringExtra("key");
        if (key == null || key.isEmpty()) return;
        SharedPreferences p = SiphonWidget.prefs(this);
        JSONObject file = SiphonWidget.read(this);
        if (file == null || !file.optBoolean("pro", false)) { // Siphon Free: a row just opens Siphon
            startActivity(new Intent(this, MainActivity.class).setAction(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            return;
        }
        JSONArray q = SiphonWidget.queue(this);
        if (it.getBooleanExtra("held", false)) {
            // Next Up's "Logged" face: undo only while it is meant to show; an older face (a missed redraw) just redraws
            long at = 0;
            for (int i = 0; i < q.length(); i++) { JSONObject o = q.optJSONObject(i); if (o != null && key.equals(o.optString("key"))) at = o.optLong("at", 0); }
            if (at == 0 || System.currentTimeMillis() - at > SiphonNextUpWidget.HOLD_MS + 2000) return;
        }
        // a ticked row: undo it (it was never logged)
        JSONArray kept = new JSONArray();
        boolean undone = false;
        for (int i = 0; i < q.length(); i++) { JSONObject o = q.optJSONObject(i); if (o != null && key.equals(o.optString("key"))) undone = true; else if (o != null) kept.put(o); }
        if (undone) { p.edit().putString("queue", kept.toString()).remove("armed").apply(); return; }
        JSONObject row = null;
        for (JSONObject r : SiphonWidget.rows(file)) if (key.equals(r.optString("key"))) { row = r; break; }
        if (row == null) return; // the list changed under the tap: the redraw shows the new one
        if (!row.optString("open").isEmpty()) {
            p.edit().putString("open", new JSONObject().put("tank", row.optString("tank")).put("open", row.optString("open")).toString()).apply();
            startActivity(new Intent(this, MainActivity.class).setAction(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            return;
        }
        long now = System.currentTimeMillis();
        if (key.equals(p.getString("armed", "")) && now - p.getLong("armedAt", 0) <= SiphonWidget.ARM_MS) {
            String date = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date(now));
            q.put(new JSONObject().put("key", key).put("row", row).put("at", now).put("date", date));
            p.edit().putString("queue", q.toString()).remove("armed").remove("armedAt").apply();
            SiphonWidget.redrawSoon(this, SiphonNextUpWidget.HOLD_MS + 500, 4); // Next Up shows "Logged" for a moment, then the next task
        } else {
            p.edit().putString("armed", key).putLong("armedAt", now).apply();
            SiphonWidget.redrawSoon(this, SiphonWidget.ARM_MS + 500);
        }
    }
}
