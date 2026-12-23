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
            String q = p.getString("queue", "[]"), open = p.getString("open", "");
            p.edit().remove("queue").remove("open").remove("armed").remove("armedAt").apply();
            call.resolve(new JSObject().put("queue", q).put("open", open));
        } catch (Exception e) {
            call.reject("Couldn't read the widget's taps: " + e.getMessage());
        }
    }
}
