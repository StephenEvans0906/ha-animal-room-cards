package io.github.stephenevans0906.fishroom;

import android.content.SharedPreferences;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** The app's side of the home screen widget (window.Capacitor.Plugins.SiphonWidget). */
@CapacitorPlugin(name = "SiphonWidget")
public class SiphonWidgetPlugin extends Plugin {
    /** Redraw the widget after the app wrote widget/widget.json. */
    @PluginMethod
    public void refresh(PluginCall call) {
        try {
            SiphonWidget.updateAll(getContext());
            call.resolve(new JSObject().put("ok", true));
        } catch (Exception e) {
            call.reject("Couldn't update the widget: " + e.getMessage());
        }
    }

    /** Hand over (and clear) the rows ticked on the widget and a row that asked to open a tank. */
    @PluginMethod
    public void takeQueue(PluginCall call) {
        try {
            SharedPreferences p = SiphonWidget.prefs(getContext());
            String q, open;
            synchronized (SiphonWidget.class) { // a reminder's Log It (ReminderReceiver) writes the queue from another thread
                q = p.getString("queue", "[]"); open = p.getString("open", "");
                p.edit().remove("queue").remove("open").remove("armed").remove("armedAt").commit();
            }
            call.resolve(new JSObject().put("queue", q).put("open", open));
        } catch (Exception e) {
            call.reject("Couldn't read the widget's taps: " + e.getMessage());
        }
    }

    /** Put rows back on the widget's list (the app couldn't save them): they stay ticked and are logged next time. */
    @PluginMethod
    public void putBack(PluginCall call) {
        try {
            org.json.JSONArray back = new org.json.JSONArray(call.getString("queue", "[]"));
            SharedPreferences p = SiphonWidget.prefs(getContext());
            synchronized (SiphonWidget.class) {
                org.json.JSONArray q = SiphonWidget.queue(getContext());
                for (int i = 0; i < back.length(); i++) {
                    org.json.JSONObject it = back.optJSONObject(i);
                    String key = it == null ? "" : it.optString("key");
                    if (!key.isEmpty() && !SiphonWidget.queued(q, key)) q.put(it);
                }
                p.edit().putString("queue", q.toString()).commit();
            }
            SiphonWidget.updateAll(getContext());
            call.resolve(new JSObject().put("ok", true));
        } catch (Exception e) {
            call.reject("Couldn't keep the widget's taps: " + e.getMessage());
        }
    }
}
