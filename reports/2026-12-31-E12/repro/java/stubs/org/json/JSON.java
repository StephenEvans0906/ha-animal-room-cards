package org.json;
import java.util.*;
/** A small JSON reader/writer for the E12 harness (only what org.json does that the reminder code uses). */
final class JSON {
  static Object parse(String s) throws JSONException { int[] i = {0}; Object v = val(s, i); ws(s, i); if (i[0] != s.length()) throw new JSONException("trailing"); return v; }
  static void ws(String s, int[] i) { while (i[0] < s.length() && Character.isWhitespace(s.charAt(i[0]))) i[0]++; }
  static Object val(String s, int[] i) throws JSONException {
    ws(s, i); if (i[0] >= s.length()) throw new JSONException("eof");
    char c = s.charAt(i[0]);
    if (c == '{') { i[0]++; JSONObject o = new JSONObject(); ws(s, i); if (s.charAt(i[0]) == '}') { i[0]++; return o; }
      while (true) { ws(s, i); String k = (String) str(s, i); ws(s, i); if (s.charAt(i[0]++) != ':') throw new JSONException(":"); o.map.put(k, val(s, i)); ws(s, i); char d = s.charAt(i[0]++); if (d == '}') return o; if (d != ',') throw new JSONException(","); } }
    if (c == '[') { i[0]++; JSONArray a = new JSONArray(); ws(s, i); if (s.charAt(i[0]) == ']') { i[0]++; return a; }
      while (true) { a.list.add(val(s, i)); ws(s, i); char d = s.charAt(i[0]++); if (d == ']') return a; if (d != ',') throw new JSONException(","); } }
    if (c == '"') return str(s, i);
    if (s.startsWith("true", i[0])) { i[0] += 4; return Boolean.TRUE; }
    if (s.startsWith("false", i[0])) { i[0] += 5; return Boolean.FALSE; }
    if (s.startsWith("null", i[0])) { i[0] += 4; return JSONObject.NULL; }
    int st = i[0]; while (i[0] < s.length() && "+-0123456789.eE".indexOf(s.charAt(i[0])) >= 0) i[0]++;
    String n = s.substring(st, i[0]); if (n.isEmpty()) throw new JSONException("bad value at " + st);
    if (n.matches("-?\\d+")) { try { return Long.parseLong(n); } catch (Exception e) { return Double.parseDouble(n); } }
    return Double.parseDouble(n);
  }
  static Object str(String s, int[] i) throws JSONException {
    if (s.charAt(i[0]) != '"') throw new JSONException("\" expected"); i[0]++; StringBuilder b = new StringBuilder();
    while (true) { char c = s.charAt(i[0]++); if (c == '"') return b.toString();
      if (c == '\\') { char e = s.charAt(i[0]++); switch (e) { case 'n': b.append('\n'); break; case 't': b.append('\t'); break; case 'r': b.append('\r'); break; case 'b': b.append('\b'); break; case 'f': b.append('\f'); break; case 'u': b.append((char) Integer.parseInt(s.substring(i[0], i[0] + 4), 16)); i[0] += 4; break; default: b.append(e); } }
      else b.append(c); }
  }
  static String q(String s) { StringBuilder b = new StringBuilder("\""); for (char c : s.toCharArray()) { if (c == '"' || c == '\\') b.append('\\').append(c); else if (c == '\n') b.append("\\n"); else if (c < 0x20) b.append(String.format("\\u%04x", (int) c)); else b.append(c); } return b.append('"').toString(); }
  static String w(Object v) { if (v == null || v == JSONObject.NULL) return "null"; if (v instanceof String) return q((String) v); if (v instanceof Double) { double d = (Double) v; return d == Math.rint(d) && Math.abs(d) < 1e15 ? String.valueOf((long) d) : String.valueOf(d); } return v.toString(); }
}
