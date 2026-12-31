package io.github.stephenevans0906.fishroom;
import android.content.*;
import org.json.*;
/** E12 stub of the widget's helpers the reminders use (the queue and the "open" note in SiphonWidget prefs). */
public class SiphonWidget {
  static final String PREFS = "siphon_widget";
  static int updates = 0;
  static String day(int plus) { java.util.Calendar c = java.util.Calendar.getInstance(); c.setTimeInMillis(Clock.now()); c.add(java.util.Calendar.DAY_OF_YEAR, plus); java.text.SimpleDateFormat f = new java.text.SimpleDateFormat("yyyy-MM-dd", java.util.Locale.US); return f.format(c.getTime()); }
  static SharedPreferences prefs(Context ctx) { return ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE); }
  static JSONArray queue(Context ctx) { try { return new JSONArray(prefs(ctx).getString("queue", "[]")); } catch (Exception e) { return new JSONArray(); } }
  public static void updateAll(Context ctx) { updates++; }
}
