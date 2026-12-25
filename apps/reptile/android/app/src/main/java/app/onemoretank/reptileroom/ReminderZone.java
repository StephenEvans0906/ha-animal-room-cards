package app.onemoretank.reptileroom;

import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Locale;
import java.util.TimeZone;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Travel (plain Java, so it runs off the phone in test1930): a daily reminder keeps the person's clock time when the phone
 * changes time zone. The app saves each reminder with its clock time in extra.wall ("2026-12-26T08:00"); after a zone
 * change ReminderZoneReceiver asks moved() for the new instant. Kept identical in Corkbark and Leaflitter (only the
 * package line differs).
 */
final class ReminderZone {
    private ReminderZone() {}

    /** @capacitor/local-notifications' date format for schedule.at (always UTC) */
    static final String JS_DATE = "yyyy-MM-dd'T'HH:mm:ss.SSS'Z'";
    private static final Pattern WALL = Pattern.compile("^(\\d{4})-(\\d{2})-(\\d{2})T(\\d{2}):(\\d{2})$");

    /** the instant of a clock time ("YYYY-MM-DDTHH:MM") in a zone; 0 when it can't be read */
    static long wallAt(String wall, TimeZone tz) {
        if (wall == null || tz == null) return 0;
        Matcher m = WALL.matcher(wall);
        if (!m.matches()) return 0;
        int h = Integer.parseInt(m.group(4)), min = Integer.parseInt(m.group(5));
        if (h > 23 || min > 59) return 0;
        Calendar c = Calendar.getInstance(tz, Locale.US);
        c.clear();
        // lenient: a clock time skipped by a spring daylight-saving change comes an hour later
        c.set(Integer.parseInt(m.group(1)), Integer.parseInt(m.group(2)) - 1, Integer.parseInt(m.group(3)), h, min, 0);
        return c.getTimeInMillis();
    }

    /**
     * The reminder's new instant after a zone (or clock) change: its clock time where the phone is now. Unchanged when it
     * has no readable clock time or has already gone off; -1 when that clock time has already passed here (it is
     * dropped, and the app plans the days again when it opens).
     */
    static long moved(String wall, long oldAt, long now, TimeZone tz) {
        if (oldAt <= now) return oldAt;
        long at = wallAt(wall, tz);
        if (at <= 0) return oldAt;
        return at <= now ? -1 : at;
    }

    static long parseIso(String s) {
        if (s == null || s.isEmpty()) return 0;
        try { return utc().parse(s).getTime(); } catch (Exception e) { return 0; }
    }

    static String iso(long ms) { return utc().format(new java.util.Date(ms)); }

    private static SimpleDateFormat utc() {
        SimpleDateFormat f = new SimpleDateFormat(JS_DATE, Locale.US);
        f.setTimeZone(TimeZone.getTimeZone("UTC"));
        return f;
    }
}
