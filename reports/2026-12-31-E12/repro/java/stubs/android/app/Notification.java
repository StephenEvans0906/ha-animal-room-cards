package android.app;
import java.util.*;
import android.content.Context;
public class Notification {
  public static final String CATEGORY_REMINDER = "reminder", EXTRA_TEXT = "android.text";
  public static final int FLAG_GROUP_SUMMARY = 512, GROUP_ALERT_ALL = 0, GROUP_ALERT_SUMMARY = 1, GROUP_ALERT_CHILDREN = 2;
  public int flags; public final android.os.Bundle extras = new android.os.Bundle();
  public String title = "", text = "", group = "", sortKey = "", style = "", channel = ""; public List<String> lines = new ArrayList<>(); public String summaryText = "", big = "";
  public boolean autoCancel, onlyAlertOnce; public int alertBehavior = -1; public long timeout = 0, when = 0;
  public PendingIntent contentIntent, deleteIntent; public final List<Action> actions = new ArrayList<>();
  public static class Action { public final CharSequence title; public final PendingIntent pi; Action(CharSequence t, PendingIntent p) { title = t; pi = p; }
    public static class Builder { final Action a; public Builder(android.graphics.drawable.Icon i, CharSequence t, PendingIntent p) { a = new Action(t, p); } public Action build() { return a; } } }
  public static abstract class Style {}
  public static class InboxStyle extends Style { public final List<String> lines = new ArrayList<>(); public String sum = ""; public InboxStyle addLine(CharSequence l) { lines.add(String.valueOf(l)); return this; } public InboxStyle setSummaryText(CharSequence s) { sum = String.valueOf(s); return this; } }
  public static class BigTextStyle extends Style { public String t = ""; public BigTextStyle bigText(CharSequence s) { t = String.valueOf(s); return this; } }
  public static class Builder { final Notification n = new Notification();
    public Builder(Context c, String ch) { n.channel = ch; }
    public Builder setSmallIcon(int i) { return this; } public Builder setColor(int c) { return this; } public Builder setCategory(String c) { return this; }
    public Builder setOnlyAlertOnce(boolean b) { n.onlyAlertOnce = b; return this; } public Builder setShowWhen(boolean b) { return this; }
    public Builder setContentTitle(CharSequence t) { n.title = String.valueOf(t); return this; }
    public Builder setContentText(CharSequence t) { n.text = String.valueOf(t); n.extras.m.put(EXTRA_TEXT, n.text); return this; }
    public Builder setContentIntent(PendingIntent p) { n.contentIntent = p; return this; } public Builder setDeleteIntent(PendingIntent p) { n.deleteIntent = p; return this; }
    public Builder setAutoCancel(boolean b) { n.autoCancel = b; return this; } public Builder setWhen(long w) { n.when = w; return this; }
    public Builder setStyle(Style s) { if (s instanceof InboxStyle) { n.style = "inbox"; n.lines = ((InboxStyle) s).lines; n.summaryText = ((InboxStyle) s).sum; } else if (s instanceof BigTextStyle) { n.style = "bigtext"; n.big = ((BigTextStyle) s).t; } return this; }
    public Builder setGroup(String g) { n.group = g; return this; } public Builder setGroupSummary(boolean b) { if (b) n.flags |= FLAG_GROUP_SUMMARY; else n.flags &= ~FLAG_GROUP_SUMMARY; return this; }
    public Builder setGroupAlertBehavior(int b) { n.alertBehavior = b; return this; } public Builder setSortKey(String k) { n.sortKey = k; return this; }
    public Builder setTimeoutAfter(long ms) { n.timeout = ms; return this; } public Builder addAction(Action a) { n.actions.add(a); return this; }
    public Notification build() { return n; } }
}
