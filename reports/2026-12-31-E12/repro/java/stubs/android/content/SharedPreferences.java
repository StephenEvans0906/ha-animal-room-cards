package android.content;
import java.util.*;
public class SharedPreferences {
  public final Map<String, String> m = new LinkedHashMap<>();
  public String getString(String k, String d) { return m.containsKey(k) ? m.get(k) : d; }
  public Editor edit() { return new Editor(this); }
  public static class Editor { final SharedPreferences p; final Map<String, String> put = new LinkedHashMap<>(); final Set<String> rm = new HashSet<>();
    Editor(SharedPreferences p) { this.p = p; }
    public Editor putString(String k, String v) { put.put(k, v); rm.remove(k); return this; }
    public Editor remove(String k) { rm.add(k); put.remove(k); return this; }
    public boolean commit() { for (String k : rm) p.m.remove(k); p.m.putAll(put); return true; }
    public void apply() { commit(); } }
}
