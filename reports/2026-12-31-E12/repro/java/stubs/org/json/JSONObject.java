package org.json;
import java.util.*;
public class JSONObject {
  public static final Object NULL = new Object() { public String toString() { return "null"; } };
  final LinkedHashMap<String, Object> map = new LinkedHashMap<>();
  public JSONObject() {}
  public JSONObject(String s) throws JSONException { Object v = JSON.parse(s); if (!(v instanceof JSONObject)) throw new JSONException("not an object"); map.putAll(((JSONObject) v).map); }
  public JSONObject put(String k, Object v) throws JSONException { if (v instanceof Integer) v = ((Integer) v).longValue(); map.put(k, v); return this; }
  public JSONObject put(String k, long v) throws JSONException { map.put(k, v); return this; }
  public JSONObject put(String k, boolean v) throws JSONException { map.put(k, v); return this; }
  public Object remove(String k) { return map.remove(k); }
  public boolean has(String k) { return map.containsKey(k); }
  public String optString(String k) { return optString(k, ""); }
  public String optString(String k, String d) { Object v = map.get(k); return v == null || v == NULL ? d : v instanceof String ? (String) v : JSON.w(v); }
  public boolean optBoolean(String k, boolean d) { Object v = map.get(k); return v instanceof Boolean ? (Boolean) v : "true".equals(v) ? true : "false".equals(v) ? false : d; }
  public boolean optBoolean(String k) { return optBoolean(k, false); }
  public long optLong(String k, long d) { Object v = map.get(k); return v instanceof Number ? ((Number) v).longValue() : d; }
  public long optLong(String k) { return optLong(k, 0); }
  public int optInt(String k, int d) { Object v = map.get(k); return v instanceof Number ? ((Number) v).intValue() : d; }
  public int optInt(String k) { return optInt(k, 0); }
  public JSONArray optJSONArray(String k) { Object v = map.get(k); return v instanceof JSONArray ? (JSONArray) v : null; }
  public JSONObject optJSONObject(String k) { Object v = map.get(k); return v instanceof JSONObject ? (JSONObject) v : null; }
  public String toString() { StringBuilder b = new StringBuilder("{"); boolean f = true; for (Map.Entry<String, Object> e : map.entrySet()) { if (!f) b.append(','); f = false; b.append(JSON.q(e.getKey())).append(':').append(JSON.w(e.getValue())); } return b.append('}').toString(); }
}
