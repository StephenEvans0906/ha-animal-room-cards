# Help Entry Draft: Report A Problem (For The Website Chat)

Written by the problem-reports job (2026-12-23). Paste the HTML block into `site/help/index.html` under
`<h2 id="contact">Contact</h2>` (same `details.faq` markup as the other entries), and the privacy line into
`site/privacy.html` next to the Send Feedback item. Plain answers for the website's help chat are at the end.

## For `site/help/index.html`

```html
<details class="faq">
  <summary>Something Went Wrong. How Do I Tell You?</summary>
  <div>
    <p>Open <span class="ui">⚙️ Backup &amp; Phone Data</span> → <span class="ui">🐞 Report A Problem</span>. Say what happened if you like (it's optional), check the report, then tap <span class="ui">✉️ Email The Report</span>, <span class="ui">📤 Share…</span> or <span class="ui">📋 Copy Details</span>.</p>
    <p>The report has your build number, Android version, phone model and the errors Siphon noticed on your phone. It never has your tank names, notes, livestock or test values: those are taken out before anything is kept. What you type under What Happened is sent as you wrote it. You see exactly what will be sent, and nothing leaves your phone until you send it yourself.</p>
  </div>
</details>
<details class="faq">
  <summary>Siphon Said It Closed Unexpectedly. What Now?</summary>
  <div>
    <p>If Siphon stopped while you were using it, the next time you open it you'll see <span class="ui">Siphon Closed Unexpectedly Last Time · Report It?</span> once. Tap <span class="ui">Report</span> to send the details, or just carry on: your data is saved as you go. It doesn't ask again for the same crash.</p>
  </div>
</details>
<details class="faq">
  <summary>Does Siphon Collect Crash Reports Or Analytics?</summary>
  <div>
    <p>No. Siphon has no analytics and sends nothing by itself. The problem log stays on your phone (the last 200 problems), isn't part of any backup, and goes only where you send it. To empty it: <span class="ui">⚙️ Backup &amp; Phone Data</span> → <span class="ui">🗑️ Clear Problem Log</span> (tap twice).</p>
  </div>
</details>
```

## For `site/privacy.html` (one more `<li>`, after Send Feedback)

```html
<li>Report A Problem keeps a short log of errors on your phone (the last 200: when, the build, Android version, phone model and what went wrong in the app's code; never your tank names, notes, livestock or values). It is never sent by itself and isn't in any backup. If you tap Report A Problem, you see the whole report first, and it goes only through your own email app or the app you share it to. You can clear the log in Backup &amp; Phone Data.</li>
```

## Plain Answers For The Help Chat

- **How do I report a bug?** Backup & Phone Data → 🐞 Report A Problem. Add a line about what happened (optional),
  then Email The Report, Share…, or Copy Details. You see the whole report before it goes.
- **What's in a report?** Build number, Android version, phone model, and the last errors Siphon noticed (time, what
  failed, where in the code). No tank names, notes, livestock or values.
- **Does Siphon send crash reports automatically?** No. Nothing is ever sent unless you send it. After a crash Siphon
  asks once, with a toast, whether you want to report it.
- **Can I delete the log?** Yes: Backup & Phone Data → 🗑️ Clear Problem Log, tap twice. Uninstalling also removes it.
- **Is the log in my backups?** No. Backups hold your tanks and log only; Android's own backup leaves the problem log
  out too.
- **Is it part of Siphon Pro?** No, Report A Problem is free for everyone.
- **Where does it go?** To siphon.app.help@gmail.com when you use Email The Report; anywhere you choose with Share.
