package android.app;
public class NotificationChannel { final String id; int imp; public NotificationChannel(String id, CharSequence n, int imp) { this.id = id; this.imp = imp; } public void setDescription(String s) {} public void setShowBadge(boolean b) {} public int getImportance() { return imp; } }
