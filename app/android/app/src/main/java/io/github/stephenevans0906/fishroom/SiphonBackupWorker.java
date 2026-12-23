package io.github.stephenevans0906.fishroom;

import android.content.Context;
import androidx.annotation.NonNull;
import androidx.work.Worker;
import androidx.work.WorkerParameters;
import org.json.JSONObject;

/** The nightly automatic backup (WorkManager, about 3 AM, also with Siphon closed): see SiphonBackupCore.run(). */
public class SiphonBackupWorker extends Worker {
    public SiphonBackupWorker(@NonNull Context context, @NonNull WorkerParameters params) { super(context, params); }

    @NonNull
    @Override
    public Result doWork() {
        JSONObject r = SiphonBackupCore.run(getApplicationContext(), "night", false);
        boolean ok = r.optBoolean("ok", false) || r.optBoolean("skipped", false);
        // a failed copy (Drive busy, no space) is tried again later the same night, twice at most; the failure is
        // already recorded, so the app shows it either way
        if (!ok && !r.has("access") && !r.has("exists") && getRunAttemptCount() < 2) return Result.retry();
        return Result.success();
    }
}
