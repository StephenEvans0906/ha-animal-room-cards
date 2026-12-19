# N1R: re-check the N1 fixes

Test the latest commit on branch `counts-from-log`. Your N1 report, scripts and helpers are on `duet-reports`
(`reports/2026-12-18-N1/`). The fix brief with the supervisor's decisions is `docs/batch1-fixes.md` — judge against it,
not against the first spec where they differ (e.g. restore never deletes photos; the rising warning clears after a
later water change or after 30 days; any dose of the course's medicine counts; plants join per plant by `upd` and
same-name plants merge).

1. Re-run every N1 repro script (plants, photos, treatment, search) and give each N1 item a status: fixed, still
   broken, or changed as decided.
2. Try to break the new code: the photo data-URL check (other image types, huge base64, whitespace, uppercase), the
   one-transaction 13th photo, the unattached-photos Delete, plant merge on sync (three devices, a merge then a rename,
   a merge where one copy was removed), `names`/`ids` history after merges, the note parser on 20 more messy notes,
   search from-search Back, the general-entry inline editor, dashboard redraw at midnight.
3. Re-run the count stress runs (syncR, syncRL, leg2, syncL) — they must match R9.
4. Release blockers first. **If there are none, say so plainly.** This is meant to be the last round before this
   batch ships.
