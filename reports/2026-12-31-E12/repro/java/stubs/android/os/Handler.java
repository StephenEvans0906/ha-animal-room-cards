package android.os;
import java.util.*;
public class Handler {
  public static final List<Object[]> DELAYED = new ArrayList<>();
  public Handler(Looper l) {}
  public boolean postDelayed(Runnable r, long ms) { DELAYED.add(new Object[] { r, ms }); return true; }
}
