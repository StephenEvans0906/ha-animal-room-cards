// Fish Room app: step 2 screen (phone database + import from a Home Assistant backup).
(function () {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many || one + "s"}`;
  const when = (iso) => { if (!iso) return ""; const d = new Date(iso); return isNaN(d) ? "" : d.toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }); };

  const store = new FishStore.Store(FishStore.defaultBackend(window));
  let pending = null;

  function say(text, kind = "ok") {
    const m = $("msg");
    m.textContent = text; m.className = `msg ${kind}`;
    m.scrollIntoView({ block: "nearest" });
  }

  function render() {
    const c = store.counts();
    $("c_tanks").textContent = c.tanks; $("c_log").textContent = c.log; $("c_sup").textContent = c.supplies;
    if (store.isEmpty()) $("c_detail").textContent = "Nothing here yet. Import a backup below.";
    else {
      const bits = [`${c.activeTanks} active, ${c.archivedTanks} archived`, plural(c.deleted, "deletion marker")];
      if (store.meta.importedAt) bits.push(`imported ${when(store.meta.importedAt)}`);
      if (store.meta.backupExported) bits.push(`backup made ${when(store.meta.backupExported)}`);
      $("c_detail").textContent = bits.join(" · ");
    }
    if (store.problems.length) say(`⚠️ Some saved data was damaged and the spare copy was used: ${store.problems.join(", ")}`, "warn");
    const tanks = store.records("tanks").map((r) => r.data).filter((t) => !t.archived)
      .sort((a, b) => (a.order ?? 99) - (b.order ?? 99) || String(a.name).localeCompare(String(b.name)));
    $("tankcard").classList.toggle("hidden", !tanks.length);
    $("tanklist").innerHTML = tanks.map((t) => `<li><span>${esc(t.name)}${t.planned ? " <span class=\"muted\">(planned)</span>" : ""}</span><span class="muted">${esc(t.size || "")}</span></li>`).join("");
  }

  function showPreview(parsed) {
    pending = parsed;
    const c = parsed.counts;
    $("p_tanks").textContent = c.tanks; $("p_log").textContent = c.log; $("p_sup").textContent = c.supplies;
    const bits = [`${c.activeTanks} active, ${c.archivedTanks} archived`];
    if (parsed.exported) bits.push(`made ${when(parsed.exported)}`);
    if (parsed.skipped.length) bits.push(`${plural(parsed.skipped.length, "record")} skipped (damaged or duplicate)`);
    if (!store.isEmpty()) bits.push("this replaces what's on the phone now");
    $("p_detail").textContent = bits.join(" · ");
    $("pgo").textContent = store.isEmpty() ? "Import" : "Replace Phone Data";
    $("preview").classList.remove("hidden");
    $("preview").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function check(text) {
    const parsed = FishStore.parseBackup(text);
    if (!parsed.ok) { pending = null; $("preview").classList.add("hidden"); say(`⚠️ ${parsed.error}`, "bad"); return; }
    $("msg").className = "msg hidden";
    showPreview(parsed);
  }

  $("file").addEventListener("change", (e) => {
    const f = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!f) return;
    const rd = new FileReader();
    rd.onload = () => check(rd.result);
    rd.onerror = () => say("⚠️ Couldn't read that file.", "bad");
    rd.readAsText(f);
  });
  $("pasteopen").addEventListener("click", () => { $("pastebox").classList.remove("hidden"); $("pastetext").focus(); });
  $("pastecancel").addEventListener("click", () => { $("pastebox").classList.add("hidden"); $("pastetext").value = ""; });
  $("pastego").addEventListener("click", () => {
    const t = $("pastetext").value.trim();
    if (!t) { say("⚠️ Paste the backup first.", "bad"); return; }
    check(t);
  });
  $("pcancel").addEventListener("click", () => { pending = null; $("preview").classList.add("hidden"); say("Import cancelled. Nothing changed.", "ok"); });
  $("pgo").addEventListener("click", async () => {
    if (!pending) return;
    $("pgo").disabled = true;
    try {
      const c = await store.importBackup(pending);
      await store.load();
      pending = null;
      $("preview").classList.add("hidden"); $("pastebox").classList.add("hidden"); $("pastetext").value = "";
      render();
      say(`✅ Imported ${plural(c.tanks, "tank")}, ${plural(c.log, "log entry", "log entries")} and ${plural(c.supplies, "supply", "supplies")}.`, "ok");
    } catch (e) {
      say(`⚠️ Import didn't finish: ${e.message || e}. Try again; until then the phone data may be only partly replaced.`, "bad");
    }
    $("pgo").disabled = false;
  });

  $("storage").textContent = store.backend.label;
  fetch("build.json").then((r) => r.json()).then((b) => { $("build").textContent = `Build ${b.number} · ${String(b.commit).slice(0, 7)} · ${b.date}`; }).catch(() => {});
  store.load().then(render).catch((e) => say(`⚠️ Couldn't open the phone data: ${e.message || e}`, "bad"));
})();
