package io.github.stephenevans0906.fishroom;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * The app's side of the automatic folder backup (window.Capacitor.Plugins.SiphonBackup; rules in app/www/drivebackup.js,
 * the copying in SiphonBackupCore). Slow work (copies to Google Drive, reads) runs on its own thread, so the app's other
 * plugins never wait behind a backup.
 */
@CapacitorPlugin(name = "SiphonBackup")
public class SiphonBackupPlugin extends Plugin {
    private final ExecutorService io = Executors.newSingleThreadExecutor();

    private interface Job { JSObject run() throws Exception; }

    private void later(PluginCall call, String what, Job j) {
        io.execute(() -> {
            try { call.resolve(j.run()); } catch (Exception e) { call.reject("Couldn't " + what + ": " + SiphonBackupCore.msg(e)); }
        });
    }

    private JSObject statusNow() throws Exception { return JSObject.fromJSONObject(SiphonBackupCore.status(getContext())); }

    /** Opens Android's folder picker (Google Drive is in it when the Drive app is installed). */
    @PluginMethod
    public void pickFolder(PluginCall call) {
        Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION | Intent.FLAG_GRANT_PREFIX_URI_PERMISSION);
        try {
            startActivityForResult(call, i, "picked");
        } catch (Exception e) {
            call.reject("Couldn't open the folder picker: " + SiphonBackupCore.msg(e));
        }
    }

    @ActivityCallback
    private void picked(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Intent data = result.getData();
        Uri t = data == null ? null : data.getData();
        if (result.getResultCode() != Activity.RESULT_OK || t == null) { call.reject("cancelled", "CANCELLED"); return; }
        boolean hold = Boolean.TRUE.equals(call.getBoolean("hold", false));
        later(call, "use that folder", () -> {
            SiphonBackupCore.setTarget(getContext(), t, "tree", hold);
            return statusNow();
        });
    }

    /** One backup file: existing false = make a new one (Android's "save as": Google Drive is in it), true = pick one
     *  that's there (a backup an earlier phone wrote). Either way Siphon keeps a lasting permission for that file. */
    @PluginMethod
    public void pickFile(PluginCall call) {
        boolean existing = Boolean.TRUE.equals(call.getBoolean("existing", false));
        Intent i = new Intent(existing ? Intent.ACTION_OPEN_DOCUMENT : Intent.ACTION_CREATE_DOCUMENT);
        i.addCategory(Intent.CATEGORY_OPENABLE);
        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
        if (existing) {
            i.setType("*/*");
            i.putExtra(Intent.EXTRA_MIME_TYPES, new String[] {"application/json", "text/plain", "application/octet-stream"});
        } else {
            i.setType("application/json");
            i.putExtra(Intent.EXTRA_TITLE, "Siphon Backup.json");
        }
        try {
            startActivityForResult(call, i, "pickedFile");
        } catch (Exception e) {
            call.reject("Couldn't open the file picker: " + SiphonBackupCore.msg(e));
        }
    }

    @ActivityCallback
    private void pickedFile(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Intent data = result.getData();
        Uri t = data == null ? null : data.getData();
        if (result.getResultCode() != Activity.RESULT_OK || t == null) { call.reject("cancelled", "CANCELLED"); return; }
        boolean hold = Boolean.TRUE.equals(call.getBoolean("hold", false));
        later(call, "use that file", () -> {
            SiphonBackupCore.setTarget(getContext(), t, "file", hold);
            return statusNow();
        });
    }

    @PluginMethod
    public void status(PluginCall call) { later(call, "read the backup status", this::statusNow); }

    /** pro: whether the nightly job may run (Siphon Pro). Schedules or cancels it. */
    @PluginMethod
    public void configure(PluginCall call) {
        Boolean pro = call.getBoolean("pro"), hold = call.getBoolean("hold");
        later(call, "set the nightly backup", () -> {
            if (pro != null) SiphonBackupCore.prefs(getContext()).edit().putBoolean("pro", pro).commit();
            if (hold != null) SiphonBackupCore.prefs(getContext()).edit().putBoolean("hold", hold).commit();
            SiphonBackupCore.schedule(getContext());
            return statusNow();
        });
    }

    /** meta, lists and (when the photos changed) photos: the copy the next backup takes. */
    @PluginMethod
    public void stage(PluginCall call) {
        String meta = call.getString("meta"), lists = call.getString("lists"), photos = call.getString("photos");
        if (meta == null || lists == null) { call.reject("Couldn't get the backup ready: nothing was sent"); return; }
        later(call, "get the backup ready", () -> {
            SiphonBackupCore.stage(getContext(), meta, lists, photos);
            return new JSObject().put("ok", true);
        });
    }

    @PluginMethod
    public void backupNow(PluginCall call) {
        String by = call.getString("by", "app");
        boolean force = Boolean.TRUE.equals(call.getBoolean("force", false));
        later(call, "back up", () -> JSObject.fromJSONObject(SiphonBackupCore.run(getContext(), by, force)));
    }

    @PluginMethod
    public void list(PluginCall call) {
        later(call, "read the backup folder", () -> {
            JSObject o = new JSObject();
            o.put("files", SiphonBackupCore.list(getContext()));
            return o;
        });
    }

    @PluginMethod
    public void read(PluginCall call) {
        String name = call.getString("name", "");
        later(call, "read " + name, () -> new JSObject().put("text", SiphonBackupCore.read(getContext(), name)));
    }

    @PluginMethod
    public void remove(PluginCall call) {
        String name = call.getString("name", "");
        later(call, "remove " + name, () -> new JSObject().put("ok", SiphonBackupCore.remove(getContext(), name)));
    }

    /** Stops the automatic backup: gives back the folder's permission (the copies already there stay). */
    @PluginMethod
    public void forget(PluginCall call) {
        later(call, "turn off the automatic backup", () -> {
            SiphonBackupCore.forget(getContext());
            return statusNow();
        });
    }

    @Override
    protected void handleOnDestroy() { io.shutdown(); }
}
