package android.os;
import java.util.*;
public class Bundle { public final Map<String, Object> m = new HashMap<>(); public CharSequence getCharSequence(String k) { Object v = m.get(k); return v instanceof CharSequence ? (CharSequence) v : null; } }
