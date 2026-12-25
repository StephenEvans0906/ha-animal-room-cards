package io.github.stephenevans0906.fishroom;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.widget.RemoteViews;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * What every Siphon widget shares (Today, Next Up, Tank, Water): the look (colours, icons), widget.json's tanks,
 * the tap intents (tap twice to log through WidgetTapActivity, open a tank, open the Siphon Pro sheet), the size a
 * widget was given, and the redraw just after midnight so yesterday's rows never linger.
 */
final class WidgetKit {
    private WidgetKit() {}

    // the Today widget's palette: deep teal card, teal accent, muted grey-teal, green done, amber due, soft red late
    static final int WHITE = 0xFFFFFFFF, MUTED = 0xFF93AEB5, TEAL = 0xFF6FD3C5, GREEN = 0xFF5FD39B, AMBER = 0xFFF2B14C, RED = 0xFFFF8A7A, DIM = 0xFF7F9AA1;

    /** Every Siphon widget kind, for a redraw of them all. */
    static final Class<?>[] KINDS = { SiphonWidget.class, SiphonNextUpWidget.class, SiphonTankWidget.class, SiphonWaterWidget.class };

    /** One line icon per row kind (the same drawables on every widget; not emoji, which look different on every phone). */
    static int icon(String kind) {
        switch (kind == null ? "" : kind) {
            case "wc": return R.drawable.ic_w_wc;
            case "topoff": return R.drawable.ic_w_topoff;
            case "feed": return R.drawable.ic_w_feed;
            case "gear": return R.drawable.ic_w_gear;
            case "dose": return R.drawable.ic_w_dose;
            case "test": return R.drawable.ic_w_test;
            case "treat": return R.drawable.ic_w_treat;
            case "quar": return R.drawable.ic_w_quar;
            default: return R.drawable.ic_w_task;
        }
    }

    static int warnIcon(String kind) {
        switch (kind == null ? "" : kind) {
            case "falling": return R.drawable.ic_w_fall;
            case "swing": return R.drawable.ic_w_swing;
            case "rising": return R.drawable.ic_w_rise;
            default: return R.drawable.ic_w_alert;
        }
    }

    // ---- dates (yyyy-MM-dd, the phone's own day) ----
    static String day(int plus) { return SiphonWidget.day(plus); }

    static Date parse(String ymd) {
        if (ymd == null || ymd.length() < 10) return null;
        try { SimpleDateFormat f = new SimpleDateFormat("yyyy-MM-dd", Locale.US); f.setLenient(false); return f.parse(ymd.substring(0, 10)); } catch (Exception e) { return null; }
    }

    /** Whole days from a to b (b later: positive), or null when either isn't a date. */
    static Integer between(String a, String b) {
        Date x = parse(a), y = parse(b);
        if (x == null || y == null) return null;
        Calendar ca = Calendar.getInstance(), cb = Calendar.getInstance();
        ca.setTime(x); cb.setTime(y);
        // count calendar days (a daylight saving change doesn't lose one)
        long da = Date.UTC(ca.get(Calendar.YEAR) - 1900, ca.get(Calendar.MONTH), ca.get(Calendar.DAY_OF_MONTH), 12, 0, 0);
        long db = Date.UTC(cb.get(Calendar.YEAR) - 1900, cb.get(Calendar.MONTH), cb.get(Calendar.DAY_OF_MONTH), 12, 0, 0);
        return (int) Math.round((db - da) / 86400000.0);
    }

    /** "Dec 21" for a yyyy-MM-dd date. */
    static String shortDate(String ymd) {
        Date d = parse(ymd);
        return d == null ? "" : new SimpleDateFormat("MMM d", Locale.getDefault()).format(d);
    }

    /** "Today", "Yesterday", "3d Ago". */
    static String ago(int n) { return n <= 0 ? "Today" : n == 1 ? "Yesterday" : n + "d Ago"; }

    // ---- widget.json ----
    /** The state every widget checks first: no file yet, a file past its last day, or ready. */
    static final int NO_FILE = 0, OUT_OF_DATE = 1, READY = 2;

    static int state(JSONObject j) {
        if (j == null) return NO_FILE;
        String until = j.optString("until", "");
        if (!until.isEmpty() && until.compareTo(day(0)) < 0) return OUT_OF_DATE;
        return READY;
    }

    static boolean pro(JSONObject j) { return j != null && j.optBoolean("pro", false); }

    /** The live tanks the app wrote (v2 files; an older file has none). */
    static List<JSONObject> tanks(JSONObject j) {
        List<JSONObject> out = new ArrayList<>();
        JSONArray a = j == null ? null : j.optJSONArray("tanks");
        if (a != null) for (int i = 0; i < a.length(); i++) { JSONObject t = a.optJSONObject(i); if (t != null && !t.optString("id").isEmpty()) out.add(t); }
        return out;
    }

    static JSONObject tank(JSONObject j, String id) {
        if (id == null || id.isEmpty()) return null;
        for (JSONObject t : tanks(j)) if (id.equals(t.optString("id"))) return t;
        return null;
    }

    /** Today's rows for one tank (empty when the rows are from another day). */
    static List<JSONObject> rowsOf(JSONObject j, String tankId) {
        List<JSONObject> out = new ArrayList<>();
        for (JSONObject r : SiphonWidget.rows(j)) if (tankId.equals(r.optString("tank"))) out.add(r);
        return out;
    }

    // ---- which tank a Tank or Water widget shows (picked in WidgetConfigActivity) ----
    static String tankFor(Context ctx, int widgetId) { return SiphonWidget.prefs(ctx).getString("tank_" + widgetId, ""); }

    static void setTankFor(Context ctx, int widgetId, String tankId) { SiphonWidget.prefs(ctx).edit().putString("tank_" + widgetId, tankId).commit(); }

    static void forget(Context ctx, int[] ids) {
        android.content.SharedPreferences.Editor e = SiphonWidget.prefs(ctx).edit();
        for (int id : ids) e.remove("tank_" + id);
        e.apply();
    }

    /** After a backup is restored onto a new phone the widget ids change: each tank choice moves to its new id. */
    static void restore(Context ctx, int[] oldIds, int[] newIds) {
        if (oldIds == null || newIds == null) return;
        android.content.SharedPreferences p = SiphonWidget.prefs(ctx);
        java.util.Map<Integer, String> was = new java.util.HashMap<>();
        for (int o : oldIds) was.put(o, p.getString("tank_" + o, null));
        android.content.SharedPreferences.Editor e = p.edit();
        for (int o : oldIds) e.remove("tank_" + o);
        for (int i = 0; i < Math.min(oldIds.length, newIds.length); i++) { String t = was.get(oldIds[i]); if (t != null) e.putString("tank_" + newIds[i], t); }
        e.commit();
    }

    // ---- tap state (tap twice to log, shared with the Today widget) ----
    static final class Taps {
        final JSONArray queue; final String armed; final long armedAt;
        Taps(Context ctx) {
            queue = SiphonWidget.queue(ctx);
            armed = SiphonWidget.prefs(ctx).getString("armed", "");
            armedAt = SiphonWidget.prefs(ctx).getLong("armedAt", 0);
        }
        boolean done(String key) { return SiphonWidget.queued(queue, key); }
        boolean armed(String key) { return key.equals(armed) && System.currentTimeMillis() - armedAt <= SiphonWidget.ARM_MS; }
        /** When a row was ticked (0 if it isn't). */
        long tickedAt(String key) {
            for (int i = 0; i < queue.length(); i++) { JSONObject o = queue.optJSONObject(i); if (o != null && key.equals(o.optString("key"))) return o.optLong("at", 0); }
            return 0;
        }
    }

    // ---- intents ----
    static PendingIntent openApp(Context ctx) {
        Intent open = new Intent(ctx, MainActivity.class).setAction(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER);
        return PendingIntent.getActivity(ctx, 0, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    /** The Today and Next Up widgets: Siphon opens on its Today tab (a plain launch opens on Tanks). */
    static PendingIntent openToday(Context ctx) {
        Intent t = new Intent(ctx, WidgetTapActivity.class).putExtra("today", true).setData(Uri.parse("siphon-widget://today"));
        return PendingIntent.getActivity(ctx, 4, t, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    /** The Free footer: Siphon opens on the Siphon Pro sheet. */
    static PendingIntent openPro(Context ctx) {
        Intent up = new Intent(ctx, WidgetTapActivity.class).putExtra("pro", true);
        return PendingIntent.getActivity(ctx, 3, up, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    /** A row tap (tap twice to log; an open row opens its tank). Unique per widget and row so each keeps its own key. */
    static PendingIntent tapRow(Context ctx, int widgetId, String key) { return tapRow(ctx, widgetId, key, false); }

    /** held: the tap is on Next Up's "Logged" face, which may only undo within its hold (an old face just redraws). */
    static PendingIntent tapRow(Context ctx, int widgetId, String key, boolean held) {
        Intent t = new Intent(ctx, WidgetTapActivity.class).putExtra("key", key).putExtra("held", held)
            .setData(Uri.parse("siphon-widget://row/" + widgetId + "/" + (held ? "held/" : "") + Uri.encode(key)));
        return PendingIntent.getActivity(ctx, 100 + widgetId, t, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    /** Opens Siphon on one tank (form "tank": its popup; "test": its water test form). */
    static PendingIntent openTank(Context ctx, int widgetId, String tankId, String form) {
        Intent t = new Intent(ctx, WidgetTapActivity.class).putExtra("openTank", tankId).putExtra("form", form)
            .setData(Uri.parse("siphon-widget://tank/" + widgetId + "/" + form + "/" + Uri.encode(tankId)));
        return PendingIntent.getActivity(ctx, 200 + widgetId, t, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    /** Opens the tank picker again for a Tank or Water widget. */
    static PendingIntent pickTank(Context ctx, int widgetId) {
        Intent t = new Intent(ctx, WidgetConfigActivity.class).putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, widgetId)
            .setData(Uri.parse("siphon-widget://pick/" + widgetId));
        return PendingIntent.getActivity(ctx, 300 + widgetId, t, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    // ---- size: the space a widget was given, in dp (portrait: the narrowest width and the tallest height) ----
    static int widthDp(AppWidgetManager mgr, int id, int dflt) {
        try { Bundle o = mgr.getAppWidgetOptions(id); int w = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 0); return w > 0 ? w : dflt; } catch (Exception e) { return dflt; }
    }

    static int heightDp(AppWidgetManager mgr, int id, int dflt) {
        try { Bundle o = mgr.getAppWidgetOptions(id); int h = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 0); return h > 0 ? h : dflt; } catch (Exception e) { return dflt; }
    }

    // ---- text that fits (measured, as the widget will draw it, so nothing is ever cut mid-word) ----
    private static final android.graphics.Paint PAINT = new android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG);

    /** Whether s fits in widthDp at sp (the phone's own text size included), medium or regular weight. */
    static boolean fits(Context ctx, CharSequence s, float sp, float widthDp, boolean medium) {
        if (s == null) return true;
        android.util.DisplayMetrics dm = ctx.getResources().getDisplayMetrics();
        synchronized (PAINT) {
            PAINT.setTextSize(android.util.TypedValue.applyDimension(android.util.TypedValue.COMPLEX_UNIT_SP, sp, dm));
            PAINT.setTypeface(android.graphics.Typeface.create(medium ? "sans-serif-medium" : "sans-serif", android.graphics.Typeface.NORMAL));
            return PAINT.measureText(s.toString()) <= widthDp * dm.density - 1;
        }
    }

    /** The first (longest) of the forms that fits; else the last (the shortest). */
    static String pick(Context ctx, float sp, float widthDp, boolean medium, String... forms) {
        String last = "";
        for (String f : forms) { if (f == null || f.isEmpty()) continue; last = f; if (fits(ctx, f, sp, widthDp, medium)) return f; }
        return last;
    }

    /** The largest text size from big down to small (in steps of 1sp) at which s fits on one line. */
    static float sizeToFit(Context ctx, String s, float big, float small, float widthDp, boolean medium) {
        for (float sp = big; sp > small; sp -= 1f) if (fits(ctx, s, sp, widthDp, medium)) return sp;
        return small;
    }

    /** How much bigger than its design size a widget is (text and spacing follow it), within 0.92x..1.3x. */
    static float scale(int w, int h, int refW, int refH) {
        float s = Math.min(w / (float) refW, h / (float) refH);
        return Math.max(0.92f, Math.min(1.3f, s));
    }

    /** Draws one widget for a given size in dp. */
    interface Sized { RemoteViews build(int widthDp, int heightDp); }

    /**
     * Android 12+: one layout per size the home screen may show it at (portrait and landscape, each resize step),
     * so text and spacing fit each exactly; older Android: the size it was given.
     */
    static RemoteViews responsive(AppWidgetManager mgr, int id, int dw, int dh, Sized b) {
        if (android.os.Build.VERSION.SDK_INT >= 31) {
            try {
                java.util.ArrayList<android.util.SizeF> sizes = mgr.getAppWidgetOptions(id).getParcelableArrayList(AppWidgetManager.OPTION_APPWIDGET_SIZES);
                if (sizes != null && !sizes.isEmpty()) {
                    java.util.Map<android.util.SizeF, RemoteViews> m = new java.util.LinkedHashMap<>();
                    for (android.util.SizeF z : sizes) {
                        if (m.size() >= 4) break;
                        m.put(z, b.build(Math.round(z.getWidth()), Math.round(z.getHeight())));
                    }
                    return new RemoteViews(m);
                }
            } catch (Exception e) { /* the plain one below */ }
        }
        return b.build(widthDp(mgr, id, dw), heightDp(mgr, id, dh));
    }

    /**
     * The water change fact for a widget's subtitle, full words: "Water Change 3d Late", "Water Change Due Today",
     * "Water Change In 4d", "Water Change 5d Ago". [0] is the full line, [1] the same fact behind the drop icon
     * ("💧 3d Late") for a widget too narrow for the words (never "WC"). Color in color[0].
     */
    static String[] wcFacts(JSONObject t, String today, int[] color) {
        String last = str(t, "lastWc"), next = str(t, "nextWc");
        Integer since = between(last, today), left = between(today, next);
        color[0] = MUTED;
        if (t.optInt("wcDays", 30) != 0 && left != null) {
            if (left < 0) { color[0] = -left >= 7 ? RED : AMBER; return wcPair((-left) + "d Late"); }
            if (left == 0) { color[0] = AMBER; return wcPair("Due Today"); }
            return wcPair(left == 1 ? "Tomorrow" : "In " + left + "d");
        }
        if (since != null) return wcPair(since == 0 ? "Today" : ago(since));
        return t.optInt("wcDays", 30) == 0 ? wcPair("As Needed") : new String[] { "No Water Change Yet", "💧 None Yet" };
    }

    static String[] wcPair(String fact) { return new String[] { "Water Change " + fact, "💧 " + fact }; }

    /** The full water change fact (see wcFacts). */
    static String wcFact(JSONObject t, String today, int[] color) { return wcFacts(t, today, color)[0]; }

    /** What TalkBack reads for a widget row or tile: the non-empty parts, joined with ", " ("Water Change, Black Rose, 6 Days Late, Tap Twice To Log"). */
    static String said(String... parts) {
        StringBuilder b = new StringBuilder();
        for (String p : parts) { if (p == null) continue; String t = p.replaceFirst("^\\s*·\\s*", "").trim(); if (t.isEmpty()) continue; if (b.length() > 0) b.append(", "); b.append(t); }
        return b.toString();
    }

    /** A string field, "" when missing or JSON null (optString gives "null" for a null). */
    static String str(JSONObject o, String k) { return o == null || o.isNull(k) ? "" : o.optString(k, ""); }

    /** "Fri" within a week, else "Jan 4". */
    static String when(String ymd) {
        Date d = parse(ymd); Integer n = between(day(0), ymd);
        if (d == null || n == null) return "";
        if (n == 1) return "Tomorrow";
        return new SimpleDateFormat(n < 7 ? "EEE" : "MMM d", Locale.getDefault()).format(d);
    }

    // ---- the tank's own photo (written by the app to widget/photo_<id>.jpg; see app.js widgetPhotos) ----
    /**
     * The photo cropped to fill wDp x hDp (centre crop) with rounded corners, at most ~560 px on its long side so a
     * widget's bitmaps stay small; null when the tank has none or it can't be read.
     */
    static android.graphics.Bitmap photo(Context ctx, JSONObject t, float wDp, float hDp, float radiusDp) {
        String rel = str(t, "photo");
        if (rel.isEmpty() || !rel.startsWith("widget/photo_") || rel.contains("..") || wDp < 8 || hDp < 8) return null;
        try {
            java.io.File f = new java.io.File(ctx.getFilesDir(), rel);
            if (!f.exists()) return null;
            float dens = ctx.getResources().getDisplayMetrics().density, k = Math.min(1f, 560f / (Math.max(wDp, hDp) * dens));
            int outW = Math.max(8, Math.round(wDp * dens * k)), outH = Math.max(8, Math.round(hDp * dens * k));
            android.graphics.BitmapFactory.Options o = new android.graphics.BitmapFactory.Options();
            o.inJustDecodeBounds = true;
            android.graphics.BitmapFactory.decodeFile(f.getPath(), o);
            if (o.outWidth <= 0 || o.outHeight <= 0) return null;
            int sample = 1;
            while (o.outWidth / (sample * 2) >= outW && o.outHeight / (sample * 2) >= outH) sample *= 2;
            o = new android.graphics.BitmapFactory.Options();
            o.inSampleSize = sample;
            android.graphics.Bitmap src = android.graphics.BitmapFactory.decodeFile(f.getPath(), o);
            if (src == null) return null;
            // never cropped (the app's rule): the whole photo fitted inside the space, on a blurred, darkened copy of
            // itself stretched to fill it (the blur: scaled down to a few pixels, then up with filtering)
            float sw = src.getWidth(), sh = src.getHeight();
            float fit = Math.min(outW / sw, outH / sh), dw = sw * fit, dh = sh * fit;
            android.graphics.RectF whole = new android.graphics.RectF((outW - dw) / 2f, (outH - dh) / 2f, (outW + dw) / 2f, (outH + dh) / 2f);
            android.graphics.Bitmap out = android.graphics.Bitmap.createBitmap(outW, outH, android.graphics.Bitmap.Config.ARGB_8888);
            android.graphics.Canvas c = new android.graphics.Canvas(out);
            android.graphics.Paint p = new android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG | android.graphics.Paint.FILTER_BITMAP_FLAG);
            float r = radiusDp * dens * k;
            c.drawRoundRect(new android.graphics.RectF(0, 0, outW, outH), r, r, p);
            p.setXfermode(new android.graphics.PorterDuffXfermode(android.graphics.PorterDuff.Mode.SRC_IN));
            int tw = Math.max(2, Math.min(16, Math.round(sw))), th = Math.max(2, Math.round(tw * sh / sw));
            android.graphics.Bitmap tiny = android.graphics.Bitmap.createScaledBitmap(src, tw, th, true);
            c.drawBitmap(tiny, null, new android.graphics.Rect(0, 0, outW, outH), p); // the fill: the same photo, stretched and soft
            tiny.recycle();
            p.setXfermode(new android.graphics.PorterDuffXfermode(android.graphics.PorterDuff.Mode.SRC_ATOP));
            p.setColor(0x8C000000); c.drawRect(0, 0, outW, outH, p); // darkened
            p.setColor(0xFF000000);
            c.drawBitmap(src, null, whole, p); // the whole photo
            src.recycle();
            return out;
        } catch (Throwable e) { return null; } // (out of memory included: the widget draws without the photo)
    }

    // ---- redraws ----
    /** Redraws every Siphon widget of every kind. */
    static void updateEverything(Context ctx) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
        SiphonWidget.updateToday(ctx, mgr);
        SiphonNextUpWidget.updateAll(ctx, mgr);
        SiphonTankWidget.updateAll(ctx, mgr);
        SiphonWaterWidget.updateAll(ctx, mgr);
        scheduleMidnight(ctx);
    }

    static boolean any(Context ctx) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
        for (Class<?> k : KINDS) { int[] ids = mgr.getAppWidgetIds(new ComponentName(ctx, k)); if (ids != null && ids.length > 0) return true; }
        return false;
    }

    /**
     * A redraw a minute after midnight (then again every night: each redraw books the next one), so a widget never shows
     * yesterday's rows. Not exact (no exact-alarm permission): it lands within a few minutes, or when the phone next wakes.
     */
    static void scheduleMidnight(Context ctx) {
        try {
            AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
            if (am == null) return;
            Intent i = new Intent(ctx, WidgetClock.class).setAction(WidgetClock.ACTION_MIDNIGHT);
            PendingIntent pi = PendingIntent.getBroadcast(ctx, 7, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
            if (!any(ctx)) { am.cancel(pi); return; }
            Calendar c = Calendar.getInstance();
            c.add(Calendar.DAY_OF_YEAR, 1);
            c.set(Calendar.HOUR_OF_DAY, 0); c.set(Calendar.MINUTE, 1); c.set(Calendar.SECOND, 0); c.set(Calendar.MILLISECOND, 0);
            am.setWindow(AlarmManager.RTC, c.getTimeInMillis(), 5 * 60 * 1000L, pi);
        } catch (Exception e) { /* the 30-minute widget update redraws it anyway */ }
    }

    // ---- small view helpers ----
    static void show(RemoteViews v, int id, boolean on) { v.setViewVisibility(id, on ? View.VISIBLE : View.GONE); }

    static void text(RemoteViews v, int id, CharSequence s) { v.setTextViewText(id, s == null ? "" : s); show(v, id, s != null && s.length() > 0); }

    /** "Blue Dreams · 3d Late" with the overdue part in amber (red from a week). */
    static CharSequence subLate(String sub, int late) {
        android.text.SpannableStringBuilder b = new android.text.SpannableStringBuilder(sub == null ? "" : sub);
        if (late > 0) {
            if (b.length() > 0) b.append(" · ");
            int at = b.length();
            b.append(String.valueOf(late)).append("d Late");
            b.setSpan(new android.text.style.ForegroundColorSpan(late >= 7 ? RED : AMBER), at, b.length(), 0);
        }
        return b;
    }

    /** The message in place of content: no file yet, out of date, or a tank to pick. Returns true when it was shown. */
    static String blocker(int st) {
        return st == NO_FILE ? "Open Siphon to set up" : st == OUT_OF_DATE ? "Open Siphon to update" : null;
    }
}
