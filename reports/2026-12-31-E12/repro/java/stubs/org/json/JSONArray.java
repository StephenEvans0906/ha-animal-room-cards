package org.json;
import java.util.*;
public class JSONArray {
  final ArrayList<Object> list = new ArrayList<>();
  public JSONArray() {}
  public JSONArray(String s) throws JSONException { Object v = JSON.parse(s); if (!(v instanceof JSONArray)) throw new JSONException("not an array"); list.addAll(((JSONArray) v).list); }
  public int length() { return list.size(); }
  public JSONArray put(Object v) { list.add(v); return this; }
  public JSONObject optJSONObject(int i) { Object v = i < list.size() ? list.get(i) : null; return v instanceof JSONObject ? (JSONObject) v : null; }
  public String optString(int i, String d) { Object v = i < list.size() ? list.get(i) : null; return v == null || v == JSONObject.NULL ? d : v instanceof String ? (String) v : JSON.w(v); }
  public String optString(int i) { return optString(i, ""); }
  public String toString() { StringBuilder b = new StringBuilder("["); for (int i = 0; i < list.size(); i++) { if (i > 0) b.append(','); b.append(JSON.w(list.get(i))); } return b.append(']').toString(); }
}
