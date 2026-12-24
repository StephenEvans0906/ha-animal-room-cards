package io.github.stephenevans0906.fishroom;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import org.json.JSONObject;

/**
 * An invisible screen for a long-press shortcut (SiphonShortcuts): it leaves the widget's open note
 * ({shortcut: "wc" | "feed" | "test" | "today"}, read by the app's widgetTake through takeQueue), opens Siphon and
 * closes. Only the four known kinds are passed on; anything else just opens Siphon.
 */
public class ShortcutOpenActivity extends Activity {
    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        Intent it = getIntent();
        try {
            String kind = it == null ? null : it.getStringExtra("shortcut");
            if (SiphonShortcuts.known(kind))
                SiphonWidget.prefs(this).edit().putString("open", new JSONObject().put("shortcut", kind).toString()).commit();
            if (it != null) reportUsed(kind);
        } catch (Exception e) { /* Siphon still opens */ }
        startActivity(new Intent(this, MainActivity.class).setAction(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        finish();
        overridePendingTransition(0, 0);
    }

    /** Tells the launcher which shortcut is used, so it can rank it (and suggest it). */
    private void reportUsed(String kind) {
        try {
            android.content.pm.ShortcutManager sm = getSystemService(android.content.pm.ShortcutManager.class);
            if (sm != null && SiphonShortcuts.known(kind)) sm.reportShortcutUsed("siphon_" + kind);
        } catch (Exception ignored) { }
    }
}
