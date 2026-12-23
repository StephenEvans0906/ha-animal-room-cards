package io.github.stephenevans0906.fishroom;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Lets the app redraw the home screen widget after it writes widget/widget.json (window.Capacitor.Plugins.SiphonWidget). */
@CapacitorPlugin(name = "SiphonWidget")
public class SiphonWidgetPlugin extends Plugin {
    @PluginMethod
    public void refresh(PluginCall call) {
        try {
            SiphonWidget.updateAll(getContext());
            call.resolve(new JSObject().put("ok", true));
        } catch (Exception e) {
            call.reject("Couldn't update the widget: " + e.getMessage());
        }
    }
}
