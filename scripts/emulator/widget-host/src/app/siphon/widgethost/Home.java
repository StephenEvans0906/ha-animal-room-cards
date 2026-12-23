package app.siphon.widgethost;

import android.app.Activity;
import android.appwidget.AppWidgetHost;
import android.appwidget.AppWidgetHostView;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProviderInfo;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.LayerDrawable;
import android.os.Build;
import android.os.Bundle;
import android.util.Log;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Locale;

/**
 * A plain home screen for the emulator check: wallpaper, clock, date, the Siphon widget, a dock of app icons.
 * Laid out in a 412 x 817 dp box at the top (the screen area of the store screenshots' phone frame), system bars hidden.
 *
 * Extras (adb shell am start -n app.siphon.widgethost/.Home --es provider pkg/cls --ez rebind true ...):
 *   provider  the widget's component; default: Siphon's SiphonWidget (the Today widget), else Siphon's first widget
 *   rebind    true: drop the bound widget and bind a new one (a fresh widget, as when a person adds it)
 *   clock     text for the big clock (default: the device time, HH:mm)
 *   height    widget height in dp (default 330: four rows, the header and the footer)
 * Every step is logged under the tag SiphonWidgetHost (BIND_OK / BIND_REFUSED / NO_PROVIDER / VIEW_OK).
 */
public class Home extends Activity {
    static final String TAG = "SiphonWidgetHost";
    static final int HOST_ID = 4242;
    AppWidgetHost host;
    int widgetId = -1;

    int dp(float v) { return Math.round(TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, getResources().getDisplayMetrics())); }

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        host = new AppWidgetHost(this, HOST_ID);
        build(getIntent());
    }

    @Override
    protected void onNewIntent(Intent it) {
        super.onNewIntent(it);
        setIntent(it);
        if (it != null && (it.getBooleanExtra("rebind", false) || it.hasExtra("provider") || it.hasExtra("clock") || it.hasExtra("height"))) build(it);
    }

    @Override protected void onStart() { super.onStart(); try { host.startListening(); } catch (Exception e) { Log.w(TAG, "startListening: " + e); } }
    @Override protected void onStop() { super.onStop(); try { host.stopListening(); } catch (Exception e) { Log.w(TAG, "stopListening: " + e); } }
    @Override public void onBackPressed() { /* a home screen stays */ }

    @Override
    public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (focus) hideBars();
    }

    void hideBars() {
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = getWindow().getInsetsController();
            if (c != null) {
                c.hide(WindowInsets.Type.systemBars());
                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            }
        }
    }

    ComponentName provider(Intent it) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(this);
        String want = it == null ? null : it.getStringExtra("provider");
        if (want != null && !want.isEmpty()) return ComponentName.unflattenFromString(want);
        for (AppWidgetProviderInfo p : mgr.getInstalledProviders()) {
            Log.i(TAG, "PROVIDER " + p.provider.flattenToShortString() + " label=" + p.loadLabel(getPackageManager()));
        }
        // the Today widget (SiphonWidget, "Siphon: Due Today") first, should Siphon have more than one widget
        ComponentName any = null;
        for (AppWidgetProviderInfo p : mgr.getInstalledProviders()) {
            if (!p.provider.getPackageName().startsWith("app.siphon.tanks")) continue;
            if (p.provider.getClassName().endsWith(".SiphonWidget")) return p.provider;
            if (any == null) any = p.provider;
        }
        return any;
    }

    /** The bound widget's id: kept between starts, or a new one when asked (rebind) or when the old one is gone. */
    int bind(ComponentName cn, boolean rebind, int wDp, int hDp) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(this);
        SharedPreferences p = getSharedPreferences("host", Context.MODE_PRIVATE);
        int id = p.getInt("id", -1);
        AppWidgetProviderInfo info = id < 0 ? null : mgr.getAppWidgetInfo(id);
        if (!rebind && info != null && info.provider.equals(cn)) return id;
        if (id >= 0) { try { host.deleteAppWidgetId(id); } catch (Exception e) { /* already gone */ } }
        id = host.allocateAppWidgetId();
        Bundle opts = sizeOpts(wDp, hDp);
        boolean ok = mgr.bindAppWidgetIdIfAllowed(id, cn, opts);
        if (!ok) {
            Log.e(TAG, "BIND_REFUSED " + cn.flattenToShortString() + " (run: adb shell appwidget grantbind --package " + getPackageName() + ")");
            host.deleteAppWidgetId(id);
            p.edit().remove("id").apply();
            return -1;
        }
        Log.i(TAG, "BIND_OK id=" + id + " " + cn.flattenToShortString());
        p.edit().putInt("id", id).apply();
        return id;
    }

    static Bundle sizeOpts(int wDp, int hDp) {
        Bundle o = new Bundle();
        o.putInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, wDp);
        o.putInt(AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH, wDp);
        o.putInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, hDp);
        o.putInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, hDp);
        return o;
    }

    /** The wallpaper: the store screenshots' teal glow (scripts/store-shots.js shotWidget), as layered gradients. */
    Drawable wallpaper() {
        GradientDrawable base = new GradientDrawable(GradientDrawable.Orientation.TL_BR, new int[] { 0xFF163A47, 0xFF0F2733, 0xFF0A1A22 });
        GradientDrawable glow1 = new GradientDrawable();
        glow1.setGradientType(GradientDrawable.RADIAL_GRADIENT);
        glow1.setColors(new int[] { 0xCC2F6F7A, 0x002F6F7A });
        glow1.setGradientCenter(0.2f, 0.1f);
        glow1.setGradientRadius(dp(330));
        GradientDrawable glow2 = new GradientDrawable();
        glow2.setGradientType(GradientDrawable.RADIAL_GRADIENT);
        glow2.setColors(new int[] { 0xAA1F4E63, 0x001F4E63 });
        glow2.setGradientCenter(0.9f, 0.8f);
        glow2.setGradientRadius(dp(300));
        return new LayerDrawable(new Drawable[] { base, glow1, glow2 });
    }

    TextView text(String s, float sp, int color, Typeface tf) {
        TextView t = new TextView(this);
        t.setText(s);
        t.setTextSize(TypedValue.COMPLEX_UNIT_SP, sp);
        t.setTextColor(color);
        t.setTypeface(tf);
        t.setGravity(Gravity.CENTER_HORIZONTAL);
        t.setIncludeFontPadding(false);
        return t;
    }

    /** Up to 4 app icons for the dock: Siphon first, then other apps on the phone. */
    List<Drawable> dockIcons() {
        PackageManager pm = getPackageManager();
        List<Drawable> out = new ArrayList<>();
        Intent q = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER);
        List<ResolveInfo> all = pm.queryIntentActivities(q, 0);
        String[] prefer = { "app.siphon.tanks", "com.android.chrome", "com.google.android.apps.messaging", "com.android.camera2", "com.google.android.dialer", "com.android.settings", "com.google.android.gm" };
        for (String pkg : prefer) {
            for (ResolveInfo r : all) {
                if (out.size() >= 4) return out;
                if (r.activityInfo.packageName.startsWith(pkg) && !r.activityInfo.packageName.equals(getPackageName())) { out.add(r.loadIcon(pm)); break; }
            }
        }
        for (ResolveInfo r : all) {
            if (out.size() >= 4) break;
            if (!r.activityInfo.packageName.equals(getPackageName())) out.add(r.loadIcon(pm));
        }
        return out;
    }

    void build(Intent it) {
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS);
        if (Build.VERSION.SDK_INT >= 28) getWindow().getAttributes().layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
        int wDp = 412 - 28, hDp = it == null ? 330 : it.getIntExtra("height", 330);
        boolean rebind = it != null && it.getBooleanExtra("rebind", false);

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(0xFF0A1A22);
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setBackground(wallpaper());
        root.addView(box, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(817)));

        String clock = it == null ? null : it.getStringExtra("clock");
        if (clock == null || clock.isEmpty()) clock = new SimpleDateFormat("H:mm", Locale.US).format(new Date());
        boolean compact = hDp > 400; // a tall widget: a smaller clock, so the widget fills the screen
        TextView big = text(clock, compact ? 58 : 74, Color.WHITE, Typeface.create("sans-serif-light", Typeface.NORMAL));
        big.setLetterSpacing(-0.02f);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.topMargin = dp(compact ? 30 : 46);
        box.addView(big, lp);
        TextView date = text(new SimpleDateFormat("EEEE, MMMM d", Locale.US).format(new Date()), 16, 0xFFD5E6EA, Typeface.create("sans-serif", Typeface.NORMAL));
        lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.topMargin = dp(8);
        box.addView(date, lp);

        ComponentName cn = provider(it);
        View widget;
        if (cn == null) {
            Log.e(TAG, "NO_PROVIDER: no Siphon widget is installed");
            widget = text("No Siphon Widget Installed", 16, 0xFFFF8A7A, Typeface.DEFAULT_BOLD);
        } else {
            widgetId = bind(cn, rebind, wDp, hDp);
            if (widgetId < 0) widget = text("Widget Bind Refused", 16, 0xFFFF8A7A, Typeface.DEFAULT_BOLD);
            else {
                AppWidgetProviderInfo info = AppWidgetManager.getInstance(this).getAppWidgetInfo(widgetId);
                AppWidgetHostView hv = host.createView(getApplicationContext(), widgetId, info);
                hv.setAppWidget(widgetId, info);
                hv.updateAppWidgetSize(sizeOpts(wDp, hDp), new ArrayList<>());
                hv.setPadding(0, 0, 0, 0);
                widget = hv;
                Log.i(TAG, "VIEW_OK id=" + widgetId + " size=" + wDp + "x" + hDp + "dp");
            }
        }
        lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(hDp));
        lp.topMargin = dp(compact ? 22 : 34);
        lp.leftMargin = dp(14);
        lp.rightMargin = dp(14);
        box.addView(widget, lp);

        View fill = new View(this);
        box.addView(fill, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));
        LinearLayout dock = new LinearLayout(this);
        dock.setGravity(Gravity.CENTER);
        for (Drawable d : dockIcons()) {
            ImageView iv = new ImageView(this);
            iv.setImageDrawable(d);
            LinearLayout.LayoutParams ip = new LinearLayout.LayoutParams(dp(56), dp(56));
            ip.leftMargin = dp(13);
            ip.rightMargin = dp(13);
            dock.addView(iv, ip);
        }
        lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.bottomMargin = dp(26);
        box.addView(dock, lp);

        setContentView(root);
        hideBars();
    }
}
