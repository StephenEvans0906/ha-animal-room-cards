package android.service.notification;
public class StatusBarNotification { final String tag; final int id; final android.app.Notification n; public final long postTime;
  public StatusBarNotification(String t, int i, android.app.Notification n, long at) { tag = t; id = i; this.n = n; postTime = at; }
  public String getTag() { return tag; } public int getId() { return id; } public android.app.Notification getNotification() { return n; } }
