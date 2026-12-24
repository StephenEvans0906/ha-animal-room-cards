package io.github.stephenevans0906.fishroom;

import java.util.Calendar;
import java.util.TimeZone;

/**
 * Reminder times worked out on the phone, in its own time zone (plain Java, no Android, so test870 runs it off the phone).
 *
 * The plan keeps each day as a date and the person's reminder time ("2026-12-26", "09:00"), plus an "at" (milliseconds)
 * the app worked out in the time zone it names ("zone"). JavaScript's local Date already gets daylight saving right
 * (Arizona has none), so "at" stands while the phone stays in that zone. After a trip across zones (or a zone changed in
 * Settings) that instant would be the old zone's 9:00 AM, so the date and time are read again in the zone the phone
 * has now, until the app opens and sends a new plan.
 */
public final class ReminderClock {
    private ReminderClock() {}

    /** Quiet night (docs/launch/reminders.md): a 2-hour snooze that would come at 10 PM or later, or before 7 AM, waits
     *  for the next day's reminder time instead of waking anyone. */
    static final int NIGHT_FROM = 22, NIGHT_TO = 7;
    static final long LATER_MS = 2 * 60 * 60 * 1000L;

    /** "HH:MM" → {hh, mm}, or null when it isn't a time. */
    static int[] hm(String t) {
        if (t == null || t.length() < 5 || t.charAt(2) != ':') return null;
        try {
            int h = Integer.parseInt(t.substring(0, 2)), m = Integer.parseInt(t.substring(3, 5));
            return h >= 0 && h < 24 && m >= 0 && m < 60 ? new int[] { h, m } : null;
        } catch (Exception e) { return null; }
    }

    /** A day's reminder in this time zone: the date ("yyyy-MM-dd") at the time ("HH:MM"); 0 when either is unreadable. */
    static long localAt(String date, String time, TimeZone tz) {
        int[] t = hm(time);
        if (t == null || date == null || date.length() != 10) return 0;
        try {
            int y = Integer.parseInt(date.substring(0, 4)), mo = Integer.parseInt(date.substring(5, 7)), d = Integer.parseInt(date.substring(8, 10));
            Calendar c = Calendar.getInstance(tz);
            c.clear();
            c.set(y, mo - 1, d, t[0], t[1], 0);
            return c.getTimeInMillis();
        } catch (Exception e) { return 0; }
    }

    /** When a day's reminder posts. The app worked "at" out in the zone it names ("zone", e.g. "America/Phoenix"): while
     *  the phone is still in that zone it stands; in another zone (a trip, or the zone changed in Settings) it is the
     *  date at the plan's time read in the zone the phone has now. A plan without a zone (older app) keeps "at". */
    static long dayAt(String date, String time, long sentAt, String zone, TimeZone tz) {
        if (zone == null || zone.isEmpty() || zone.equals(tz.getID())) return sentAt;
        long at = localAt(date, time, tz);
        return at > 0 ? at : sentAt;
    }

    /** A snooze: "later" is 2 hours from now unless that lands in the quiet night (then tomorrow's reminder time);
     *  "tomorrow" is tomorrow at the reminder time (9:00 AM when unset). */
    static long snoozeAt(String time, String when, long now, TimeZone tz) {
        if (!"tomorrow".equals(when)) {
            long at = now + LATER_MS;
            if (!night(at, now, tz)) return at;
        }
        int[] t = hm(time);
        if (t == null) t = new int[] { 9, 0 };
        Calendar c = Calendar.getInstance(tz);
        c.setTimeInMillis(now);
        // (just after midnight, "tomorrow" for a 2-hour snooze in the night is still today's reminder time, if it's ahead)
        if (!"tomorrow".equals(when) && c.get(Calendar.HOUR_OF_DAY) < NIGHT_TO) {
            Calendar s = (Calendar) c.clone();
            s.set(Calendar.HOUR_OF_DAY, t[0]); s.set(Calendar.MINUTE, t[1]); s.set(Calendar.SECOND, 0); s.set(Calendar.MILLISECOND, 0);
            if (s.getTimeInMillis() > now + LATER_MS) return s.getTimeInMillis();
        }
        c.add(Calendar.DAY_OF_YEAR, 1);
        c.set(Calendar.HOUR_OF_DAY, t[0]); c.set(Calendar.MINUTE, t[1]); c.set(Calendar.SECOND, 0); c.set(Calendar.MILLISECOND, 0);
        return c.getTimeInMillis();
    }

    /** At or after 10 PM, before 7 AM, or on a later day than now. */
    static boolean night(long at, long now, TimeZone tz) {
        Calendar a = Calendar.getInstance(tz), n = Calendar.getInstance(tz);
        a.setTimeInMillis(at); n.setTimeInMillis(now);
        int h = a.get(Calendar.HOUR_OF_DAY);
        boolean otherDay = a.get(Calendar.YEAR) != n.get(Calendar.YEAR) || a.get(Calendar.DAY_OF_YEAR) != n.get(Calendar.DAY_OF_YEAR);
        return h >= NIGHT_FROM || h < NIGHT_TO || otherDay;
    }
}
