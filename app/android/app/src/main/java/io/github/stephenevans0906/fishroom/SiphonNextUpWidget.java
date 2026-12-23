package io.github.stephenevans0906.fishroom;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.os.Bundle;
import android.widget.RemoteViews;
import java.util.List;
import org.json.JSONObject;

/**
 * "Next Up" (1x1, or 2x1 and wider): the single most overdue thing due today, from the same rows as the Today widget.
 * Siphon Pro: tap twice to log it (the same queue Siphon logs when it next opens); it shows "Logged" for a few seconds,
 * then the next task. Nothing due: "All Caught Up" with a check. Siphon Free: read-only, with a Pro pill (1x1: a tap
 * opens the Siphon Pro sheet).
 */
public class SiphonNextUpWidget extends AppWidgetProvider {
    /** How long a task just ticked stays on the widget (so it can be undone) before the next one shows. */
    static final long HOLD_MS = 8000;

    @Override
    public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) {
        for (int id : ids) mgr.updateAppWidget(id, views(ctx, mgr, id));
        WidgetKit.scheduleMidnight(ctx);
    }

    @Override
    public void onAppWidgetOptionsChanged(Context ctx, AppWidgetManager mgr, int id, Bundle opts) {
        mgr.updateAppWidget(id, views(ctx, mgr, id)); // resized: 1x1 and 2x1 have their own layouts
    }

    @Override
    public void onDisabled(Context ctx) { WidgetKit.scheduleMidnight(ctx); }

    static void updateAll(Context ctx, AppWidgetManager mgr) {
        int[] ids = mgr.getAppWidgetIds(new ComponentName(ctx, SiphonNextUpWidget.class));
        if (ids == null) return;
        for (int id : ids) mgr.updateAppWidget(id, views(ctx, mgr, id));
    }

    static RemoteViews views(Context ctx, AppWidgetManager mgr, int id) {
        try { return draw(ctx, mgr, id); } catch (Exception e) {
            // never leave a blank tile: the plain "open Siphon" face
            RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_nextup_small);
            face(v, R.drawable.widget_mark_bg, R.drawable.ic_w_mark_white, 0, "Siphon", "Open Siphon", WidgetKit.MUTED);
            v.setOnClickPendingIntent(android.R.id.background, WidgetKit.openApp(ctx));
            return v;
        }
    }

    static void face(RemoteViews v, int badgeBg, int icon, int tint, String title, CharSequence state, int stateColor) {
        v.setInt(R.id.n_badge, "setBackgroundResource", badgeBg);
        v.setImageViewResource(R.id.n_icon, icon);
        if (tint != 0) v.setInt(R.id.n_icon, "setColorFilter", tint); else v.setInt(R.id.n_icon, "setColorFilter", 0);
        v.setTextViewText(R.id.n_title, title);
        v.setTextViewText(R.id.n_state, state);
        v.setTextColor(R.id.n_state, stateColor);
    }

    static RemoteViews draw(Context ctx, AppWidgetManager mgr, int id) {
        int w = WidgetKit.widthDp(mgr, id, 110), h = WidgetKit.heightDp(mgr, id, 60);
        boolean wide = w >= 100; // under ~100dp across: the 1x1 face
        RemoteViews v = new RemoteViews(ctx.getPackageName(), wide ? R.layout.widget_nextup_wide : R.layout.widget_nextup_small);
        JSONObject j = SiphonWidget.read(ctx);
        boolean pro = WidgetKit.pro(j);
        PendingIntent open = WidgetKit.openApp(ctx);
        if (wide) {
            WidgetKit.show(v, R.id.n_label, h >= 64); // a short 2x1 drops the "Next Up" line
            v.setTextViewText(R.id.n_label, "Next Up"); // (a redraw keeps old text: reset it)
            WidgetKit.show(v, R.id.n_check, false);
            WidgetKit.show(v, R.id.n_pro, false);
        }
        int st = WidgetKit.state(j);
        if (st != WidgetKit.READY) {
            face(v, R.drawable.widget_mark_bg, R.drawable.ic_w_mark_white, 0, st == WidgetKit.NO_FILE ? "Siphon" : "Out Of Date", wide ? WidgetKit.blocker(st) : "Open Siphon", WidgetKit.MUTED);
            v.setOnClickPendingIntent(android.R.id.background, open);
            return v;
        }
        String today = WidgetKit.day(0);
        if (!today.equals(j.optString("rowsFor", ""))) {
            // a new day since Siphon last wrote the rows: how much is due, from the 14-day list
            int n = 0;
            for (String s : SiphonWidget.lines(j.optJSONArray("days"), today)) n += SiphonWidget.namedCount(s);
            if (n == 0) caughtUp(v, wide);
            else face(v, R.drawable.widget_mark_bg, R.drawable.ic_w_mark_white, 0, n + " Due Today", wide ? "Open Siphon To See Them" : "Open Siphon", WidgetKit.AMBER);
            v.setOnClickPendingIntent(android.R.id.background, open);
            return v;
        }
        List<JSONObject> rows = SiphonWidget.rows(j);
        WidgetKit.Taps taps = new WidgetKit.Taps(ctx);
        long now = System.currentTimeMillis();
        // a task ticked a moment ago stays (so it can be undone), else the most overdue one not ticked yet
        JSONObject shown = null; boolean justDone = false; long newest = 0;
        if (pro) for (JSONObject r : rows) { long at = taps.tickedAt(r.optString("key")); if (at > newest && now - at < HOLD_MS) { newest = at; shown = r; justDone = true; } }
        int left = 0;
        for (JSONObject r : rows) if (!pro || !taps.done(r.optString("key"))) { if (shown == null) shown = r; left++; }
        if (shown == null) { caughtUp(v, wide); v.setOnClickPendingIntent(android.R.id.background, open); return v; }
        String key = shown.optString("key");
        boolean isOpen = !shown.optString("open").isEmpty();
        boolean armed = pro && !justDone && !isOpen && taps.armed(key);
        int late = shown.optInt("late", 0);
        String title = shown.optString("title", shown.optString("text")), sub = shown.optString("sub", "");
        int more = left - (justDone ? 0 : 1);
        v.setInt(R.id.n_badge, "setBackgroundResource", justDone ? R.drawable.widget_check_done : armed ? R.drawable.widget_check_arm : R.drawable.widget_icon_bg);
        v.setImageViewResource(R.id.n_icon, justDone ? R.drawable.ic_w_task : WidgetKit.icon(shown.optString("kind")));
        v.setInt(R.id.n_icon, "setColorFilter", justDone || armed ? WidgetKit.WHITE : 0);
        CharSequence state; int color = WidgetKit.MUTED;
        if (justDone) { state = wide ? "Logged · Tap To Undo" : "Logged"; color = WidgetKit.GREEN; }
        else if (armed) { state = wide ? "Tap Again To Log" : "Tap Again"; color = WidgetKit.AMBER; }
        else if (wide) state = WidgetKit.subLate(sub, late);
        else if (late > 0) { state = late + "d Overdue"; color = late >= 7 ? WidgetKit.RED : WidgetKit.AMBER; }
        else state = isOpen ? "Tap To Open" : "Due Today";
        if (wide) {
            v.setTextViewText(R.id.n_title, title);
            v.setTextViewText(R.id.n_label, more > 0 ? "Next Up · +" + more : "Next Up");
            if (pro) {
                WidgetKit.show(v, R.id.n_check, true);
                if (isOpen) { v.setInt(R.id.n_check, "setBackgroundResource", 0); v.setTextViewText(R.id.n_check, "›"); v.setTextColor(R.id.n_check, WidgetKit.TEAL); }
                else {
                    v.setInt(R.id.n_check, "setBackgroundResource", justDone ? R.drawable.widget_check_done : armed ? R.drawable.widget_check_arm : R.drawable.widget_check);
                    v.setTextViewText(R.id.n_check, justDone ? "✓" : "");
                    v.setTextColor(R.id.n_check, WidgetKit.WHITE);
                }
            } else {
                WidgetKit.show(v, R.id.n_pro, true); // Siphon Free: ticking off comes with Siphon Pro
                v.setOnClickPendingIntent(R.id.n_pro, WidgetKit.openPro(ctx));
            }
        } else v.setTextViewText(R.id.n_title, sub.isEmpty() ? title : sub); // 1x1: the icon says the task, the line says the tank
        v.setTextViewText(R.id.n_state, state);
        v.setTextColor(R.id.n_state, color);
        // Pro: a tap is the row's tap (twice to log, an open row opens its tank); Free: the app (1x1: the Siphon Pro sheet)
        v.setOnClickPendingIntent(android.R.id.background, pro ? WidgetKit.tapRow(ctx, id, key, justDone) : wide ? open : WidgetKit.openPro(ctx));
        return v;
    }

    static void caughtUp(RemoteViews v, boolean wide) {
        face(v, R.drawable.widget_big_done, R.drawable.ic_w_task, WidgetKit.GREEN, "All Caught Up", wide ? "Nothing Due Today" : "Nothing Due", WidgetKit.MUTED);
        if (wide) v.setTextViewText(R.id.n_label, "Next Up");
    }
}
