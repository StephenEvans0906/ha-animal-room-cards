while pgrep -f batch3.sh >/dev/null; do sleep 20; done
./gen.sh /root/w/z1h/run/2026-12-19-N1R/photos/repro p1-backup-photo-injects-html.js p10-data-url-check.js p11-thirteenth-photo-one-transaction.js p12-unattached-photos-delete.js p13-plant-photos-view-delete.js p14-export-wording-and-delete-taps.js p15-row-key-edge-cases.js p16-plant-label-escaping.js p17-restore-twice-at-once.js p1b-backup-photo-injects-html.js p2-full-storage-loses-oldest.js p2b-full-storage-keeps-oldest.js p3-import-drops-phone-photos.js p4-row-photo-key-drifts.js p4b-row-photo-key-drifts.js p5-rename-and-shared-keys.js p5b-rename-and-shared-keys.js p6-plant-photos-never-shown.js p7-viewer-back-escape-focus.js p7b-viewer-back-escape-focus.js p8-resize-limit-race.js p8b-resize-limit-race.js p9-clean-checks.js 
./gen.sh /root/w/z1h/run/2026-12-19-N1R/plants/repro crud.js mig.js noreview.js sync.js perf.js
./gen.sh /root/w/z1h/run/2026-12-19-N1R/plants/repro2 parse.js parse-month.js parse-extra.js parse-old.js more.js m6.js notes20.js sync3.js probe.js perfsave.js
./gen.sh /root/w/z1h/run/2026-12-19-N1R/search/repro s10_archived_combo.js s11_cap.js s12_open_focus.js s13_keystroke_parts.js s14_general_editor.js s15_fold.js s16_plant_photo_view.js s17_back_viewer.js s18_money_and_gone.js s19_money_all_sales.js s1_search.js s20_showmore.js s2_perf.js s3_open_cost.js s4_combo_dump.js s5_buttons.js s6_plant_photo.js s7_css.js s8_photo_attr.js s9_hall_log.js 
./tr.sh
(cd /root/w/z1h/run/2026-12-19-N1R/treatment/repro && TZ=America/Phoenix BOOT=app REPO=/root/w/zw2 NODE_PATH=/root/w/zw2/node_modules timeout 600 node smoke.js > out/smoke_app_Phoenix.stdout 2>&1; echo "smoke exit=$?" >> /root/w/z1h/out/runlog.txt)
./gen.sh /root/w/z1h/run/2026-12-19-W1/first-hour/repro walk1.js walk2.js walk3.js walk4.js explore1.js
./gen.sh /root/w/z1h/run/2026-12-19-W1/week/repro week.js extra.js blankwc.js midnight.js
./gen.sh /root/w/z1h/run/2026-12-19-W1/upgrade/repro a_make82.js b_upgrade.js c_extra.js
./gen.sh /root/w/z1h/run/2026-12-19-W1/search/repro room.js s1_queries.js s2_open_back.js s3_edit_delete.js s4_words.js s5_browse.js s6_more.js s7_edit_breaks_move.js s8_edit_move_half.js s9_notes_fields.js
echo BATCH4DONE
