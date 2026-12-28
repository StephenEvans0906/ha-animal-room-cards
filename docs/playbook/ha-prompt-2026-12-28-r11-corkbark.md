# For the Home Assistant chat: `script.reptile_update`, R11 correction (28 Dec 2026)

Paste this into the Home Assistant chat **after** the R9 prompt (docs/playbook/ha-prompt-2026-12-27-r9-corkbark.md). The
apps' copy of the script and its test: `app/www/reptilelogic.js`, `test/test3645.js` (branch `claude/r11-corkbark`).
Nothing here renames or removes a script, list or field.

---

Please update `script.reptile_update` (Reptile Room). Read it first and show me the part you'll change. Use the config
tools, never edit `.storage`.

- Gear rows: the 60-character limit on a gear piece's name applies only when the name changed (it differs from the name
  of the stored row it is compared with). A piece saved earlier with a longer name must still take a change to only its
  Every, Last, kind or note; the name is kept exactly as stored. A new or renamed piece over 60 is still refused with
  "Gear: A Name Can Be Up To 60 Characters".

Then run `script.reptile_update` once with an Every-only change on a gear piece whose name is over 60 and tell me it
saved, and once with a new 61-character name and tell me it was refused.
