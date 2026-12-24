package io.github.stephenevans0906.fishroom;

import android.content.Context;
import android.content.Intent;
import android.content.pm.ShortcutInfo;
import android.content.pm.ShortcutManager;
import android.graphics.drawable.Icon;
import java.util.ArrayList;
import java.util.List;

/**
 * The long-press shortcuts on Siphon's icon (tests 880-889): Log Water Change, Log Feeding, Log Water Test and Today.
 * Dynamic, not a shortcuts.xml, so the same code works for the store build and the test build (app.siphon.tanks.test).
 * Each opens ShortcutOpenActivity, which leaves the widget's open note ({shortcut: kind}); the app's widgetTake hands it
 * to shortcutGo: that tank's form (the most overdue one, or the Log sheet asks). Opening a form is free, like a tap in
 * the app; nothing is logged until it's saved there.
 */
final class SiphonShortcuts {
    private SiphonShortcuts() { }

    static final String[] KINDS = { "wc", "feed", "test", "today" };

    static void publish(Context ctx) {
        try {
            ShortcutManager sm = ctx.getSystemService(ShortcutManager.class);
            if (sm == null) return;
            List<ShortcutInfo> list = new ArrayList<>();
            list.add(make(ctx, "wc", "Water Change", "Log Water Change", R.drawable.sc_wc, 0));
            list.add(make(ctx, "feed", "Feeding", "Log Feeding", R.drawable.sc_feed, 1));
            list.add(make(ctx, "test", "Water Test", "Log Water Test", R.drawable.sc_test, 2));
            list.add(make(ctx, "today", "Today", "What\u2019s Due Today", R.drawable.sc_today, 3));
            sm.setDynamicShortcuts(list);
        } catch (Exception e) { /* no shortcuts on this launcher: Siphon still works */ }
    }

    private static ShortcutInfo make(Context ctx, String kind, String shortLabel, String longLabel, int icon, int rank) {
        Intent i = new Intent(ctx, ShortcutOpenActivity.class).setAction(Intent.ACTION_VIEW).putExtra("shortcut", kind)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TASK);
        return new ShortcutInfo.Builder(ctx, "siphon_" + kind)
            .setShortLabel(shortLabel).setLongLabel(longLabel)
            .setIcon(Icon.createWithResource(ctx, icon)).setIntent(i).setRank(rank).build();
    }

    static boolean known(String kind) {
        if (kind == null) return false;
        for (String k : KINDS) if (k.equals(kind)) return true;
        return false;
    }
}
