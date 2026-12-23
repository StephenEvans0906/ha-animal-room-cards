package io.github.stephenevans0906.fishroom;

import android.app.Activity;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProviderInfo;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.content.res.ColorStateList;
import android.os.Bundle;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;
import java.util.List;
import org.json.JSONObject;

/**
 * Picks the tank a Tank or Water widget shows: opened by the home screen when one is added (and again from the
 * widget's settings, or a tap on "Pick A Tank"). Lists the live tanks from widget.json in the widgets' own look.
 * Cancelling the first time leaves the widget off the home screen, as Android does for any widget set-up.
 */
public class WidgetConfigActivity extends Activity {
    int widgetId = AppWidgetManager.INVALID_APPWIDGET_ID;

    float dp(float v) { return TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, getResources().getDisplayMetrics()); }

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        setResult(RESULT_CANCELED); // backing out of the first set-up doesn't add the widget
        Intent it = getIntent();
        if (it != null) widgetId = it.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID);
        if (widgetId == AppWidgetManager.INVALID_APPWIDGET_ID) { finish(); return; }
        String kind = "Tank";
        try {
            AppWidgetProviderInfo info = AppWidgetManager.getInstance(this).getAppWidgetInfo(widgetId);
            if (info != null && info.provider != null && info.provider.getClassName().endsWith("SiphonWaterWidget")) kind = "Water";
        } catch (Exception e) { /* the title just says Tank */ }
        build(kind);
    }

    void build(String kind) {
        JSONObject j = SiphonWidget.read(this);
        List<JSONObject> tanks = WidgetKit.tanks(j);
        String current = WidgetKit.tankFor(this, widgetId);

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        int pad = (int) dp(20);
        root.setPadding(pad, pad, pad, (int) dp(14));
        GradientDrawable bg = new GradientDrawable();
        bg.setColor(0xFF0F1E26);
        bg.setCornerRadius(dp(26));
        root.setBackground(bg);

        // header: the Siphon badge, then the title
        LinearLayout head = new LinearLayout(this);
        head.setOrientation(LinearLayout.HORIZONTAL);
        head.setGravity(Gravity.CENTER_VERTICAL);
        head.addView(badge(R.drawable.widget_mark_bg, R.drawable.ic_w_mark_white, 40, 25));
        LinearLayout ht = new LinearLayout(this);
        ht.setOrientation(LinearLayout.VERTICAL);
        ht.setPadding((int) dp(12), 0, 0, 0);
        ht.addView(label("Choose A Tank", 20, Color.WHITE, true));
        ht.addView(label("For The " + kind + " Widget", 13, WidgetKit.MUTED, false));
        head.addView(ht);
        root.addView(head);

        LinearLayout list = new LinearLayout(this);
        list.setOrientation(LinearLayout.VERTICAL);
        list.setPadding(0, (int) dp(12), 0, (int) dp(6));
        if (tanks.isEmpty()) {
            TextView m = label(j == null ? "Open Siphon Once, Then Add This Widget Again: It Lists Your Tanks From Siphon." : "No Active Tanks Yet: Add One In Siphon, Then Pick It Here.", 14, WidgetKit.MUTED, false);
            m.setPadding(0, (int) dp(10), 0, (int) dp(10));
            list.addView(m);
        }
        for (int i = 0; i < tanks.size(); i++) {
            final JSONObject t = tanks.get(i);
            list.addView(tankRow(t, t.optString("id").equals(current)));
            if (i < tanks.size() - 1) {
                FrameLayout div = new FrameLayout(this);
                div.setBackgroundColor(0x1AFFFFFF);
                LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, Math.max(1, (int) dp(1)));
                lp.setMarginStart((int) dp(50));
                list.addView(div, lp);
            }
        }
        ScrollView sv = new ScrollView(this);
        sv.addView(list);
        LinearLayout.LayoutParams slp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT, 1f); // shrinks to fit when the list is long
        root.addView(sv, slp);

        // buttons: Open Siphon (no tanks yet), Cancel
        LinearLayout btns = new LinearLayout(this);
        btns.setOrientation(LinearLayout.HORIZONTAL);
        btns.setGravity(Gravity.END);
        if (tanks.isEmpty()) btns.addView(button("Open Siphon", v -> {
            startActivity(new Intent(this, MainActivity.class).setAction(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            finish();
        }));
        btns.addView(button("Cancel", v -> finish()));
        root.addView(btns);

        FrameLayout frame = new FrameLayout(this);
        frame.addView(root, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.CENTER));
        setContentView(frame);
        if (getWindow() != null) {
            getWindow().setBackgroundDrawable(new android.graphics.drawable.ColorDrawable(Color.TRANSPARENT));
            int w = (int) Math.min(getResources().getDisplayMetrics().widthPixels * 0.9f, dp(420));
            getWindow().setLayout(w, ViewGroup.LayoutParams.WRAP_CONTENT);
        }
    }

    View tankRow(JSONObject t, boolean picked) {
        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setGravity(Gravity.CENTER_VERTICAL);
        row.setMinimumHeight((int) dp(58));
        row.setPadding(0, (int) dp(6), 0, (int) dp(6));
        row.setBackground(new RippleDrawable(ColorStateList.valueOf(0x336FD3C5), null, new android.graphics.drawable.ColorDrawable(Color.WHITE)));
        row.addView(badge(R.drawable.widget_icon_bg, R.drawable.ic_w_mark, 38, 22));
        LinearLayout txt = new LinearLayout(this);
        txt.setOrientation(LinearLayout.VERTICAL);
        txt.setPadding((int) dp(12), 0, (int) dp(8), 0);
        String name = t.optString("name", "Tank");
        txt.addView(label(name, 16, Color.WHITE, true));
        String group = t.optString("group", ""), size = t.optString("size", "");
        String sub = group + (!group.isEmpty() && !size.isEmpty() ? " · " : "") + size;
        if (!sub.isEmpty()) txt.addView(label(sub, 12.5f, WidgetKit.MUTED, false));
        row.addView(txt, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        TextView check = new TextView(this);
        check.setGravity(Gravity.CENTER);
        check.setTextColor(Color.WHITE);
        check.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        check.setBackgroundResource(picked ? R.drawable.widget_check_done : R.drawable.widget_check);
        check.setText(picked ? "✓" : "");
        row.addView(check, new LinearLayout.LayoutParams((int) dp(26), (int) dp(26)));
        row.setContentDescription(name);
        row.setOnClickListener(v -> pick(t.optString("id"), name));
        return row;
    }

    void pick(String tankId, String name) {
        WidgetKit.setTankFor(this, widgetId, tankId);
        try { WidgetKit.updateEverything(this); } catch (Exception e) { /* it shows at the next redraw */ }
        Toast.makeText(this, "✅ Widget Shows " + name, Toast.LENGTH_SHORT).show();
        setResult(RESULT_OK, new Intent().putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, widgetId));
        finish();
    }

    FrameLayout badge(int bgRes, int iconRes, int size, int icon) {
        FrameLayout f = new FrameLayout(this);
        f.setBackgroundResource(bgRes);
        ImageView iv = new ImageView(this);
        iv.setImageResource(iconRes);
        f.addView(iv, new FrameLayout.LayoutParams((int) dp(icon), (int) dp(icon), Gravity.CENTER));
        f.setLayoutParams(new LinearLayout.LayoutParams((int) dp(size), (int) dp(size)));
        return f;
    }

    TextView label(String s, float sp, int color, boolean medium) {
        TextView t = new TextView(this);
        t.setText(s);
        t.setTextColor(color);
        t.setTextSize(TypedValue.COMPLEX_UNIT_SP, sp);
        if (medium) t.setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL));
        return t;
    }

    TextView button(String s, View.OnClickListener on) {
        TextView t = label(s, 14.5f, WidgetKit.TEAL, true);
        t.setGravity(Gravity.CENTER);
        t.setMinHeight((int) dp(44));
        t.setMinWidth((int) dp(64));
        t.setPadding((int) dp(14), 0, (int) dp(14), 0);
        t.setBackground(new RippleDrawable(ColorStateList.valueOf(0x336FD3C5), null, new android.graphics.drawable.ColorDrawable(Color.WHITE)));
        t.setOnClickListener(on);
        return t;
    }
}
