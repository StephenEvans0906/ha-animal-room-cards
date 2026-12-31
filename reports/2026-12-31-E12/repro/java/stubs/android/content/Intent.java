package android.content;
import java.util.*;
public class Intent {
  public static final String ACTION_MAIN = "android.intent.action.MAIN", CATEGORY_LAUNCHER = "android.intent.category.LAUNCHER", ACTION_BOOT_COMPLETED = "android.intent.action.BOOT_COMPLETED", ACTION_MY_PACKAGE_REPLACED = "android.intent.action.MY_PACKAGE_REPLACED", ACTION_TIME_CHANGED = "android.intent.action.TIME_SET", ACTION_TIMEZONE_CHANGED = "android.intent.action.TIMEZONE_CHANGED";
  public static final int FLAG_ACTIVITY_NEW_TASK = 1;
  public String action; public Class<?> cls; public final Map<String, Object> extras = new LinkedHashMap<>(); public android.net.Uri data;
  public Intent() {} public Intent(String a) { action = a; } public Intent(String a, android.net.Uri u) { action = a; data = u; }
  public Intent(Context c, Class<?> k) { cls = k; }
  public Intent setAction(String a) { action = a; return this; } public String getAction() { return action; }
  public Intent putExtra(String k, String v) { extras.put(k, v); return this; } public Intent putExtra(String k, boolean v) { extras.put(k, v); return this; }
  public String getStringExtra(String k) { Object v = extras.get(k); return v instanceof String ? (String) v : null; }
  public boolean getBooleanExtra(String k, boolean d) { Object v = extras.get(k); return v instanceof Boolean ? (Boolean) v : d; }
  public Intent setData(android.net.Uri u) { data = u; return this; } public Intent addFlags(int f) { return this; } public Intent addCategory(String c) { return this; }
}
