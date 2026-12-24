# Shortcuts and assistants (branch claude/launch-shortcuts, tests 880-881)

One path for all of them: the native side leaves the widget's existing "open note" (`{shortcut: "wc" | "feed" | "test" | "today", tank?}`),
the app's `widgetTake` reads it on start / resume (iPhone: also at once through the `widgetOpen` event) and hands it to
`shortcutGo` (app.js) → `card.shortcutOpen(kind, tank)` (cards/animal-room-cards.js).

**Which tank:** the one named (Siri / Shortcuts can name one) → the only tank → the tank where that task is most overdue
today → otherwise the Log sheet opens with that task's button ready (you pick the tank, one tap). A paused tank shows the
paused note; a tank that's gone says "That Tank Is Gone Or Archived · Pick A Tank" and picks as above; an unknown kind or
an odd tank id is refused with a toast, never guessed at.

**Free vs Pro (the widget's rule):** opening a form is free, the same as tapping Log in the app; the save gives the usual
✅ toast with Undo. Logging *without opening Siphon* is Siphon Pro, exactly like the widget's two taps: only Siri's
"Mark Done" does that (iPhone), and it asks first ("Log 30% Water Change for Murder Bowl?"), then queues the row on the
widget's queue marked `from: "siri"`. Siphon logs it the next time it opens (or at once if it's running): one toast
"✅ Logged From Siri: …" with Undo. Free users hear "Logging from Siri comes with Siphon Pro…" and how to open the form.

## Android (try on the Pixel / Fold)
Long-press the Siphon icon:
1. **Log Water Change** → the most overdue tank's Water Change form (one tank: that one; none due: the Log sheet). Save → ✅ toast.
2. **Log Feeding**, **Log Water Test** → the same for those forms.
3. **What's Due Today** → Today.
4. Drag one shortcut to the home screen: it becomes its own icon and works the same.
5. With Siphon already open in the background, try a shortcut: it should jump to the form, not just resume.

Files: `SiphonShortcuts.java` (dynamic shortcuts via ShortcutManager, published in `MainActivity.onCreate`; dynamic so the
test build `app.siphon.tanks.test` works too), `ShortcutOpenActivity.java` (invisible, not exported, passes only the four
known kinds), `res/drawable/sc_*.xml` (adaptive icons from the widget icons), manifest entry. Compile-checked here with
javac against the Android 14 framework jar; not yet run on a phone (the APK workflow builds main only).

**Google Assistant App Actions: not done.** They need a static `shortcuts.xml` with `<capability>` entries (a fixed package
name, so a separate one for the test build), the App Actions test tool in Android Studio, and a Play Console review of the
capabilities before Assistant uses them; Google is also moving Assistant to Gemini, where App Actions coverage is shrinking.
Worth revisiting after the Play production launch. The long-press shortcuts already show in Android's app search and
"suggested shortcuts" because the app reports each use (`reportShortcutUsed`).

## iPhone (try on the iPhone, iOS 16+)
1. **Quick actions:** long-press the Siphon icon → Log Water Change / Log Feeding / Log Water Test / What's Due Today.
   Same results as Android. Works from a cold start and with Siphon in the background.
2. **Siri** (say these; also in the Shortcuts app under Siphon, no setup):
   - "Log a Water Change in Siphon" (also "Log a Feeding…", "Log a Water Test…") → opens Siphon on that form.
   - "What's due in Siphon" → Siri reads today's tasks ("3 things are due today: 30% Water Change for Murder Bowl, 9 days
     late; …"), without opening Siphon. Free.
   - "Mark the Water Change done in Siphon" (or Feeding) → Pro: Siri asks "Log … for …?", say yes; open Siphon: one
     "✅ Logged From Siri" toast with Undo, the entry dated today, logged once, and the widget shows it done right away.
     Free: Siri says it's a Siphon Pro feature. Water Test: Siri says it needs values and how to open the form.
   - "Open Today in Siphon" → Today.
   - In the Shortcuts app, Log A Task and Mark A Task Done have a Tank field (leave empty = most overdue).
3. **Lock Screen widget** (Customize Lock Screen → add widget → Siphon "Due Today"): circular ("3 Due" / ✓ Done),
   rectangular ("3 Due Today", next task, tank · "6d Late"), inline above the clock ("3 Due · Water Change"). A tap opens
   Today. It reads the same widget.json as the home screen widgets; a task logged on the widget or by Siri counts as done.

Files: `App/SiphonShortcuts.swift` (App Intents + AppShortcutsProvider, app target only; added to project.pbxproj by hand:
4 lines, so it won't fight other branches. Running `app/ios/scripts/project.rb` after the merge is fine too, it renumbers
everything), `App/SceneDelegate.swift` (quick actions; still no `openURLContexts`, so `.onOpenURL` keeps the widget links),
`App/Info.plist` (`UIApplicationShortcutItems`), `Shared/SiphonIntents.swift` (`Goto.shortcut`, `TankEntity` now iOS 16),
`Widgets/SiphonWidgets.swift` (`LockWidget`, in both the iOS 16 and 17 bundles). Interactive Lock Screen taps (iOS 17
buttons) were left out on purpose: the Lock Screen is glanceable, and logging there would skip the two-tap rule.

## Not changed, on purpose
- No new web file (no index.html edit, fewer merge conflicts): the handler lives in app.js and the card.
- The widget, reminders and Today code paths are untouched apart from one `else` (a shortcut note opens only its own place) and the
  toast's "From Siri" word.
- No direct Android logging from Assistant: there is no Pro-only "log without opening" on Android besides the widget.
