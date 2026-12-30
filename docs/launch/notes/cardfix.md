# Reptiles dashboard card fix (Dec 30 2026): commits to fold into the next-update coverage files

Stephen's phone showed a blank Reptiles dashboard (Corkbark card, layout: app) and Home Assistant logged
"Cannot read properties of undefined (reading 'todo.reptiles')". Each line: short sha · app(s) · one plain-English line.
Not yet in any coverage file.

- 3bab701a · Reptiles dashboard card · Hotfix on branch card-hotfix (from 9e984c2e, the pinned dashboard build): the Corkbark card no longer goes blank or logs an error when Home Assistant redraws the page.
- 833a9138 · Reptiles dashboard card · The same fix on main, with test5920.
