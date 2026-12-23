package io.github.stephenevans0906.fishroom;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.OutputStream;

/**
 * Share Tank's "Save To Photos" (window.Capacitor.Plugins.SiphonPhotos): puts a PNG in Pictures/Siphon through
 * MediaStore, so it shows in the gallery. Android 10+ needs no permission for this; older phones are told to use Share.
 */
@CapacitorPlugin(name = "SiphonPhotos")
public class SiphonPhotosPlugin extends Plugin {
    @PluginMethod
    public void save(PluginCall call) {
        String data = call.getString("data");
        String name = call.getString("name", "siphon-tank.png");
        if (data == null || data.isEmpty()) {
            call.reject("The Image Came Out Empty");
            return;
        }
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            call.reject("Saving To Photos Needs Android 10 Or Newer. Use Share Instead");
            return;
        }
        Uri uri = null;
        ContentResolver resolver = getContext().getContentResolver();
        try {
            byte[] bytes = Base64.decode(data, Base64.DEFAULT);
            ContentValues v = new ContentValues();
            v.put(MediaStore.Images.Media.DISPLAY_NAME, name);
            v.put(MediaStore.Images.Media.MIME_TYPE, "image/png");
            v.put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/Siphon");
            v.put(MediaStore.Images.Media.IS_PENDING, 1);
            uri = resolver.insert(MediaStore.Images.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY), v);
            if (uri == null) throw new Exception("Photos Didn't Take The File");
            try (OutputStream out = resolver.openOutputStream(uri)) {
                if (out == null) throw new Exception("Photos Didn't Take The File");
                out.write(bytes);
            }
            ContentValues done = new ContentValues();
            done.put(MediaStore.Images.Media.IS_PENDING, 0);
            resolver.update(uri, done, null, null);
            call.resolve(new JSObject().put("uri", uri.toString()));
        } catch (Exception e) {
            if (uri != null) {
                try { resolver.delete(uri, null, null); } catch (Exception ignored) { }
            }
            call.reject(e.getMessage() != null ? e.getMessage() : "Couldn't Save The Image");
        }
    }
}
