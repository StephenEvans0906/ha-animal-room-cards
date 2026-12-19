while pgrep -f batch2.sh >/dev/null; do sleep 20; done
./gen.sh /root/w/z1h/run/2026-12-18-R3/O/repro a11y-walk.js contrast.js contrast-r3.js focus-loss.js r3-graph.js r3-headings.js r3-regress.js r3-shell.js r3-undo-steal.js text-scale.js
./gen.sh /root/w/z1h/run/2026-12-18-R9/P-Q/repro autobackup.js back.js doubletap-app.js doubletap-card.js doubletap-confirm.js firstrun.js lifecycle-save.js lifecycle-sync.js q1-kept-sample-counts.js q1b-kept-sample-recount.js q1c-kept-sample-fixed.js q2-fixmain-overwrites-spare.js q3-blank-name-dropped.js q3b-blank-name-app.js recount-owed.js repair.js restore-signin.js tokens.js update.js
./gen.sh /root/w/z1h/run/2026-12-18-P/repro back.js doubletap-card.js lifecycle-save.js tokens.js
./gen.sh /root/w/z1h/run/2026-12-18-J/repro sweep.js
./gen.sh /root/w/z1h/run/2026-12-18-R3/J-K/repro sweep.js
./gen.sh /root/w/z1h/run/2026-12-18-R4/J-K/repro sweep.js
./gen.sh /root/w/z1h/run/2026-12-18-R3/J-K/new reg-loose.js
./gen.sh /root/w/z1h/run/2026-12-18-R4/J-K/new reg-loose.js
echo BATCH3DONE
