package io.github.stephenevans0906.fishroom;

import android.content.Context;
import android.content.pm.PackageInfo;
import java.io.File;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;
import org.json.JSONObject;

/**
 * Problem reports without tracking: when the Java side crashes, a small note is written to files/problems/crash.json
 * (time, build, the exception type, a short message and the code locations), then Android's own handler runs as before.
 * Nothing is sent anywhere: the app reads the note on its next start (SiphonProblemsPlugin.takeCrash), scrubs it
 * and keeps it in the on-phone problem log, which the person can choose to send from Phone Data → Report A Problem.
 */
public final class SiphonCrash {
    static final String DIR = "problems";
    static final String FILE = "crash.json";
    private static volatile boolean installed = false;

    private SiphonCrash() { }

    static File file(Context ctx) { return new File(new File(ctx.getFilesDir(), DIR), FILE); }

    static synchronized void install(Context ctx) {
        if (installed) return;
        installed = true;
        final Context app = ctx.getApplicationContext() != null ? ctx.getApplicationContext() : ctx;
        final Thread.UncaughtExceptionHandler before = Thread.getDefaultUncaughtExceptionHandler();
        Thread.setDefaultUncaughtExceptionHandler((thread, error) -> {
            try { write(app, thread, error); } catch (Throwable ignored) { }
            if (before != null) before.uncaughtException(thread, error);
            else { android.os.Process.killProcess(android.os.Process.myPid()); System.exit(10); }
        });
    }

    private static String frames(Throwable t, int max) {
        StringBuilder sb = new StringBuilder();
        StackTraceElement[] st = t.getStackTrace();
        for (int i = 0; i < st.length && i < max; i++) {
            StackTraceElement e = st[i];
            sb.append("at ").append(e.getClassName()).append('.').append(e.getMethodName())
                .append('(').append(e.getFileName() == null ? "Unknown" : e.getFileName());
            if (e.getLineNumber() > 0) sb.append(':').append(e.getLineNumber());
            sb.append(")\n");
        }
        return sb.toString();
    }

    private static String cut(String s, int max) {
        if (s == null) return "";
        return s.length() > max ? s.substring(0, max) : s;
    }

    static void write(Context ctx, Thread thread, Throwable error) throws Exception {
        JSONObject j = new JSONObject();
        j.put("t", System.currentTimeMillis());
        j.put("thread", thread != null && thread == android.os.Looper.getMainLooper().getThread() ? "main" : "background");
        j.put("type", error.getClass().getName());
        j.put("msg", cut(error.getMessage(), 300));
        j.put("stack", frames(error, 12));
        Throwable root = error.getCause();
        int depth = 0;
        while (root != null && root.getCause() != null && root.getCause() != root && depth++ < 8) root = root.getCause();
        if (root != null) j.put("cause", root.getClass().getName() + ": " + cut(root.getMessage(), 200) + "\n" + frames(root, 6));
        try {
            PackageInfo p = ctx.getPackageManager().getPackageInfo(ctx.getPackageName(), 0);
            j.put("version", p.versionName == null ? "" : p.versionName);
        } catch (Throwable ignored) { }
        File dir = new File(ctx.getFilesDir(), DIR);
        if (!dir.exists() && !dir.mkdirs()) return;
        File tmp = new File(dir, FILE + ".new");
        try (FileOutputStream out = new FileOutputStream(tmp)) {
            out.write(j.toString().getBytes(StandardCharsets.UTF_8));
            out.getFD().sync();
        }
        File dest = new File(dir, FILE);
        if (!tmp.renameTo(dest)) { dest.delete(); tmp.renameTo(dest); }
    }
}
