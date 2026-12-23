package io.github.stephenevans0906.fishroom;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.UriPermission;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.provider.DocumentsContract;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;
import androidx.work.BackoffPolicy;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Arrays;
import java.util.Calendar;
import java.util.Locale;
import java.util.concurrent.TimeUnit;
import java.util.regex.Pattern;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Automatic backup to a folder the person picked with Android's file picker (Storage Access Framework): Google Drive or
 * any other folder. No Google sign-in or Cloud project: Android gives Siphon a lasting permission for that one folder.
 *
 * Two kinds of place ("kind"):
 * - "file": one backup file the person made (ACTION_CREATE_DOCUMENT) or picked (ACTION_OPEN_DOCUMENT), e.g. on Google
 *   Drive, whose provider doesn't offer folder (tree) access. Each run rewrites that file (lists and photos in one, the
 *   Full Backup format); Google Drive keeps the file's earlier versions itself.
 * - "tree": a folder (ACTION_OPEN_DOCUMENT_TREE): each run adds dated files (siphon-auto-2026-12-22-0314.json, and
 *   siphon-photos-…json when the photos changed); the app keeps 7 daily + 4 weekly of the copies this phone made
 *   ("mine"), never another phone's.
 * The app stages a copy of its data in files/folder-backup/ (latest.json, photos.json, meta.json with their
 * fingerprints, written last). run() copies them, reads each copy back to check it, and remembers what it copied, so a
 * run with nothing new copies nothing. "hold": a place that already held another phone's backup isn't written by the
 * automatic runs until the person restores from it or taps Back Up Now. The app runs it (Back Up Now, after changes, on leaving the app)
 * and SiphonBackupWorker runs it every night, also with the app closed. Which old copies to delete is decided in
 * app/www/drivebackup.js (plan()), which removes them through the plugin; this side only ever deletes files with our names.
 * The folder never gets the Home Assistant sign-in: only the lists and photos the app hands over.
 */
public final class SiphonBackupCore {
    private SiphonBackupCore() {}

    static final Object LOCK = new Object();
    static final String PREFS = "siphon_backup";
    static final String WORK = "siphon-folder-backup";
    static final String CHANNEL = "siphon_backup";
    static final int NOTE_ID = 7100;
    static final Pattern OURS = Pattern.compile("^siphon-(auto|photos)-\\d{4}-\\d\\d-\\d\\d-\\d{4}(\\d\\d)?\\.json$");
    static final String MIME = "application/json";

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE); }
    static File dir(Context c) { return new File(c.getFilesDir(), "folder-backup"); }

    static Uri tree(Context c) {
        String u = prefs(c).getString("uri", "");
        return u.isEmpty() ? null : Uri.parse(u);
    }

    static boolean isFile(Context c) { return "file".equals(prefs(c).getString("kind", "tree")); }

    // ---- staging (the app hands over what to copy) ----
    static void stage(Context c, String meta, String lists, String photos) throws IOException {
        synchronized (LOCK) {
            File d = dir(c);
            if (!d.isDirectory() && !d.mkdirs()) throw new IOException("couldn't make the backup folder on the phone");
            if (photos != null) writeWhole(new File(d, "photos.json"), photos);
            writeWhole(new File(d, "latest.json"), lists);
            writeWhole(new File(d, "meta.json"), meta); // last: it says what the other two hold
        }
    }

    private static void writeWhole(File f, String text) throws IOException {
        File tmp = new File(f.getPath() + ".tmp");
        try (OutputStream o = new FileOutputStream(tmp)) {
            o.write(text.getBytes(StandardCharsets.UTF_8));
            o.flush();
            ((FileOutputStream) o).getFD().sync();
        }
        if (!tmp.renameTo(f)) {
            f.delete();
            if (!tmp.renameTo(f)) throw new IOException("couldn't save " + f.getName());
        }
    }

    private static JSONObject meta(Context c) {
        try {
            File f = new File(dir(c), "meta.json");
            if (!f.isFile()) return null;
            return new JSONObject(new String(readAll(new FileInputStream(f)), StandardCharsets.UTF_8));
        } catch (Exception e) {
            return null;
        }
    }

    // ---- the folder ----
    static boolean hasAccess(Context c, Uri t) {
        if (t == null) return false;
        for (UriPermission p : c.getContentResolver().getPersistedUriPermissions()) {
            if (p.getUri().equals(t) && p.isReadPermission() && p.isWritePermission()) return true;
        }
        return false;
    }

    private static Uri rootDoc(Uri t) { return DocumentsContract.buildDocumentUriUsingTree(t, DocumentsContract.getTreeDocumentId(t)); }

    private static Uri doc(Context c, Uri t) { return isFile(c) ? t : rootDoc(t); }

    static boolean exists(Context c, Uri t) {
        try (Cursor q = c.getContentResolver().query(doc(c, t), new String[] {DocumentsContract.Document.COLUMN_DISPLAY_NAME}, null, null, null)) {
            return q != null && q.moveToFirst();
        } catch (Exception e) {
            return false;
        }
    }

    static String folderName(Context c, Uri t) {
        try (Cursor q = c.getContentResolver().query(doc(c, t), new String[] {DocumentsContract.Document.COLUMN_DISPLAY_NAME}, null, null, null)) {
            if (q != null && q.moveToFirst()) return q.getString(0);
        } catch (Exception e) { /* no name */ }
        return "";
    }

    /** The folder's files: [{name, size, modified}]. */
    static JSONArray list(Context c) throws Exception {
        Uri t = tree(c);
        if (t == null) throw new IOException("no backup folder is chosen");
        JSONArray out = new JSONArray();
        if (isFile(c)) {
            String[] fc = {DocumentsContract.Document.COLUMN_DISPLAY_NAME, DocumentsContract.Document.COLUMN_SIZE, DocumentsContract.Document.COLUMN_LAST_MODIFIED};
            try (Cursor q = c.getContentResolver().query(t, fc, null, null, null)) {
                if (q == null || !q.moveToFirst()) throw new IOException("the backup file is gone");
                out.put(new JSONObject().put("name", q.getString(0)).put("size", q.isNull(1) ? 0 : q.getLong(1)).put("modified", q.isNull(2) ? 0 : q.getLong(2)));
            }
            return out;
        }
        Uri kids = DocumentsContract.buildChildDocumentsUriUsingTree(t, DocumentsContract.getTreeDocumentId(t));
        String[] cols = {DocumentsContract.Document.COLUMN_DISPLAY_NAME, DocumentsContract.Document.COLUMN_SIZE, DocumentsContract.Document.COLUMN_LAST_MODIFIED, DocumentsContract.Document.COLUMN_MIME_TYPE};
        try (Cursor q = c.getContentResolver().query(kids, cols, null, null, null)) {
            if (q == null) throw new IOException("the folder couldn't be read");
            while (q.moveToNext()) {
                if (DocumentsContract.Document.MIME_TYPE_DIR.equals(q.getString(3))) continue;
                out.put(new JSONObject().put("name", q.getString(0)).put("size", q.isNull(1) ? 0 : q.getLong(1)).put("modified", q.isNull(2) ? 0 : q.getLong(2)));
            }
        }
        return out;
    }

    private static Uri child(Context c, Uri t, String name) throws IOException {
        Uri kids = DocumentsContract.buildChildDocumentsUriUsingTree(t, DocumentsContract.getTreeDocumentId(t));
        String[] cols = {DocumentsContract.Document.COLUMN_DOCUMENT_ID, DocumentsContract.Document.COLUMN_DISPLAY_NAME};
        try (Cursor q = c.getContentResolver().query(kids, cols, null, null, null)) {
            if (q == null) throw new IOException("the folder couldn't be read");
            while (q.moveToNext()) if (name.equals(q.getString(1))) return DocumentsContract.buildDocumentUriUsingTree(t, q.getString(0));
        }
        return null;
    }

    static String read(Context c, String name) throws Exception {
        Uri t = tree(c);
        if (t == null) throw new IOException("no backup folder is chosen");
        Uri d = isFile(c) ? t : child(c, t, name);
        if (d == null) throw new IOException(name + " isn't in the folder any more");
        InputStream in = c.getContentResolver().openInputStream(d);
        if (in == null) throw new IOException("couldn't open " + name);
        return new String(readAll(in), StandardCharsets.UTF_8);
    }

    /** Deletes one of our copies (any other name is refused). */
    static boolean remove(Context c, String name) throws Exception {
        if (!OURS.matcher(name).matches() || isFile(c)) throw new IOException("only Siphon's own backup copies can be removed");
        Uri t = tree(c);
        if (t == null) throw new IOException("no backup folder is chosen");
        Uri d = child(c, t, name);
        if (d == null) return false;
        return DocumentsContract.deleteDocument(c.getContentResolver(), d);
    }

    private static byte[] readAll(InputStream in) throws IOException {
        try (InputStream i = in; ByteArrayOutputStream o = new ByteArrayOutputStream()) {
            byte[] b = new byte[65536];
            int n;
            while ((n = i.read(b)) > 0) o.write(b, 0, n);
            return o.toByteArray();
        }
    }

    private static byte[] digest(InputStream in) throws Exception {
        MessageDigest md = MessageDigest.getInstance("SHA-256");
        try (InputStream i = in) {
            byte[] b = new byte[65536];
            int n;
            while ((n = i.read(b)) > 0) md.update(b, 0, n);
        }
        return md.digest();
    }

    static String nameFor(Calendar k, String kind, boolean seconds) {
        String s = String.format(Locale.US, "siphon-%s-%04d-%02d-%02d-%02d%02d", "photos".equals(kind) ? "photos" : "auto",
            k.get(Calendar.YEAR), k.get(Calendar.MONTH) + 1, k.get(Calendar.DAY_OF_MONTH), k.get(Calendar.HOUR_OF_DAY), k.get(Calendar.MINUTE));
        if (seconds) s += String.format(Locale.US, "%02d", k.get(Calendar.SECOND));
        return s + ".json";
    }

    /** Copies src into the folder as a new file (never over an old one), reads it back and compares. Returns its name. */
    private static String copyInto(Context c, Uri t, File src, String kind, long now) throws Exception {
        Calendar k = Calendar.getInstance();
        k.setTimeInMillis(now);
        String name = nameFor(k, kind, false);
        if (child(c, t, name) != null) name = nameFor(k, kind, true);
        if (child(c, t, name) != null) throw new IOException("a copy with this time is already there; try again in a minute");
        ContentResolver r = c.getContentResolver();
        Uri doc = DocumentsContract.createDocument(r, rootDoc(t), MIME, name);
        if (doc == null) throw new IOException("the folder didn't let Siphon make a file");
        try {
            byte[] want;
            try (InputStream in = new FileInputStream(src); OutputStream out = r.openOutputStream(doc, "w")) {
                if (out == null) throw new IOException("couldn't write to the folder");
                MessageDigest md = MessageDigest.getInstance("SHA-256");
                byte[] b = new byte[65536];
                int n;
                while ((n = in.read(b)) > 0) { out.write(b, 0, n); md.update(b, 0, n); }
                out.flush();
                want = md.digest();
            }
            InputStream back = r.openInputStream(doc);
            if (back == null || !Arrays.equals(want, digest(back))) throw new IOException("the copy didn't read back the same");
            String got = displayName(c, doc);
            return got.isEmpty() ? name : got;
        } catch (Exception e) {
            try { DocumentsContract.deleteDocument(r, doc); } catch (Exception e2) { /* left for the app's listing to flag */ }
            throw e;
        }
    }

    /** File mode: rewrites the chosen file ("wt", else "w"), reads it back and compares. */
    private static void writeFile(Context c, Uri t, File src) throws Exception {
        ContentResolver r = c.getContentResolver();
        byte[] want;
        OutputStream out;
        try { out = r.openOutputStream(t, "wt"); } catch (Exception e) { out = r.openOutputStream(t, "w"); }
        if (out == null) throw new IOException("couldn't write to the backup file");
        try (InputStream in = new FileInputStream(src); OutputStream o = out) {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] b = new byte[65536];
            int n;
            while ((n = in.read(b)) > 0) { o.write(b, 0, n); md.update(b, 0, n); }
            o.flush();
            want = md.digest();
        }
        InputStream back = r.openInputStream(t);
        if (back == null || !Arrays.equals(want, digest(back))) throw new IOException("the backup file didn't read back the same");
    }

    private static String displayName(Context c, Uri doc) {
        try (Cursor q = c.getContentResolver().query(doc, new String[] {DocumentsContract.Document.COLUMN_DISPLAY_NAME}, null, null, null)) {
            if (q != null && q.moveToFirst()) return q.getString(0);
        } catch (Exception e) { /* keep the name we asked for */ }
        return "";
    }

    // ---- one backup ----
    /** by: "app" (the app asked) or "night" (the worker). force: copy even when nothing changed (Back Up Now). */
    static JSONObject run(Context c, String by, boolean force) {
        synchronized (LOCK) {
            JSONObject res = new JSONObject();
            long now = System.currentTimeMillis();
            SharedPreferences p = prefs(c);
            try {
                res.put("at", now).put("by", by);
                Uri t = tree(c);
                if (t == null) return res.put("ok", false).put("error", "no backup folder is chosen");
                if ("night".equals(by) && !p.getBoolean("pro", false)) return res.put("ok", false).put("skipped", true).put("error", "automatic backup comes with Siphon Pro");
                if (!force && p.getBoolean("hold", false)) return res.put("ok", false).put("skipped", true).put("held", true).put("error", "waiting: restore from it or tap Back Up Now");
                JSONObject m = meta(c);
                File lists = new File(dir(c), "latest.json"), photos = new File(dir(c), "photos.json");
                if (force) p.edit().putBoolean("hold", false).commit(); // Back Up Now: this phone's data is what goes there from now on
                if (m == null || !lists.isFile()) return record(c, res.put("ok", false).put("error", "Siphon hasn't got the data ready yet: open Siphon once"));
                String hash = m.optString("hash"), photosHash = m.optString("photosHash");
                boolean listsNew = force || !hash.equals(p.getString("lastHash", ""));
                boolean photosNew = photos.isFile() && !photosHash.isEmpty() && !"none".equals(photosHash) && (force || !photosHash.equals(p.getString("lastPhotosHash", "")));
                if (!isFile(c) && !listsNew && !photosNew) return record(c, res.put("ok", true).put("skipped", true));
                if (!hasAccess(c, t)) return record(c, res.put("ok", false).put("access", false).put("error", "Siphon no longer has permission to use the backup folder"));
                if (!exists(c, t)) return record(c, res.put("ok", false).put("exists", false).put("error", "the backup folder is gone"));
                if (isFile(c)) {
                    // one file: lists and photos together (the app stages them as one in this mode)
                    if (!listsNew) return record(c, res.put("ok", true).put("skipped", true));
                    writeFile(c, t, lists);
                    String name = p.getString("name", "");
                    p.edit().putString("lastHash", hash).putLong("lastGoodAt", now).putString("lastGoodName", name).putBoolean("hold", false).commit();
                    return record(c, res.put("ok", true).put("name", name));
                }
                if (listsNew) {
                    String name = copyInto(c, t, lists, "auto", now);
                    mine(c, name);
                    p.edit().putString("lastHash", hash).putLong("lastGoodAt", now).putString("lastGoodName", name).commit();
                    res.put("name", name);
                }
                if (photosNew) {
                    try {
                        String pn = copyInto(c, t, photos, "photos", now);
                        mine(c, pn);
                        p.edit().putString("lastPhotosHash", photosHash).commit();
                        res.put("photos", pn);
                    } catch (Exception e) {
                        return record(c, res.put("ok", false).put("error", "the photos couldn't be copied: " + msg(e)));
                    }
                }
                return record(c, res.put("ok", true));
            } catch (Exception e) {
                try { return record(c, res.put("ok", false).put("error", msg(e))); } catch (Exception e2) { return res; }
            }
        }
    }

    /** The copies this phone made (the app's pruning only ever removes these, never another phone's). */
    private static void mine(Context c, String name) {
        try {
            SharedPreferences p = prefs(c);
            JSONArray a = new JSONArray(p.getString("mine", "[]")), keep = new JSONArray();
            a.put(name);
            for (int i = Math.max(0, a.length() - 400); i < a.length(); i++) keep.put(a.get(i));
            p.edit().putString("mine", keep.toString()).commit();
        } catch (Exception e) { /* an unknown copy is simply never removed */ }
    }

    static String msg(Exception e) {
        String m = e.getMessage();
        return m == null || m.isEmpty() ? e.getClass().getSimpleName() : m;
    }

    /** Keeps the last 12 runs; the second failure in a row from the nightly job posts one notification. */
    private static JSONObject record(Context c, JSONObject res) {
        try {
            SharedPreferences p = prefs(c);
            JSONArray runs = new JSONArray(p.getString("runs", "[]")), keep = new JSONArray();
            runs.put(new JSONObject(res.toString()));
            for (int i = Math.max(0, runs.length() - 12); i < runs.length(); i++) keep.put(runs.get(i));
            SharedPreferences.Editor e = p.edit().putString("runs", keep.toString());
            boolean ok = res.optBoolean("ok", false);
            if (ok && !res.optBoolean("skipped", false)) e.putBoolean("noted", false);
            e.commit();
            if (!ok && "night".equals(res.optString("by")) && twoFailed(keep) && !p.getBoolean("noted", false)) {
                if (notifyFailure(c, res.optString("error"))) p.edit().putBoolean("noted", true).commit();
            }
        } catch (Exception e) { /* the result still goes back to the caller */ }
        return res;
    }

    /** The last 2 tries failed, at least 2 hours apart (a night's retries count as one), with no good one since. */
    private static boolean twoFailed(JSONArray runs) {
        int seen = 0;
        long lastAt = Long.MAX_VALUE;
        for (int i = runs.length() - 1; i >= 0 && seen < 2; i--) {
            JSONObject r = runs.optJSONObject(i);
            if (r == null || r.optBoolean("skipped", false)) continue;
            if (r.optBoolean("ok", false)) return false;
            long at = r.optLong("at", 0);
            if (seen == 0 || lastAt - at >= 2 * 3600000L) { seen++; lastAt = at; }
        }
        return seen >= 2;
    }

    private static boolean notifyFailure(Context c, String why) {
        try {
            if (Build.VERSION.SDK_INT >= 33 && ContextCompat.checkSelfPermission(c, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return false;
            NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null && Build.VERSION.SDK_INT >= 26) nm.createNotificationChannel(new NotificationChannel(CHANNEL, "Automatic Backup", NotificationManager.IMPORTANCE_DEFAULT));
            Intent open = new Intent(c, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            PendingIntent pi = PendingIntent.getActivity(c, NOTE_ID, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            NotificationCompat.Builder b = new NotificationCompat.Builder(c, CHANNEL)
                .setSmallIcon(c.getApplicationInfo().icon)
                .setContentTitle("⚠️ Siphon Backup Failed Twice")
                .setContentText("Open Siphon to fix it: " + why)
                .setStyle(new NotificationCompat.BigTextStyle().bigText("The last 2 automatic backups didn't work (" + why + "). Open Siphon, then Backup & Phone Data."))
                .setContentIntent(pi)
                .setAutoCancel(true);
            NotificationManagerCompat.from(c).notify(NOTE_ID, b.build());
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    // ---- status, settings and the nightly job ----
    static JSONObject status(Context c) throws Exception {
        SharedPreferences p = prefs(c);
        Uri t = tree(c);
        JSONObject s = new JSONObject();
        s.put("uri", t == null ? "" : t.toString()).put("name", p.getString("name", "")).put("provider", t == null ? "" : t.getAuthority());
        s.put("pro", p.getBoolean("pro", false)).put("kind", t == null ? "" : p.getString("kind", "tree")).put("hold", p.getBoolean("hold", false));
        s.put("mine", new JSONArray(p.getString("mine", "[]")));
        if (t != null) {
            boolean a = hasAccess(c, t);
            s.put("access", a).put("exists", a ? exists(c, t) : JSONObject.NULL);
        }
        s.put("runs", new JSONArray(p.getString("runs", "[]")));
        s.put("lastHash", p.getString("lastHash", "")).put("lastPhotosHash", p.getString("lastPhotosHash", ""));
        long g = p.getLong("lastGoodAt", 0);
        s.put("lastGood", g > 0 ? new JSONObject().put("at", g).put("name", p.getString("lastGoodName", "")) : JSONObject.NULL);
        JSONObject m = meta(c);
        s.put("staged", m == null ? JSONObject.NULL : m);
        return s;
    }

    /** A folder or file was picked: keep Android's permission for it (and give back the old one's). hold: it already
     *  holds another phone's backup, so the automatic runs wait (see run()). */
    static void setTarget(Context c, Uri t, String kind, boolean hold) {
        ContentResolver r = c.getContentResolver();
        int flags = Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION;
        r.takePersistableUriPermission(t, flags);
        Uri old = tree(c);
        if (old != null && !old.equals(t)) {
            try { r.releasePersistableUriPermission(old, flags); } catch (Exception e) { /* already gone */ }
        }
        SharedPreferences.Editor e = prefs(c).edit().putString("uri", t.toString()).putString("kind", kind).putBoolean("hold", hold);
        e.commit();
        e = prefs(c).edit().putString("name", folderName(c, t));
        // a different folder: what was copied before isn't in it, so the next run copies everything
        if (old == null || !old.equals(t)) e.remove("lastHash").remove("lastPhotosHash").remove("lastGoodAt").remove("lastGoodName").remove("runs").putBoolean("noted", false);
        e.commit();
        schedule(c);
    }

    static void forget(Context c) {
        Uri old = tree(c);
        if (old != null) {
            try { c.getContentResolver().releasePersistableUriPermission(old, Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION); } catch (Exception e) { /* already gone */ }
        }
        prefs(c).edit().remove("uri").remove("kind").remove("hold").remove("name").remove("lastHash").remove("lastPhotosHash").remove("lastGoodAt").remove("lastGoodName").remove("runs").remove("noted").commit();
        schedule(c);
    }

    /** The nightly job runs while a folder is chosen and the phone has Siphon Pro; otherwise it's cancelled. */
    static void schedule(Context c) {
        WorkManager wm = WorkManager.getInstance(c);
        if (tree(c) == null || !prefs(c).getBoolean("pro", false)) { wm.cancelUniqueWork(WORK); return; }
        Calendar next = Calendar.getInstance();
        next.set(Calendar.HOUR_OF_DAY, 3);
        next.set(Calendar.MINUTE, 0);
        next.set(Calendar.SECOND, 0);
        if (next.getTimeInMillis() <= System.currentTimeMillis()) next.add(Calendar.DAY_OF_MONTH, 1);
        PeriodicWorkRequest req = new PeriodicWorkRequest.Builder(SiphonBackupWorker.class, 24, TimeUnit.HOURS)
            .setInitialDelay(next.getTimeInMillis() - System.currentTimeMillis(), TimeUnit.MILLISECONDS)
            .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 30, TimeUnit.MINUTES)
            .build();
        // KEEP: a job already set keeps its time (the app calls this on every start)
        wm.enqueueUniquePeriodicWork(WORK, ExistingPeriodicWorkPolicy.KEEP, req);
    }
}
