package android.content;
import java.util.*;
public class Context {
  public static final int MODE_PRIVATE = 0;
  public static final String NOTIFICATION_SERVICE = "notification", ALARM_SERVICE = "alarm";
  public static final Map<String, SharedPreferences> PREFS = new LinkedHashMap<>();
  public static final List<Intent> STARTED = new ArrayList<>();
  public SharedPreferences getSharedPreferences(String n, int m) { return PREFS.computeIfAbsent(n, k -> new SharedPreferences()); }
  public Object getSystemService(String n) { return "notification".equals(n) ? android.app.NotificationManager.I : "alarm".equals(n) ? android.app.AlarmManager.I : null; }
  public Context getApplicationContext() { return this; }
  public String getPackageName() { return "app.siphon.tanks"; }
  public void startActivity(Intent i) { STARTED.add(i); }
  public java.io.File getFilesDir() { return new java.io.File("/tmp"); }
}
