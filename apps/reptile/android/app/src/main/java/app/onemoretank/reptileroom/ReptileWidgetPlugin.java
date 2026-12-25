package app.onemoretank.reptileroom;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONObject;

/**
 * The app's side of the "Due Today" home screen widget (window.Capacitor.Plugins.ReptileWidget).
 * update({ data }) where data is a JSON string (an object is accepted too):
 * {"header":"2 Due Today","rows":[{"name":"Noodle","text":"Feed Due Today","state":"due"}],"empty":"All Caught Up","stamp":1766000000000}
 * state: late | due | soon | ok. It is saved, then every widget on the home screen redraws from it.
 */
@CapacitorPlugin(name = "ReptileWidget")
public class ReptileWidgetPlugin extends Plugin {
    @PluginMethod
    public void update(PluginCall call) {
        try {
            Object raw = call.getData().opt("data");
            String data;
            if (raw instanceof JSONObject) data = raw.toString();
            else if (raw instanceof String) data = (String) raw;
            else { call.reject("Couldn't update the widget: no data"); return; }
            new JSONObject(data); // must be a JSON object: a broken string never replaces the last good one
            ReptileWidget.prefs(getContext()).edit().putString(ReptileWidget.KEY, data).commit();
            int n = ReptileWidget.updateAll(getContext());
            call.resolve(new JSObject().put("ok", true).put("widgets", n));
        } catch (Exception e) {
            call.reject("Couldn't update the widget: " + e.getMessage());
        }
    }
}
