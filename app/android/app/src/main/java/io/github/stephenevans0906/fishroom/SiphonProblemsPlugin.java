package io.github.stephenevans0906.fishroom;

import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileInputStream;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;

/**
 * Report A Problem (window.Capacitor.Plugins.SiphonProblems). Sends nothing itself:
 * - info(): Android version and phone model, for the report the person sees before sending;
 * - takeCrash(): the crash note SiphonCrash wrote last time (then removes it), or nothing;
 * - email({to, subject, body, path}): opens the person's email app with a draft to the support address and the
 *   report attached (a file in the app's cache, shared through the app's FileProvider). They read it and send it.
 */
@CapacitorPlugin(name = "SiphonProblems")
public class SiphonProblemsPlugin extends Plugin {
    @PluginMethod
    public void info(PluginCall call) {
        JSObject r = new JSObject();
        r.put("android", Build.VERSION.RELEASE);
        r.put("sdk", Build.VERSION.SDK_INT);
        String maker = Build.MANUFACTURER == null ? "" : Build.MANUFACTURER;
        String model = Build.MODEL == null ? "" : Build.MODEL;
        if (!maker.isEmpty() && !model.toLowerCase().startsWith(maker.toLowerCase())) model = maker.substring(0, 1).toUpperCase() + maker.substring(1) + " " + model;
        r.put("model", model);
        call.resolve(r);
    }

    @PluginMethod
    public void takeCrash(PluginCall call) {
        File f = SiphonCrash.file(getContext());
        JSObject r = new JSObject();
        if (!f.exists()) { call.resolve(r); return; }
        try (FileInputStream in = new FileInputStream(f)) {
            ByteArrayOutputStream buf = new ByteArrayOutputStream();
            byte[] b = new byte[4096];
            int n;
            while ((n = in.read(b)) > 0 && buf.size() < 65536) buf.write(b, 0, n);
            r.put("crash", buf.toString(StandardCharsets.UTF_8.name()));
        } catch (Exception e) {
            r.put("crash", "");
        }
        f.delete();
        call.resolve(r);
    }

    @PluginMethod
    public void email(PluginCall call) {
        String to = call.getString("to", "");
        String subject = call.getString("subject", "Siphon Problem Report");
        String body = call.getString("body", "");
        String path = call.getString("path", "");
        try {
            Intent send = new Intent(Intent.ACTION_SEND);
            send.setType("text/plain");
            if (to != null && !to.isEmpty()) send.putExtra(Intent.EXTRA_EMAIL, new String[] { to });
            send.putExtra(Intent.EXTRA_SUBJECT, subject);
            send.putExtra(Intent.EXTRA_TEXT, body);
            if (path != null && !path.isEmpty()) {
                File f = path.startsWith("file:") ? new File(Uri.parse(path).getPath()) : new File(path);
                File cache = getContext().getCacheDir().getCanonicalFile();
                // only a file in the app's own cache (where the report was just written) can be attached
                if (f.exists() && f.getCanonicalPath().startsWith(cache.getPath() + File.separator)) {
                    Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", f);
                    send.putExtra(Intent.EXTRA_STREAM, uri);
                    send.setClipData(ClipData.newRawUri("", uri));
                    send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                }
            }
            // only email apps: the draft goes to the support address, and nothing is sent until the person taps Send
            Intent mail = new Intent(Intent.ACTION_SENDTO, Uri.parse("mailto:"));
            if (getContext().getPackageManager().queryIntentActivities(mail, 0).isEmpty()) {
                call.reject("No Email App On This Phone");
                return;
            }
            send.setSelector(mail);
            Intent chooser = Intent.createChooser(send, "Send The Report With");
            chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getActivity().startActivity(chooser);
            call.resolve();
        } catch (ActivityNotFoundException e) {
            call.reject("No Email App On This Phone");
        } catch (Exception e) {
            call.reject(e.getMessage() != null ? e.getMessage() : "Couldn't Open An Email App");
        }
    }
}
