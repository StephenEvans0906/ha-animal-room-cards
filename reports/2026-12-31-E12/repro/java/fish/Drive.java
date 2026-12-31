package io.github.stephenevans0906.fishroom;
import android.app.*;
import android.content.*;
import android.os.Handler;
import android.service.notification.StatusBarNotification;
import java.io.*;
import java.util.*;
import org.json.*;
/** E12 driver: runs the real SiphonReminders / ReminderReceiver / ReminderOpenActivity / ReminderBootReceiver code against
 *  stubbed Android, one command a line on stdin, each answer ending "@@END". Clock and time zone are the harness's. */
public class Drive {
  static final Context ctx = new Context();
  static final List<Object[]> delayed = new ArrayList<>(); // {runAt, Runnable}
  static void out(String s) { System.out.println(s); }
  static StatusBarNotification find(String m) { StatusBarNotification hit = null; for (StatusBarNotification s : NotificationManager.I.getActiveNotifications()) if ((s.getTag() + "|" + s.getNotification().title).contains(m)) hit = s; return hit; }
  static void send(PendingIntent pi) throws Exception {
    if (pi == null) { out("(no intent)"); return; }
    Intent i = pi.intent;
    if (pi.kind.equals("broadcast")) {
      if (i.cls == ReminderReceiver.class) new ReminderReceiver().onReceive(ctx, i);
      else out("broadcast to " + i.cls);
    } else {
      if (i.cls == ReminderOpenActivity.class) { ReminderOpenActivity a = new ReminderOpenActivity(); a.setIntent(i); a.callCreate(); out("opened Siphon; open note: " + SiphonWidget.prefs(ctx).getString("open", "")); }
      else out("activity " + i.cls);
    }
  }
  static void pumpDelayed() {
    synchronized (Handler.DELAYED) { for (Object[] d : Handler.DELAYED) delayed.add(new Object[] { Clock.now() + (Long) d[1], d[0] }); Handler.DELAYED.clear(); }
    boolean ran = true;
    while (ran) { ran = false; for (Iterator<Object[]> it = delayed.iterator(); it.hasNext();) { Object[] d = it.next(); if ((Long) d[0] <= Clock.now()) { it.remove(); ((Runnable) d[1]).run(); ran = true; break; } } }
    // notifications with a timeout go when it's up
    for (StatusBarNotification s : NotificationManager.I.getActiveNotifications()) { Notification n = s.getNotification(); if (n.timeout > 0 && s.postTime + n.timeout <= Clock.now()) NotificationManager.I.cancel(s.getTag(), s.getId()); }
  }
  public static void main(String[] a) throws Exception {
    NotificationManager.CLOCK = Clock::now;
    BufferedReader in = new BufferedReader(new InputStreamReader(System.in, "UTF-8"));
    String line;
    while ((line = in.readLine()) != null) {
      int sp = line.indexOf(' '); String cmd = sp < 0 ? line : line.substring(0, sp), arg = sp < 0 ? "" : line.substring(sp + 1);
      try {
        switch (cmd) {
          case "now": Clock.t = Long.parseLong(arg); pumpDelayed(); break;
          case "tz": TimeZone.setDefault(TimeZone.getTimeZone(arg)); out(TimeZone.getDefault().getID()); break;
          case "plan": out("next " + SiphonReminders.apply(ctx, arg)); break;
          case "status": out("next " + SiphonReminders.arm(ctx)); break;
          case "alarm": out("alarm " + AlarmManager.I.at + (AlarmManager.I.exact ? " exact" : " inexact")); break;
          // run the clock to t, firing the alarm each time it comes due (as Android would, inexact alarms on time)
          case "runto": { long to = Long.parseLong(arg); int n = 0; while (AlarmManager.I.at > 0 && AlarmManager.I.at <= to && n < 200) { Clock.t = AlarmManager.I.at; pumpDelayed(); out("fire @" + Clock.t); send(AlarmManager.I.pi); n++; } Clock.t = to; pumpDelayed(); break; }
          case "press": { int k = arg.lastIndexOf(" :: "); String m = arg.substring(0, k), t = arg.substring(k + 4); StatusBarNotification s = find(m); if (s == null) { out("no notification " + m); break; } Notification.Action act = null; for (Notification.Action x : s.getNotification().actions) if (String.valueOf(x.title).equals(t)) act = x; if (act == null) { out("no action " + t + " on " + s.getTag()); break; } send(act.pi); pumpDelayed(); break; }
          case "tap": { StatusBarNotification s = find(arg); if (s == null) { out("no notification " + arg); break; } if (s.getNotification().autoCancel) NotificationManager.I.cancel(s.getTag(), s.getId()); send(s.getNotification().contentIntent); break; }
          case "dismiss": { StatusBarNotification s = find(arg); if (s == null) { out("no notification " + arg); break; } NotificationManager.I.cancel(s.getTag(), s.getId()); if (s.getNotification().deleteIntent != null) send(s.getNotification().deleteIntent); break; }
          case "boot": new ReminderBootReceiver().onReceive(ctx, new Intent(Intent.ACTION_BOOT_COMPLETED)); out("boot"); break;
          case "tzchanged": new ReminderBootReceiver().onReceive(ctx, new Intent(Intent.ACTION_TIMEZONE_CHANGED)); out("tz changed"); break;
          case "shade": for (StatusBarNotification s : NotificationManager.I.getActiveNotifications()) { Notification n = s.getNotification(); out("  [" + s.getTag() + "] " + n.title + " | " + n.text + ((n.flags & Notification.FLAG_GROUP_SUMMARY) != 0 ? " (group summary: " + n.summaryText + "; " + String.join(" / ", n.lines) + ")" : n.style.equals("bigtext") ? " (big: " + n.big.replace("\n", " / ") + ")" : "") + (n.actions.isEmpty() ? "" : " [" + String.join(", ", n.actions.stream().map(x -> String.valueOf(x.title)).toArray(String[]::new)) + "]") + (n.autoCancel ? "" : " (stays when tapped)")); } out("  " + NotificationManager.I.shade.size() + " in the shade"); break;
          case "posts": for (String p : NotificationManager.I.posts) out("  " + p); NotificationManager.I.posts.clear(); break;
          case "queue": out(SiphonWidget.prefs(ctx).getString("queue", "[]")); break;
          case "take": { SharedPreferences.Editor e = SiphonWidget.prefs(ctx).edit(); out(SiphonWidget.prefs(ctx).getString("queue", "[]")); out(SiphonWidget.prefs(ctx).getString("open", "")); e.putString("queue", "[]").remove("open").commit(); break; }
          case "prefs": out(SiphonReminders.prefs(ctx).m.toString()); break;
          case "notif": NotificationManager.I.enabled = "on".equals(arg); break;
          case "wipe": Context.PREFS.clear(); NotificationManager.I.shade.clear(); AlarmManager.I.at = 0; AlarmManager.I.pi = null; delayed.clear(); out("wiped (a reinstall)"); break;
          default: out("? " + cmd);
        }
      } catch (Throwable e) { out("ERROR " + e); }
      out("@@END"); System.out.flush();
    }
  }
}
