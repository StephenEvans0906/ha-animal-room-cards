package io.github.stephenevans0906.fishroom;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.os.Bundle;
import android.util.TypedValue;
import android.widget.RemoteViews;
import java.util.List;
import org.json.JSONObject;

/**
 * "Next Up" (1x1, or 2x1 and wider): the single most overdue thing due today, from the same rows as the Today widget.
 * 1x1: a short kind ("Test") by its icon, a big "11d" in the status colour and the tank's short name, each picked to
 * fit whole. 2x1: "Next Up · +2", the task, then the tank (which may shorten) and "· 6d Late" (which never does).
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
        try {
            // read once, then draw for each size the home screen may use
            final JSONObject j = SiphonWidget.read(ctx);
            final WidgetKit.Taps taps = new WidgetKit.Taps(ctx);
            return WidgetKit.responsive(mgr, id, 84, 96, (w, h) -> draw(ctx, id, j, taps, w, h));
        } catch (Exception e) {
            // never leave a blank tile: the plain "open Siphon" face
            RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_nextup_small);
            v.setImageViewResource(R.id.n_icon, R.drawable.ic_w_mark);
            v.setTextViewText(R.id.n_kind, "Siphon");
            v.setTextViewText(R.id.n_big, "↻");
            v.setTextViewText(R.id.n_tank, "Open App");
            v.setOnClickPendingIntent(android.R.id.background, WidgetKit.openApp(ctx));
            return v;
        }
    }

    /** What the widget shows, worked out once for either face. */
    static final class Face {
        int icon = R.drawable.ic_w_mark, tint = 0, badge = R.drawable.widget_icon_bg;
        String kind = "Siphon", big = "", tank = "", tankShort = "", label = "Next Up", title = "", titleShort = "", word = "", state = "", late = "";
        int bigColor = WidgetKit.WHITE, kindColor = WidgetKit.TEAL, lateColor = WidgetKit.AMBER;
        String check = null; // null: none; "" ring; "✓" done; "arm" armed; "›" opens its tank
        boolean pro = false, task = false;
        PendingIntent tap; // null: the app
    }

    static RemoteViews draw(Context ctx, int id, JSONObject j, WidgetKit.Taps taps, int w, int h) {
        Face f = face(ctx, id, j, taps);
        // the 2x1 face needs ~140dp for a task name beside the badge and the check; narrower stays on the 1x1 face
        return w >= 140 ? wide(ctx, f, w, h) : small(ctx, f, w, h);
    }

    static Face face(Context ctx, int id, JSONObject j, WidgetKit.Taps taps) {
        Face f = new Face();
        f.pro = WidgetKit.pro(j);
        int st = WidgetKit.state(j);
        if (st != WidgetKit.READY) {
            f.big = "↻"; f.bigColor = WidgetKit.TEAL;
            f.tank = st == WidgetKit.NO_FILE ? "Open Siphon" : "Open To Update"; f.tankShort = "Open App";
            f.title = st == WidgetKit.NO_FILE ? "Siphon" : "Out Of Date"; f.state = WidgetKit.blocker(st);
            f.badge = R.drawable.widget_mark_bg; f.icon = R.drawable.ic_w_mark_white;
            return f;
        }
        String today = WidgetKit.day(0);
        if (!today.equals(j.optString("rowsFor", ""))) {
            // a new day since Siphon last wrote the rows: how much is due, from the 14-day list
            int n = 0;
            for (String s : SiphonWidget.lines(j.optJSONArray("days"), today)) n += SiphonWidget.namedCount(s);
            if (n == 0) return caughtUp(f);
            f.big = String.valueOf(n); f.bigColor = WidgetKit.AMBER; f.kind = "Due";
            f.tank = "Open Siphon"; f.tankShort = "Open App";
            f.title = n + " Due Today"; f.state = "Open Siphon to see them";
            f.badge = R.drawable.widget_mark_bg; f.icon = R.drawable.ic_w_mark_white;
            return f;
        }
        List<JSONObject> rows = SiphonWidget.rows(j);
        long now = System.currentTimeMillis();
        // a task ticked a moment ago stays (so it can be undone), else the most overdue one not ticked yet
        JSONObject shown = null; boolean justDone = false; long newest = 0;
        if (f.pro) for (JSONObject r : rows) { long at = taps.tickedAt(r.optString("key")); if (at > newest && now - at < HOLD_MS) { newest = at; shown = r; justDone = true; } }
        int left = 0;
        for (JSONObject r : rows) if (!f.pro || !taps.done(r.optString("key"))) { if (shown == null) shown = r; left++; }
        if (shown == null) return caughtUp(f);
        f.task = true;
        String key = shown.optString("key"), kind = shown.optString("kind");
        boolean isOpen = !WidgetKit.str(shown, "open").isEmpty();
        boolean armed = f.pro && !justDone && !isOpen && taps.armed(key);
        int late = shown.optInt("late", 0), more = left - (justDone ? 0 : 1);
        String full = shown.optString("title", shown.optString("text"));
        f.title = full;
        f.titleShort = shown.has("name") ? WidgetKit.str(shown, "name") : full;
        f.word = WidgetKit.str(shown, "short");
        f.tank = shown.optString("sub", "");
        f.tankShort = shown.has("tankShort") ? WidgetKit.str(shown, "tankShort") : f.tank;
        f.kind = shown.has("kindLabel") ? WidgetKit.str(shown, "kindLabel") : "Task";
        f.icon = WidgetKit.icon(kind);
        f.label = more > 0 ? "Next Up · +" + more : "Next Up";
        f.state = f.tank;
        if (late > 0) { f.big = late + "d"; f.bigColor = late >= 7 ? WidgetKit.RED : WidgetKit.AMBER; f.late = "· " + late + "d Late"; f.lateColor = f.bigColor; }
        else { f.big = "Today"; f.bigColor = WidgetKit.WHITE; f.late = "· Due Today"; f.lateColor = WidgetKit.MUTED; }
        if (justDone) {
            f.badge = R.drawable.widget_check_done; f.icon = R.drawable.ic_w_task; f.tint = WidgetKit.WHITE;
            f.kind = "Logged"; f.kindColor = WidgetKit.GREEN; f.big = "✓"; f.bigColor = WidgetKit.GREEN;
            f.late = "· Tap To Undo"; f.lateColor = WidgetKit.GREEN;
        } else if (armed) {
            f.badge = R.drawable.widget_check_arm; f.tint = WidgetKit.WHITE;
            f.kind = "Tap Again"; f.kindColor = WidgetKit.AMBER;
            f.late = "· Tap Again To Log"; f.lateColor = WidgetKit.AMBER;
        }
        if (f.pro) f.check = isOpen ? "›" : justDone ? "✓" : armed ? "arm" : "";
        // Pro: a tap is the row's tap (twice to log, an open row opens its tank)
        if (f.pro) f.tap = WidgetKit.tapRow(ctx, id, key, justDone);
        return f;
    }

    static Face caughtUp(Face f) {
        f.badge = R.drawable.widget_big_done; f.icon = R.drawable.ic_w_task; f.tint = WidgetKit.GREEN;
        f.kind = "Caught Up"; f.kindColor = WidgetKit.GREEN; f.big = "✓"; f.bigColor = WidgetKit.GREEN;
        f.tank = "Nothing Due"; f.tankShort = "All Done";
        f.title = "All Caught Up"; f.state = "Nothing Due Today"; f.late = "";
        return f;
    }

    /** What TalkBack reads for the whole widget (its words are cut to fit; this says them in full): "Next Up, Water Change, Black Rose, 6d Late, Tap Twice To Log". */
    static String said(Face f) {
        String act = !f.task ? "" : "Logged".equals(f.kind) ? "" : "Tap Again".equals(f.kind) ? "" : !f.pro ? "Siphon Pro Logs It From Here" : "›".equals(f.check) ? "Tap To Open" : "Tap Twice To Log";
        return WidgetKit.said(f.task ? f.label : "", f.title, f.task ? f.tank : f.state, f.late, act);
    }

    /** 1x1: icon + short kind, the big number, the tank, each the longest form that fits whole. */
    static RemoteViews small(Context ctx, Face f, int w, int h) {
        RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_nextup_small);
        float s = WidgetKit.scale(w, h, 84, 96), room = w - 19;
        v.setImageViewResource(R.id.n_icon, f.icon);
        // the small icon takes the kind line's colour (teal; amber when armed; green when logged or caught up)
        v.setInt(R.id.n_icon, "setColorFilter", f.tint == 0 ? 0 : f.kindColor);
        float ks = 12f * s;
        String kindShort = "Tap Again".equals(f.kind) ? "Again?" : "Caught Up".equals(f.kind) ? "Done" : f.kind;
        v.setTextViewText(R.id.n_kind, WidgetKit.pick(ctx, ks, room - 21, true, f.kind, kindShort));
        v.setTextViewTextSize(R.id.n_kind, TypedValue.COMPLEX_UNIT_SP, ks);
        v.setTextColor(R.id.n_kind, f.kindColor);
        v.setTextViewText(R.id.n_big, f.big);
        v.setTextViewTextSize(R.id.n_big, TypedValue.COMPLEX_UNIT_SP, WidgetKit.sizeToFit(ctx, f.big, 30f * s, 14f, room, true));
        v.setTextColor(R.id.n_big, f.bigColor);
        float ts = 11.5f * Math.min(s, 1.15f);
        v.setTextViewText(R.id.n_tank, WidgetKit.pick(ctx, ts, room, false, f.tank, f.tankShort, f.task ? initials(f.tankShort) : f.tankShort));
        v.setTextViewTextSize(R.id.n_tank, TypedValue.COMPLEX_UNIT_SP, ts);
        // Free with a task showing: no room for a footer, so a tap opens the Siphon Pro sheet
        PendingIntent tap = f.tap != null ? f.tap : !f.pro && f.task ? WidgetKit.openPro(ctx) : WidgetKit.openToday(ctx);
        v.setOnClickPendingIntent(android.R.id.background, tap);
        v.setContentDescription(android.R.id.background, said(f));
        return v;
    }

    /** 2x1 and wider: badge, "Next Up · +2", the task, then tank (may shorten) and "· 6d Late" (never shortened). */
    static RemoteViews wide(Context ctx, Face f, int w, int h) {
        RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_nextup_wide);
        float s = WidgetKit.scale(w, h, 180, 84);
        boolean hasCheck = f.pro && f.check != null, hasPill = !f.pro && f.task;
        float room = w - 24 - 36 - 10 - (hasCheck ? 34 : 0);
        v.setInt(R.id.n_badge, "setBackgroundResource", f.badge);
        v.setImageViewResource(R.id.n_icon, f.icon);
        v.setInt(R.id.n_icon, "setColorFilter", f.tint);
        WidgetKit.show(v, R.id.n_label, h >= 64);
        v.setTextViewText(R.id.n_label, WidgetKit.pick(ctx, 11f, room - (hasPill ? 40 : 0), true, f.label, "Next Up"));
        // the task: the longest form that fits, then a smaller size; never cut
        String title = WidgetKit.pick(ctx, 14.5f * s, room, true, f.title, f.titleShort, f.word, f.kind);
        v.setTextViewText(R.id.n_title, title);
        v.setTextViewTextSize(R.id.n_title, TypedValue.COMPLEX_UNIT_SP, WidgetKit.sizeToFit(ctx, title, 14.5f * s, 11.5f, room, true));
        // the tank gives way to "· 6d Late": its short name when the whole one doesn't fit beside it
        float lateW = f.late.isEmpty() ? 0 : SiphonTankWidget.width(ctx, f.late, 12.5f) + 4;
        String stt = f.late.isEmpty() ? f.state : WidgetKit.pick(ctx, 12.5f, room - lateW, false, f.state, f.tankShort);
        String lt = f.late;
        // not even the short name fits beside it: the line is just "11d Late" (the tank is the widget's tap target anyway)
        if (!f.late.isEmpty() && !WidgetKit.fits(ctx, stt, 12.5f, room - lateW, false)) { stt = ""; lt = f.late.replaceFirst("^· ", ""); }
        WidgetKit.text(v, R.id.n_state, stt);
        WidgetKit.text(v, R.id.n_late, lt);
        v.setViewPadding(R.id.n_late, stt.isEmpty() ? 0 : Math.round(4 * ctx.getResources().getDisplayMetrics().density), 0, 0, 0);
        v.setTextColor(R.id.n_late, f.lateColor);
        WidgetKit.show(v, R.id.n_check, hasCheck);
        WidgetKit.show(v, R.id.n_pro, hasPill);
        if (hasCheck) {
            if ("›".equals(f.check)) { v.setInt(R.id.n_check, "setBackgroundResource", 0); v.setTextViewText(R.id.n_check, "›"); v.setTextColor(R.id.n_check, WidgetKit.TEAL); }
            else {
                v.setInt(R.id.n_check, "setBackgroundResource", "✓".equals(f.check) ? R.drawable.widget_check_done : "arm".equals(f.check) ? R.drawable.widget_check_arm : R.drawable.widget_check);
                v.setTextViewText(R.id.n_check, "✓".equals(f.check) ? "✓" : "");
                v.setTextColor(R.id.n_check, WidgetKit.WHITE);
            }
        }
        if (hasPill) v.setOnClickPendingIntent(R.id.n_pro, WidgetKit.openPro(ctx)); // Siphon Free: ticking off comes with Siphon Pro
        v.setOnClickPendingIntent(android.R.id.background, f.tap != null ? f.tap : WidgetKit.openToday(ctx));
        v.setContentDescription(android.R.id.background, said(f));
        return v;
    }

    /** "Blue Dreams" -> "BD" (the last resort for a very small 1x1). */
    static String initials(String s) {
        StringBuilder b = new StringBuilder();
        for (String p : (s == null ? "" : s).trim().split("\\s+")) if (!p.isEmpty()) b.appendCodePoint(Character.toUpperCase(p.codePointAt(0))); // whole characters (an emoji stays whole)
        return b.length() >= 2 ? b.toString() : s;
    }
}
