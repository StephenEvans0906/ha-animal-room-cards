package __PKG__;

import android.content.Context;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONObject;

/** The app's side of the Due Today widget (window.Capacitor.Plugins.IsoWidget). */
@CapacitorPlugin(name = "IsoWidget")
public class IsoWidgetPlugin extends Plugin {
    /** IsoWidget.update({ json }): saves what the widget shows and redraws every Due Today widget. */
    @PluginMethod
    public void update(PluginCall call) {
        String json = call.getString("json");
        if (json == null || json.isEmpty()) {
            call.reject("Couldn't update the widget: no json given");
            return;
        }
        try {
            new JSONObject(json); // (only a readable object is kept, so the widget never draws from a broken one)
            Context ctx = getContext();
            IsoWidget.prefs(ctx).edit().putString(IsoWidget.KEY, json).commit();
            IsoWidget.updateAll(ctx);
            JSObject ret = new JSObject();
            ret.put("ok", true);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Couldn't update the widget: " + e.getMessage());
        }
    }
}
