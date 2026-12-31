package android.app;
import android.content.*;
public class PendingIntent {
  public static final int FLAG_IMMUTABLE = 1, FLAG_UPDATE_CURRENT = 2;
  public final String kind; public final int rc; public final Intent intent;
  PendingIntent(String k, int rc, Intent i) { kind = k; this.rc = rc; intent = i; }
  public static PendingIntent getBroadcast(Context c, int rc, Intent i, int f) { return new PendingIntent("broadcast", rc, i); }
  public static PendingIntent getActivity(Context c, int rc, Intent i, int f) { return new PendingIntent("activity", rc, i); }
}
