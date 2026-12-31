package android.app;
public class AlarmManager {
  public static final AlarmManager I = new AlarmManager();
  public static final int RTC_WAKEUP = 0;
  public long at = 0; public PendingIntent pi; public boolean exact;
  public void setExactAndAllowWhileIdle(int t, long at, PendingIntent p) { this.at = at; pi = p; exact = true; }
  public void setAndAllowWhileIdle(int t, long at, PendingIntent p) { this.at = at; pi = p; exact = false; }
  public void cancel(PendingIntent p) { at = 0; pi = null; }
  public boolean canScheduleExactAlarms() { return false; }
}
