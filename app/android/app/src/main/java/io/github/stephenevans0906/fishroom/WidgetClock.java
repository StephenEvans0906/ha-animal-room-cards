package io.github.stephenevans0906.fishroom;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/**
 * Redraws every Siphon widget just after midnight (WidgetKit.scheduleMidnight books it) and when the phone's clock or
 * time zone is changed, so a widget never keeps yesterday's rows. Each redraw books the next midnight.
 */
public class WidgetClock extends BroadcastReceiver {
    static final String ACTION_MIDNIGHT = "app.siphon.tanks.WIDGET_MIDNIGHT";

    @Override
    public void onReceive(Context ctx, Intent intent) {
        String a = intent == null ? null : intent.getAction();
        if (ACTION_MIDNIGHT.equals(a) || Intent.ACTION_TIME_CHANGED.equals(a) || Intent.ACTION_TIMEZONE_CHANGED.equals(a) || Intent.ACTION_DATE_CHANGED.equals(a)) {
            try { WidgetKit.updateEverything(ctx); } catch (Exception e) { /* the 30-minute update redraws them anyway */ }
        }
    }
}
