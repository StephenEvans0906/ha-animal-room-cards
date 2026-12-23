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
 * With mime "application/pdf" (the Tank Journal's "Save PDF") it puts the file in Downloads/Siphon instead.
 */
@CapacitorPlugin(name = "SiphonPhotos")
public class SiphonPhotosPlugin extends Plugin {
    @PluginMethod
    public void save(PluginCall call) {
        String data = call.getString("data");
        String name = call.getString("name", "siphon-tank.png");
        boolean pdf = "application/pdf".equals(call.getString("mime", "image/png"));
        if (data == null || data.isEmpty()) {
            call.reject("The Image Came Out Empty");
            return;
        }
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            call.reject(pdf ? "Saving files needs Android 10 or newer. Use Share instead" : "Saving to photos needs Android 10 or newer. Use Share instead");
            return;
        }
        Uri uri = null;
        ContentResolver resolver = getContext().getContentResolver();
        try {
            byte[] bytes = Base64.decode(data, Base64.DEFAULT);
            ContentValues v = new ContentValues();
            v.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
            v.put(MediaStore.MediaColumns.MIME_TYPE, pdf ? "application/pdf" : "image/png");
            if (pdf) v.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/Siphon");
            else v.put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/Siphon");
            v.put(MediaStore.MediaColumns.IS_PENDING, 1);
            uri = resolver.insert(pdf ? MediaStore.Downloads.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY) : MediaStore.Images.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY), v);
            if (uri == null) throw new Exception(pdf ? "Downloads Didn't Take The File" : "Photos Didn't Take The File");
            try (OutputStream out = resolver.openOutputStream(uri)) {
                if (out == null) throw new Exception(pdf ? "Downloads Didn't Take The File" : "Photos Didn't Take The File");
                out.write(bytes);
            }
            ContentValues done = new ContentValues();
            done.put(MediaStore.MediaColumns.IS_PENDING, 0);
            resolver.update(uri, done, null, null);
            call.resolve(new JSObject().put("uri", uri.toString()));
        } catch (Exception e) {
            if (uri != null) {
                try { resolver.delete(uri, null, null); } catch (Exception ignored) { }
            }
            call.reject(e.getMessage() != null ? e.getMessage() : pdf ? "Couldn't Save The PDF" : "Couldn't Save The Image");
        }
    }
}
