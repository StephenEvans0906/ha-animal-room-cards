package android.app;
import java.util.*;
import android.service.notification.StatusBarNotification;
public class NotificationManager {
  public static final NotificationManager I = new NotificationManager();
  public static final int IMPORTANCE_DEFAULT = 3, IMPORTANCE_NONE = 0;
  public static java.util.function.LongSupplier CLOCK = System::currentTimeMillis;
  public final LinkedHashMap<String, StatusBarNotification> shade = new LinkedHashMap<>();
  public final List<String> posts = new ArrayList<>(); // every notify, for the log
  public boolean enabled = true;
  public void notify(String tag, int id, Notification n) { if (!enabled) return; String k = tag + "#" + id; boolean had = shade.containsKey(k); shade.remove(k); shade.put(k, new StatusBarNotification(tag, id, n, CLOCK.getAsLong())); posts.add((had ? "update " : "post ") + tag + " | " + n.title + " | " + n.text + ((n.flags & Notification.FLAG_GROUP_SUMMARY) != 0 ? " [summary " + n.summaryText + "]" : "") + (n.actions.isEmpty() ? "" : " [" + String.join("/", n.actions.stream().map(a -> String.valueOf(a.title)).toArray(String[]::new)) + "]") + " alert=" + n.alertBehavior); }
  public void cancel(String tag, int id) { if (shade.remove(tag + "#" + id) != null) posts.add("cancel " + tag); }
  public StatusBarNotification[] getActiveNotifications() { return shade.values().toArray(new StatusBarNotification[0]); }
  public void createNotificationChannel(NotificationChannel c) {}
  public NotificationChannel getNotificationChannel(String id) { return null; }
  public boolean areNotificationsEnabled() { return enabled; }
}
