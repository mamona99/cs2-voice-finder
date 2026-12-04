(() => {
  "use strict";

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ESC[c]);
  const icon = (n, cls = "") => `<svg class="ico ${cls}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");

  const I = window.VF_I18N;
  const t = I.t;
  const tn = (k, n, p) => I.tn(k, n, p);
  // Formate hängen an der Sprache, daher bei jedem Aufruf neu
  const pct = (v) => new Intl.NumberFormat(I.locale, { style: "percent", maximumFractionDigits: 0 }).format(v);
  const num = (v) => v.toLocaleString(I.locale);
  // Anzeige wie im Spiel (spec_player zählt ab 1), Bitmaske bleibt 2^Slot mit Slot ab 0
  const nr = (slots) => [].concat(slots).map((s) => s + 1).join(", ");
  const dateFmt = (d) => new Intl.DateTimeFormat(I.locale, { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(d);
  const ago = (s) => {
    const rtf = new Intl.RelativeTimeFormat(I.locale, { numeric: "auto" });
    if (s < 60) return rtf.format(0, "second");
    if (s < 3600) return rtf.format(-Math.round(s / 60), "minute");
    if (s < 86400) return rtf.format(-Math.round(s / 3600), "hour");
    return rtf.format(-Math.round(s / 86400), "day");
  };
  // Fehler kommen als {code, detail, dir, name} (Python oder JS) und werden erst beim Anzeigen übersetzt
  const errText = (e) => {
    if (!e) return t("err.unknown");
    if (typeof e === "string") return e;
    if (e.code && I.has(`err.${e.code}`)) return t(`err.${e.code}`, { detail: e.detail || "", dir: e.dir || "", name: e.name || "" });
    return e.message || t("err.unknown");
  };

  const state = {
    settings: {}, recent: [], steamAccounts: 0, view: "empty", current: null, busy: false,
    unmuter: false, latest: null, unmuting: null, lastError: null, repick: null,
    spec: null, // { key, res }: Team-Tasten in vf_demo.cfg, zuletzt für diese Demo + dieses "Ich" geschrieben
    binds: null, // Demo-Tasten aus Python (voicefinder/binds.py): keys, seek_s, start_tick, normal
  };

  const firstName = (raw) => String(raw || "").split(",")[0].trim();
  let api = null;
  const main = $("#main");

  const prettyMap = (m) => {
    const base = String(m || "").split("/").pop();
    const n = base.replace(/^(de|cs|ar|dz|gd)_/i, "");
    return n ? n.charAt(0).toUpperCase() + n.slice(1) : base || t("map.unknown");
  };

  // ------------------------------------------------------------------ Ansichten
  function showEmpty({ refresh = true } = {}) {
    state.view = "empty";
    state.current = null;
    const l = state.latest;
    main.innerHTML = `
      <section class="drop shell">
        <div class="core">
          <div class="drop-inner">
            <div class="drop-mark">${icon("tray-arrow-down")}</div>
            <h1>${t("empty.title")}</h1>
            <p>${t("empty.text")}</p>
            <div class="drop-actions">
              ${l ? `<button type="button" class="btn-primary" data-act="latest">
                <span class="btn-label">${t("empty.latest")}</span>
                <span class="btn-icon" data-ico>${icon("tray-arrow-down")}</span>
              </button>` : ""}
              <button type="button" class="btn-secondary" data-act="pick">${icon("folder-open")}${t("empty.pick")}</button>
            </div>
            ${l ? `<p class="latest-file" title="${esc(l.path)}">${t("empty.latest_file", { file: `<span class="mono">${esc(l.file)}</span>`, ago: esc(ago(l.age_s)) })}</p>` : ""}
            ${state.settings.demo_dir
              ? `<p class="drop-path">${t("empty.dir")}<br><span class="mono">${esc(state.settings.demo_dir)}</span></p>`
              : `<p class="drop-path">${t("empty.no_dir")}</p>`}
          </div>
        </div>
      </section>`;
    markRecent();
    if (refresh && api?.latest_download) {
      // Download-Ordner kann sich seit dem Start geändert haben
      api.latest_download().then((nl) => {
        const changed = (nl?.path || "") !== (state.latest?.path || "");
        state.latest = nl || null;
        if (changed && state.view === "empty") showEmpty({ refresh: false });
      }).catch(() => {});
    }
  }

  function showLoading(path) {
    state.view = "loading";
    const file = String(path).split(/[\\/]/).pop();
    const packed = /\.(zst|gz|bz2|zip)$/i.test(file);
    main.innerHTML = `
      <section class="loading" aria-busy="true">
        <p class="loading-title">${t(packed ? "loading.unpack" : "loading.read")}<span class="mono">${esc(file)}</span></p>
        <div class="skel skel-title"></div>
        <div class="skel skel-command"></div>
        <div class="skel skel-strip"></div>
      </section>`;
  }

  function showResult(r, { animate = true } = {}) {
    state.view = "result";
    state.current = r;
    const startUnmute = !state.unmuting && wantsUnmute(r);
    if (startUnmute) state.unmuting = r.path;

    const opp = r.players.filter((p) => p.side === "opp");
    const bySlot = new Map();
    r.players.forEach((p) => p.slots.forEach((s) => bySlot.set(s, p)));
    const lastSlot = Math.max(9, r.max_slot);
    const oppOrder = new Map(opp.map((p, i) => [p.steamid, i]));

    const cells = [];
    for (let s = 0; s <= lastSlot; s++) {
      const p = bySlot.get(s);
      const cls = !p ? "is-empty" : p.side === "opp" ? "is-opp" : p.side === "me" ? "is-me" : "";
      const label = !p ? t("slot.free", { s: s + 1 }) : t(p.side === "opp" ? "slot.opp" : p.side === "me" ? "slot.me" : "slot.mate", { s: s + 1, name: p.name });
      const d = p && p.side === "opp" ? oppOrder.get(p.steamid) * 55 : 0;
      cells.push(`
        <div class="cell ${cls}" style="--d:${d}ms" title="${esc(label)}" aria-label="${esc(label)}" ${p ? `data-sid="${esc(p.steamid)}"` : ""}>
          <span class="cell-slot">${t("slot")} ${s + 1}</span>
          <span class="cell-val">${num(2 ** s)}</span>
          <span class="cell-tag">${p && p.side === "me" ? t("cell.me") : ""}</span>
        </div>`);
    }

    const terms = opp.flatMap((p) => p.slots.map((s) => 2 ** s)).sort((a, b) => a - b);
    const value = r.opponents.value;
    const eq = terms.length
      ? terms.map((v) => `<span class="t">${v}</span>`).join(`<span>+</span>`) + `<span>=</span><span class="sum">${value}</span>`
      : `<span>${t("eq.none")}</span>`;

    const oppVoiceTotal = opp.reduce((a, p) => a + p.voice_share, 0) || 1;
    const shares = opp.map((p) => p.voice_share / oppVoiceTotal);
    const maxShare = Math.max(...shares, 0.0001);
    const rows = opp.map((p, i) => {
      const share = shares[i];
      const voice = p.has_voice
        ? `<span class="voice-bar ${share === maxShare ? "is-top" : ""}" style="--w:${(share / maxShare).toFixed(3)};--d:${120 + i * 60}ms"></span><span class="voice-pct">${pct(share)}</span>`
        : `<span class="voice-none">${t("voice.none")}</span>`;
      const note = p.slot_changed ? `<span class="player-note">${t("player.reconnect")}</span>` : "";
      return `
        <li class="player" data-sid="${esc(p.steamid)}" tabindex="0">
          <span class="player-slot">${t("slot")} ${nr(p.slots)}</span>
          <span class="player-name">${esc(p.name)}${note}</span>
          <span class="player-val">${p.value}</span>
          <span class="voice">${voice}</span>
        </li>`;
    }).join("");

    const notice = !r.has_voice
      ? `<div class="notice">${icon("warning-circle")}<span>${t("notice.novoice")}</span></div>`
      : "";

    main.innerHTML = `
      <article class="result ${animate && !reduceMotion.matches ? "is-pre" : ""}">
        <header class="result-head">
          <div>
            <h1 class="map-name">${esc(prettyMap(r.map))}</h1>
            <div class="meta">
              <span class="mono">${esc(r.map)}</span>
              <span>${esc(r.file)}</span>
              <span>${tn("rounds", r.rounds)}</span>
              ${r.is_faceit ? "<span>FACEIT</span>" : ""}
            </div>
          </div>
          <button type="button" class="btn-secondary" data-act="new">${icon("arrow-counter-clockwise")}${t("result.new")}</button>
        </header>

        <section class="command shell" aria-label="${esc(t("cmd.aria"))}">
          <div class="core">
            ${allBlock(r)}
            ${playBlock(r)}
            <div class="cmd-block">
              <p class="command-label">${t("cmd.opp_label")}</p>
              <div class="command-row">
                <code class="command-text" id="cmdText">
                  <span class="line">tv_listen_voice_indices <span class="num reveal-num">${r.opponents.value}</span>;</span>
                  <span class="line">tv_listen_voice_indices_h <span class="num reveal-num">${r.opponents.value_h}</span></span>
                </code>
                ${allCommand(r)
                  ? `<button type="button" class="btn-secondary" data-act="copy">
                      <span data-ico>${icon("copy")}</span><span class="btn-label">${t("play.copy")}</span>
                    </button>`
                  : `<button type="button" class="btn-primary" data-act="copy">
                      <span class="btn-label">${t("cmd.copy")}</span>
                      <span class="btn-icon" data-ico>${icon("copy")}</span>
                    </button>`}
              </div>
            </div>
            <p class="command-hint">${t("cmd.hint")}</p>
          </div>
        </section>

        ${notice}

        <section class="section" aria-labelledby="stripTitle">
          <div class="section-title">
            <h2 id="stripTitle">${t("strip.title", { value })}</h2>
            <span class="aside">${t("strip.aside")}</span>
          </div>
          <div class="strip" style="--n:${Math.min(lastSlot + 1, 16)}">${cells.join("")}</div>
          <div class="equation" aria-label="${esc(t("strip.aria"))}">${eq}</div>
        </section>

        <section class="section" aria-labelledby="oppTitle">
          <div class="section-title">
            <h2 id="oppTitle">${t("opp.title")}</h2>
            <span class="aside">${t("opp.aside")}</span>
          </div>
          <div>
            <div class="players-head" aria-hidden="true"><span>${t("slot")}</span><span>${t("opp.head_name")}</span><span>${t("opp.head_value")}</span><span>${t("opp.head_voice")}</span></div>
            <ul class="players">${rows}</ul>
          </div>
        </section>

        <p class="whoami">${t("whoami", { name: esc(r.me.name), method: t(`method.${r.me.method}`) === `method.${r.me.method}` ? t("method.other") : t(`method.${r.me.method}`) })} <button type="button" data-act="notme">${t("whoami.notme")}</button></p>
      </article>`;

    if (animate && !reduceMotion.matches) {
      requestAnimationFrame(() => requestAnimationFrame(() => $(".result", main)?.classList.remove("is-pre")));
    }
    markRecent();
    updateProfile();
    if (startUnmute) runUnmute(r.path);
    syncSpec(r);
  }

  // Team-Tasten in vf_demo.cfg auf die Teams der geöffneten Demo stellen (Slots sind je Demo anders)
  const specKey = (r) => `${r.path}|${r.me?.steamid}`;

  async function syncSpec(r) {
    if (!api?.write_spec || !r.playdemo || r.exists === false) return;
    const key = specKey(r);
    if (state.spec?.key === key && state.spec.res?.ok !== false) return; // schon geschrieben oder läuft
    state.spec = { key, res: null };
    let res;
    try {
      res = await api.write_spec(r.path);
    } catch (e) {
      res = { ok: false, code: "crash", detail: String(e) };
    }
    if (state.spec?.key !== key) return;
    state.spec.res = res;
    const el = $("#specNote", main);
    if (el && state.current && specKey(state.current) === key) el.outerHTML = specNote(state.current);
  }

  function specNote(r) {
    const res = state.spec?.key === specKey(r) ? state.spec.res : null;
    if (!res) return `<p class="cmd-note" id="specNote" hidden></p>`;
    if (res.ok) return `<p class="cmd-note" id="specNote">${icon("check")}<span>${t("spec.done")}</span></p>`;
    return `<p class="cmd-note is-warn" id="specNote">${icon("warning-circle")}<span>${esc(errText(res))}</span></p>`;
  }

  // Entstummte Kopie (OdyCSUnmuter) neben der Demo, falls vorhanden und abspielbar
  const unmutedOf = (r) => (r.unmuted && !r.unmuted.self && r.unmuted.playdemo ? r.unmuted : null);
  const playCommand = (r) => unmutedOf(r)?.playdemo || r.playdemo;

  // Alles in einer Zeile: Demo-Tasten, Gegner-Voice, dann die Demo. playdemo steht am Ende, weil
  // Befehle danach laufen würden, bevor die Demo geladen ist (start=<tick> statt demo_gototick, im Spiel bestätigt).
  const startTick = () => state.binds?.start_tick ?? 500;
  const allCommand = (r) => {
    if (!r.playdemo || r.exists === false) return null;
    const tick = startTick();
    return ["exec vf_demo", `tv_listen_voice_indices ${r.opponents.value}`, `tv_listen_voice_indices_h ${r.opponents.value_h}`,
      tick ? `${playCommand(r)} start=${tick}` : playCommand(r)];
  };

  // Welche Taste was macht, direkt unter dem Befehl (Namen wie auf der eigenen Tastatur)
  function keysLegend() {
    const b = state.binds;
    if (!b) return "";
    const items = b.actions.filter((a) => b.keys[a])
      .map((a) => `<span class="legend-item"><kbd title="${esc(`CS2: ${b.keys[a]}`)}">${esc(keyName(b.keys[a]))}</kbd>${t(`keys.s.${a}`, { s: b.seek_s })}</span>`);
    return `
      <div class="keys-legend">${items.join("")}
        <button type="button" class="btn-inline" data-act="keys">${t("keys.change")}</button>
      </div>
      <p class="cmd-note">${t("normal.note")} <span class="mono">exec vf_normal</span>
        <button type="button" class="btn-inline" data-act="copy-normal">${t("normal.copy")}</button></p>`;
  }

  function allBlock(r) {
    const parts = allCommand(r);
    if (!parts) return "";
    const pending = wantsUnmute(r) || state.unmuting === r.path;
    const lines = parts.map((p, i) => `<span class="line">${esc(p)}${i < parts.length - 1 ? ";" : ""}</span>`).join("");
    return `
      <div class="cmd-block">
        <p class="command-label">${t("all.label")}</p>
        <div class="command-row">
          <code class="command-text command-text-s ${pending ? "is-pending" : ""}" id="allText">${lines}</code>
          <button type="button" class="btn-primary" data-act="copy-all" ${pending ? "disabled" : ""}>
            <span class="btn-label">${t("all.copy")}</span>
            <span class="btn-icon" data-ico>${icon("copy")}</span>
          </button>
        </div>
        <p class="cmd-note">${t(startTick() ? "all.note" : "all.note0", { tick: startTick() })}</p>
        ${keysLegend()}
        ${specNote(r)}
      </div>`;
  }

  // Jede Demo im CS2-Ordner wird nach dem Auswerten automatisch entstummt (eine nach der anderen).
  const unmuteFailed = new Map(); // path -> Fehler, kein automatischer Neuversuch in dieser Sitzung
  const wantsUnmute = (r) => state.unmuter && !!r.playdemo && r.exists !== false && !r.unmuted && !unmuteFailed.has(r.path);

  async function runUnmute(path) {
    let res;
    try {
      res = await api.unmute(path);
    } catch (e) {
      res = { ok: false, code: "crash", detail: String(e) };
    }
    state.unmuting = null;
    if (res.ok) {
      state.recent = res.recent || state.recent;
      renderRecent();
    } else {
      unmuteFailed.set(path, res);
    }
    const cur = state.view === "result" ? state.current : null;
    if (cur && cur.path === path) showResult(res.ok ? { ...cur, unmuted: res.unmuted } : cur, { animate: false });
    else if (cur && wantsUnmute(cur)) showResult(cur, { animate: false }); // inzwischen geöffnete Demo ist dran
  }

  function unmuteBlock(r) {
    const u = unmutedOf(r);
    if (r.unmuted?.self) {
      return `<p class="cmd-note">${icon("speaker-high")}<span>${t("unmute.self")}</span></p>`;
    }
    if (u) {
      const quiet = u.muted_found === false ? ` ${t("unmute.quiet")}` : "";
      return `
        <p class="cmd-note">${icon("speaker-high")}<span>${t("unmute.done")}${quiet} ${t("unmute.restart")}
          <button type="button" class="btn-inline" data-act="copy-orig">${t("unmute.copy_orig")}</button></span></p>`;
    }
    if (unmuteFailed.has(r.path)) {
      return `
        <p class="cmd-note is-warn">${icon("warning-circle")}<span>${esc(errText(unmuteFailed.get(r.path)))} ${t("unmute.failed_tail")}
          <button type="button" class="btn-inline" data-act="unmute">${t("unmute.retry")}</button></span></p>`;
    }
    if (state.unmuting === r.path) {
      return `<p class="cmd-note is-working">${icon("microphone-slash")}<span>${t("unmute.working")}</span></p>`;
    }
    if (wantsUnmute(r)) {
      return `<p class="cmd-note is-working">${icon("microphone-slash")}<span>${t("unmute.waiting")}</span></p>`;
    }
    return "";
  }

  function playBlock(r) {
    const pending = wantsUnmute(r) || state.unmuting === r.path;
    const head = `<p class="command-label">${t(unmutedOf(r) ? "play.label_unmuted" : "play.label")}</p>`;
    if (r.playdemo && r.exists !== false) {
      const note = r.source_file
        ? `<p class="cmd-note">${t("play.unpacked", { src: esc(r.source_file), file: esc(r.file) })}</p>`
        : "";
      return `
        <div class="cmd-block">
          ${head}
          <div class="command-row">
            <code class="command-text command-text-s ${pending ? "is-pending" : ""}">${esc(playCommand(r))}</code>
            <button type="button" class="btn-secondary" data-act="copy-play" ${pending ? "disabled" : ""}>
              <span data-ico>${icon("copy")}</span><span class="btn-label">${t("play.copy")}</span>
            </button>
          </div>
          ${note}
          ${unmuteBlock(r)}
        </div>`;
    }
    let text, action;
    if (r.exists === false) {
      text = t("play.gone");
      action = `<button type="button" class="btn-secondary" data-act="pick">${icon("folder-open")}${t("empty.pick")}</button>`;
    } else if (r.play_root_ok === false) {
      text = t("play.bad_root");
      action = `<button type="button" class="btn-secondary" data-act="settings">${icon("gear-six")}${t("play.settings")}</button>`;
    } else {
      text = t("play.outside");
      action = `<button type="button" class="btn-secondary" data-act="move">${icon("folder-open")}${t("play.move")}</button>`;
    }
    return `
      <div class="cmd-block">
        ${head}
        <div class="command-row">
          <p class="cmd-warn">${text}</p>
          ${action}
        </div>
      </div>`;
  }

  function showPick({ title, text, groups, path }) {
    state.view = "pick";
    const col = (g) => `
      <div class="pick-team">
        <h2>${esc(g.title)}</h2>
        <ul>${g.players.map((p) => `
          <li><button type="button" class="pick-btn" data-act="choose" data-sid="${esc(p.steamid)}">
            <span class="mono">${t("slot")} ${nr(p.slots ?? p.slot)}</span><span>${esc(p.name)}</span>
          </button></li>`).join("")}
        </ul>
      </div>`;
    main.innerHTML = `
      <section class="pick" data-path="${esc(path)}">
        <h1>${esc(title)}</h1>
        <p>${text}</p>
        <div class="pick-teams">${groups.map(col).join("")}</div>
        <div class="row"><button type="button" class="btn-ghost" data-act="new">${t("btn.cancel")}</button></div>
      </section>`;
    $(".pick-btn", main)?.focus({ preventScroll: true });
  }

  function showError(err) {
    state.view = "error";
    state.lastError = err;
    main.innerHTML = `
      <section class="error" role="alert">
        <div class="icon-wrap">${icon("warning-circle")}</div>
        <h1>${t("error.title")}</h1>
        <p>${esc(errText(err))}</p>
        <div class="row">
          <button type="button" class="btn-solid" data-act="pick">${icon("folder-open")}${t("error.other")}</button>
          <button type="button" class="btn-ghost" data-act="new">${t("error.back")}</button>
        </div>
      </section>`;
  }

  // ------------------------------------------------------------------ Ablauf
  async function analyze(path) {
    if (!path || state.busy) return;
    state.busy = true;
    closeSettings();
    const timer = setTimeout(() => showLoading(path), 120);
    let res;
    try {
      res = await api.analyze(path);
    } catch (e) {
      res = { ok: false, code: "crash", detail: String(e) };
    }
    clearTimeout(timer);
    state.busy = false;
    handle(res);
  }

  function pickNotFound(res) {
    const why = res.searched_name ? t("pick.why_name", { name: esc(res.searched_name) }) : t("pick.why_noname");
    const teams = [2, 3].map((team) => ({
      title: t(team === 2 ? "pick.start_t" : "pick.start_ct"),
      players: res.players.filter((p) => p.team === team),
    })).filter((g) => g.players.length);
    showPick({ title: t("pick.title"), text: `${why} ${t("pick.save_hint")}`, groups: teams, path: res.path });
  }

  function handle(res) {
    state.repick = null;
    if (res.ok) {
      if (typeof res.name === "string") state.settings.name = res.name;
      if (typeof res.steamid === "string") state.settings.steamid = res.steamid;
      state.recent = res.recent || state.recent;
      renderRecent();
      showResult(res.result);
      return;
    }
    if (res.code === "me_not_found") {
      state.repick = () => pickNotFound(res);
      state.repick();
      return;
    }
    showError(res);
  }

  async function pickFile() {
    if (state.busy) return;
    const path = await api.pick_file();
    if (path) analyze(path);
  }

  async function chooseMe(steamid) {
    const path = $(".pick", main)?.dataset.path;
    if (!path || state.busy) return;
    state.busy = true;
    const res = await api.choose_me(path, steamid);
    state.busy = false;
    handle(res);
  }

  function notMe() {
    const r = state.current;
    if (!r) return;
    const render = () => {
      const mine = r.players.filter((p) => p.side !== "opp");
      const opp = r.players.filter((p) => p.side === "opp");
      showPick({
        title: t("pick.title"),
        text: t("pick.current", { name: esc(r.me.name) }),
        groups: [
          { title: t("pick.team_of", { name: r.me.name }), players: mine },
          { title: t("pick.enemy"), players: opp },
        ],
        path: r.path,
      });
    };
    state.repick = render;
    render();
  }

  // ------------------------------------------------------------------ Kopieren
  async function copyText(text) {
    try {
      await api.copy(text);
      return true;
    } catch {
      try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
    }
  }

  async function copyWithFeedback(btn, text) {
    if (!text || btn.dataset.busy) return;
    btn.dataset.busy = "1";
    const label = $(".btn-label", btn).textContent;
    const ok = await copyText(text);
    swapButton(btn, t(ok ? "copy.ok" : "copy.fail"), ok ? "check" : "warning-circle");
    setTimeout(() => { swapButton(btn, label, "copy"); delete btn.dataset.busy; }, 1800);
  }

  function swapButton(btn, label, ico) {
    const apply = () => {
      $(".btn-label", btn).textContent = label;
      $("[data-ico]", btn).innerHTML = icon(ico);
    };
    if (reduceMotion.matches) return apply();
    btn.classList.add("is-swapping");
    setTimeout(() => { apply(); btn.classList.remove("is-swapping"); }, 110);
  }

  async function moveDemo(btn) {
    const r = state.current;
    if (!r || state.busy) return;
    state.busy = true;
    btn.disabled = true;
    btn.innerHTML = `${icon("folder-open")}${t("play.moving")}`;
    const res = await api.move_demo(r.path);
    state.busy = false;
    handle(res);
  }

  // ------------------------------------------------------------------ Verlauf
  function renderRecent() {
    const list = $("#recentList");
    list.innerHTML = state.recent.map(({ result: r, analyzed_at }) => `
      <li class="recent-item ${r.exists === false ? "is-missing" : ""}">
        <button type="button" class="recent-open" data-act="recent" data-path="${esc(r.path)}"
          title="${esc(t("recent.tooltip", { path: r.path, date: dateFmt(new Date(analyzed_at * 1000)) }))}">
          <span class="recent-map">${esc(prettyMap(r.map))}</span>
          <span class="recent-file">${r.exists === false ? t("recent.gone") : esc(r.file)}</span>
          <span class="recent-val">${r.opponents.value}</span>
        </button>
        <button type="button" class="btn-icon-only recent-copy" data-act="recent-copy" data-path="${esc(r.path)}" aria-label="${esc(t("recent.copy_aria", { map: prettyMap(r.map) }))}">${icon("copy")}</button>
      </li>`).join("");
    $("#recentEmpty").hidden = state.recent.length > 0;
    $("#clearRecent").hidden = state.recent.length === 0;
    markRecent();
  }

  function markRecent() {
    const cur = state.view === "result" && state.current ? state.current.path : null;
    $$(".recent-open").forEach((b) => b.setAttribute("aria-current", String(b.dataset.path === cur)));
  }

  const findRecent = (path) => state.recent.find((e) => e.result.path === path)?.result;

  // ------------------------------------------------------------------ Sprache
  function setLanguage(lang, { rerender = true } = {}) {
    I.set(lang);
    I.apply();
    $$('#langSeg input[name="lang"]').forEach((r) => { r.checked = r.value === I.lang; });
    if (!rerender) return;
    renderRecent();
    updateProfile();
    if (!pop.hidden) fillSettingsHelp();
    if (keysDlg.open) renderKeys();
    if (state.view === "empty") showEmpty({ refresh: false });
    else if (state.view === "result" && state.current) showResult(state.current, { animate: false });
    else if (state.view === "pick" && state.repick) state.repick();
    else if (state.view === "error") showError(state.lastError);
  }

  // ------------------------------------------------------------------ Einstellungen
  const pop = $("#settings");
  const profileBtn = $("#profileBtn");

  function updateProfile() {
    const name = firstName(state.settings.name) || state.current?.me?.name;
    $("#profileName").textContent = name || t("profile.empty");
  }

  // Ordner-Feld: Platzhalter zeigt den Standard, Eingabe wird live geprüft
  let dirTimer = 0;
  async function checkDirInput() {
    const val = $("#dirInput").value.trim().replace(/^"|"$/g, "");
    const help = $("#dirHelp");
    const def = state.settings.demo_dir_default;
    $("#dirReset").hidden = !val;
    if (!val) {
      help.textContent = t(def ? "dir.default" : "dir.no_default");
      help.classList.toggle("is-warn", !def);
      return;
    }
    const c = await api.check_dir(val);
    help.classList.toggle("is-warn", !c.looks_like_cs2);
    help.textContent = t(!c.exists ? "dir.missing" : c.looks_like_cs2 ? "dir.ok" : "dir.not_cs2");
  }
  $("#dirInput").addEventListener("input", () => { clearTimeout(dirTimer); dirTimer = setTimeout(checkDirInput, 250); });
  $("#dirPick").addEventListener("click", async () => {
    const dir = await api.pick_folder();
    if (dir) { $("#dirInput").value = dir; checkDirInput(); }
  });
  $("#dirReset").addEventListener("click", () => { $("#dirInput").value = ""; checkDirInput(); $("#dirInput").focus(); });

  function fillSettingsHelp() {
    $("#dirInput").placeholder = state.settings.demo_dir_default || t("dir.placeholder");
    checkDirInput();
    const n = state.steamAccounts;
    $("#steamHelp").textContent = `${t("steam.help")} ${n ? tn("steam.found", n) : t("steam.none")}`;
  }

  function openSettings() {
    $("#dirInput").value = state.settings.demo_dir_custom || "";
    $("#nameInput").value = state.settings.name || "";
    $("#autoSteam").checked = state.settings.auto_steam !== false;
    fillSettingsHelp();
    pop.hidden = false;
    profileBtn.setAttribute("aria-expanded", "true");
    setTimeout(() => $("#nameInput").focus(), 30);
  }

  function closeSettings(returnFocus = false) {
    if (pop.hidden) return;
    pop.hidden = true;
    profileBtn.setAttribute("aria-expanded", "false");
    if (returnFocus) profileBtn.focus();
  }

  profileBtn.addEventListener("click", () => (pop.hidden ? openSettings() : closeSettings()));
  $("#settingsCancel").addEventListener("click", () => closeSettings(true));
  // Sprache gilt sofort und wird direkt gespeichert, unabhängig von Speichern/Abbrechen
  $("#langSeg").addEventListener("change", (e) => {
    const lang = e.target.value;
    setLanguage(lang);
    state.settings.lang = lang;
    api?.set_lang?.(lang);
  });
  $("#settingsForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = $("#nameInput").value.trim();
    const auto = $("#autoSteam").checked;
    const dir = $("#dirInput").value.trim().replace(/^"|"$/g, "");
    const whoChanged = name !== (state.settings.name || "") || auto !== (state.settings.auto_steam !== false);
    const dirChanged = dir !== (state.settings.demo_dir_custom || "");
    const saved = await api.save_settings(name, auto, dir);
    state.settings = saved.settings;
    state.recent = saved.recent;
    closeSettings(true);
    updateProfile();
    renderRecent();
    const path = state.view === "pick" ? $(".pick", main)?.dataset.path : state.current?.path;
    if (whoChanged && path && (state.view === "pick" || state.view === "result")) analyze(path);
    else if (dirChanged && state.view === "result") showResult(findRecent(state.current.path) || state.current, { animate: false });
    else if (dirChanged && state.view === "empty") showEmpty();
  });
  document.addEventListener("pointerdown", (e) => {
    if (!pop.hidden && !e.target.closest(".profile")) closeSettings();
  });

  // ------------------------------------------------------------------ Demo-Tasten (Dialog)
  // KeyboardEvent.code ist die Position der Taste, CS2 benennt Tasten ebenfalls nach US-Position
  // (deutsches Z = "y"). Angezeigt wird die Beschriftung der eigenen Tastatur (getLayoutMap).
  const CODE_KEYS = {
    Space: "SPACE", Enter: "ENTER", Backspace: "BACKSPACE", Tab: "TAB", CapsLock: "CAPSLOCK", NumLock: "NUMLOCK",
    ScrollLock: "SCROLLLOCK", Pause: "PAUSE", Insert: "INS", Delete: "DEL", Home: "HOME", End: "END", PageUp: "PGUP",
    PageDown: "PGDN", ArrowUp: "UPARROW", ArrowDown: "DOWNARROW", ArrowLeft: "LEFTARROW", ArrowRight: "RIGHTARROW",
    ShiftLeft: "SHIFT", ShiftRight: "RSHIFT", ControlLeft: "CTRL", ControlRight: "RCTRL", AltLeft: "ALT", AltRight: "RALT",
    MetaLeft: "LWIN", MetaRight: "RWIN", ContextMenu: "APP", Escape: "ESCAPE", Backquote: "`",
    Minus: "-", Equal: "=", BracketLeft: "[", BracketRight: "]", Semicolon: "SEMICOLON", Quote: "'", Comma: ",", Period: ".", Slash: "/",
    NumpadDivide: "KP_DIVIDE", NumpadMultiply: "KP_MULTIPLY", NumpadSubtract: "KP_MINUS", NumpadAdd: "KP_PLUS",
    NumpadEnter: "KP_ENTER", NumpadDecimal: "KP_DEL",
  };
  const KEY_CODES = Object.fromEntries(Object.entries(CODE_KEYS).filter(([, k]) => k.length === 1 || k === "SEMICOLON").map(([c, k]) => [k, c]));
  const RESERVED = new Set(["MOUSE1", "MOUSE2", "ESCAPE", "`"]);
  const MOUSE_KEYS = { 0: "MOUSE1", 1: "MOUSE3", 2: "MOUSE2", 3: "MOUSE4", 4: "MOUSE5" };

  function codeToKey(code) {
    let m;
    if ((m = /^Key([A-Z])$/.exec(code))) return m[1].toLowerCase();
    if ((m = /^Digit(\d)$/.exec(code))) return m[1];
    if ((m = /^Numpad(\d)$/.exec(code))) return `KP_${m[1]}`;
    if ((m = /^F(\d{1,2})$/.exec(code)) && +m[1] >= 1 && +m[1] <= 24) return `F${m[1]}`;
    return CODE_KEYS[code] || null;
  }

  let layoutMap = null;
  navigator.keyboard?.getLayoutMap?.().then((m) => { layoutMap = m; if (state.view === "result" && state.current) showResult(state.current, { animate: false }); }).catch(() => {});

  function keyName(k) {
    if (!k) return "";
    if (I.has(`key.${k}`)) return t(`key.${k}`);
    let m;
    if ((m = /^KP_(\d)$/.exec(k))) return `Num ${m[1]}`;
    const code = /^[a-z]$/.test(k) ? `Key${k.toUpperCase()}` : /^\d$/.test(k) ? `Digit${k}` : KEY_CODES[k];
    const label = code && layoutMap?.get(code);
    return (label || k).toUpperCase();
  }

  const keysDlg = $("#keysDlg");
  const ks = { keys: {}, listening: null, cancelled: false };

  function setKeysStatus(text, warn = false) {
    const el = $("#keysStatus");
    el.innerHTML = text;
    el.classList.toggle("is-warn", warn);
  }

  const seekValue = () => Math.min(120, Math.max(1, parseInt($("#seekInput").value, 10) || 10));

  function normalText(k) {
    const v = state.binds?.normal?.[k.toUpperCase()];
    return v == null ? t("keys.normal_unbound") : t("keys.normal", { v: esc(v) });
  }

  function renderKeys() {
    const s = seekValue();
    $("#keysList").innerHTML = state.binds.actions.map((a) => {
      const k = ks.keys[a];
      const on = ks.listening === a;
      return `
        <li class="key-row">
          <div class="key-what">
            <span class="key-label" id="kl-${a}">${t(`keys.${a}`, { s })}</span>
            <span class="key-normal">${k ? normalText(k) : ""}</span>
          </div>
          <button type="button" class="key-btn ${on ? "is-listening" : ""} ${k ? "" : "is-empty"}" data-key-act="capture" data-action="${a}"
            aria-describedby="kl-${a}" ${k ? `title="${esc(`CS2: ${k}`)}"` : ""}>${on ? t("keys.listen") : k ? esc(keyName(k)) : t("keys.none")}</button>
          <button type="button" class="btn-icon-only" data-key-act="clear" data-action="${a}" aria-label="${esc(t("keys.clear"))}" ${k ? "" : "disabled"}>${icon("x")}</button>
        </li>`;
    }).join("");
  }

  function openKeys() {
    if (!state.binds) return;
    closeSettings();
    ks.keys = { ...state.binds.keys };
    ks.listening = null;
    $("#seekInput").value = state.binds.seek_s;
    $("#startInput").value = state.binds.start_tick;
    setKeysStatus(state.binds.key_file ? "" : t("keys.no_keyfile"), !state.binds.key_file);
    renderKeys();
    keysDlg.showModal();
  }

  function stopListening() {
    if (!ks.listening) return;
    const a = ks.listening;
    ks.listening = null;
    renderKeys();
    $(`.key-btn[data-action="${a}"]`, keysDlg)?.focus();
  }

  function assignKey(k) {
    const a = ks.listening;
    if (!a) return;
    if (RESERVED.has(k)) { setKeysStatus(t("keys.reserved", { key: esc(keyName(k)) }), true); return; }
    const other = state.binds.actions.find((x) => x !== a && ks.keys[x] === k);
    if (other) {
      ks.keys[other] = ks.keys[a] || null;
      setKeysStatus(t("keys.swapped", { key: esc(keyName(k)), other: t(`keys.${other}`, { s: seekValue() }) }));
    } else setKeysStatus("");
    ks.keys[a] = k;
    stopListening();
  }

  keysDlg.addEventListener("click", (e) => {
    const el = e.target.closest("[data-key-act]");
    if (!el) return;
    const a = el.dataset.action;
    if (el.dataset.keyAct === "capture") {
      ks.listening = ks.listening === a ? null : a;
      if (ks.listening) setKeysStatus("");
      renderKeys();
      $(`.key-btn[data-action="${a}"]`, keysDlg)?.focus();
    } else if (el.dataset.keyAct === "clear") {
      ks.keys[a] = null;
      ks.listening = null;
      renderKeys();
    }
  });
  // Während der Aufnahme gehört jede Taste, Maustaste und das Mausrad dem Dialog
  window.addEventListener("keydown", (e) => {
    if (!ks.listening) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.code === "Escape") { ks.cancelled = true; setTimeout(() => { ks.cancelled = false; }, 0); stopListening(); return; }
    const k = codeToKey(e.code);
    if (k) assignKey(k);
    else setKeysStatus(t("keys.unsupported"), true);
  }, true);
  window.addEventListener("mousedown", (e) => {
    if (!ks.listening) return;
    if (e.button === 0) { if (!e.target.closest(".key-btn")) stopListening(); return; }
    e.preventDefault();
    e.stopPropagation();
    if (MOUSE_KEYS[e.button]) assignKey(MOUSE_KEYS[e.button]);
  }, true);
  window.addEventListener("wheel", (e) => {
    if (!ks.listening) return;
    e.preventDefault();
    if (e.deltaY) assignKey(e.deltaY < 0 ? "MWHEELUP" : "MWHEELDOWN");
  }, { capture: true, passive: false });
  window.addEventListener("contextmenu", (e) => { if (ks.listening) e.preventDefault(); }, true);
  // Maus-Seitentasten sollen im Fenster nie "Zurück"/"Vor" auslösen
  window.addEventListener("mouseup", (e) => { if (e.button === 3 || e.button === 4) e.preventDefault(); });
  keysDlg.addEventListener("cancel", (e) => { if (ks.listening || ks.cancelled) e.preventDefault(); });
  keysDlg.addEventListener("close", () => { ks.listening = null; });

  $("#seekInput").addEventListener("input", renderKeys);
  $("#keysCancel").addEventListener("click", () => keysDlg.close());
  $("#keysReset").addEventListener("click", () => {
    ks.keys = { ...state.binds.defaults };
    ks.listening = null;
    $("#seekInput").value = 10;
    $("#startInput").value = 500;
    setKeysStatus("");
    renderKeys();
  });
  $("#keysOpen").addEventListener("click", openKeys);
  $("#keysForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const start = Math.min(1000000, Math.max(0, parseInt($("#startInput").value, 10) || 0));
    let res;
    try {
      res = await api.save_binds(ks.keys, seekValue(), start);
    } catch (err) {
      res = { ok: false, code: "crash", detail: String(err) };
    }
    if (res.binds) state.binds = res.binds;
    if (!res.ok) { setKeysStatus(esc(errText(res)), true); return; }
    keysDlg.close();
    if (state.view === "result" && state.current) showResult(state.current, { animate: false });
  });

  // ------------------------------------------------------------------ Ereignisse
  document.addEventListener("click", async (e) => {
    const el = e.target.closest("[data-act]");
    if (!el) return;
    const act = el.dataset.act;
    if (act === "pick") pickFile();
    else if (act === "new") showEmpty();
    else if (act === "copy") copyWithFeedback(el, state.current?.opponents.text);
    else if (act === "copy-play") copyWithFeedback(el, state.current && playCommand(state.current));
    else if (act === "copy-all") copyWithFeedback(el, state.current && allCommand(state.current)?.join("; "));
    else if (act === "keys") openKeys();
    else if (act === "copy-normal") {
      const ok = await copyText("exec vf_normal");
      el.textContent = t(ok ? "normal.copied" : "copy.fail");
      setTimeout(() => { el.textContent = t("normal.copy"); }, 1600);
    }
    else if (act === "copy-orig") {
      const ok = state.current?.playdemo && await copyText(state.current.playdemo);
      el.textContent = t(ok ? "unmute.copied_orig" : "copy.fail");
      setTimeout(() => { el.textContent = t("unmute.copy_orig"); }, 1600);
    }
    else if (act === "unmute" && state.current) { unmuteFailed.delete(state.current.path); showResult(state.current, { animate: false }); }
    else if (act === "latest") { if (state.latest) analyze(state.latest.path); }
    else if (act === "move") moveDemo(el);
    else if (act === "settings") openSettings();
    else if (act === "notme") notMe();
    else if (act === "choose") chooseMe(el.dataset.sid);
    else if (act === "recent") {
      const r = findRecent(el.dataset.path);
      if (r) showResult(r, { animate: true });
    } else if (act === "recent-copy") {
      const r = findRecent(el.dataset.path);
      if (!r) return;
      const ok = await copyText(r.opponents.text);
      el.classList.toggle("is-done", ok);
      el.innerHTML = icon(ok ? "check" : "warning-circle");
      setTimeout(() => { el.classList.remove("is-done"); el.innerHTML = icon("copy"); }, 1400);
    }
  });

  $("#clearRecent").addEventListener("click", async () => {
    state.recent = await api.clear_recent();
    renderRecent();
  });

  // Zeile und Slot-Zelle gemeinsam hervorheben
  const link = (sid, on) => $$(`[data-sid="${CSS.escape(sid)}"]`, main).forEach((n) => n.classList.toggle("is-linked", on));
  main.addEventListener("pointerover", (e) => { const n = e.target.closest("[data-sid]"); if (n) link(n.dataset.sid, true); });
  main.addEventListener("pointerout", (e) => { const n = e.target.closest("[data-sid]"); if (n) link(n.dataset.sid, false); });
  main.addEventListener("focusin", (e) => { const n = e.target.closest(".player[data-sid]"); if (n) link(n.dataset.sid, true); });
  main.addEventListener("focusout", (e) => { const n = e.target.closest(".player[data-sid]"); if (n) link(n.dataset.sid, false); });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeSettings(true);
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "o") { e.preventDefault(); pickFile(); }
  });

  // Drag & Drop: Python liefert den vollen Pfad (onDropPath), JS zeigt nur die Fläche
  const overlay = $("#dropOverlay");
  let depth = 0;
  const hasFiles = (e) => [...(e.dataTransfer?.types || [])].includes("Files");
  // Kommt kein Pfad von Python (pendingDrop bleibt stehen), sucht find_dropped die Datei per Name + Größe.
  let pendingDrop = null;
  let loggedEnter = false;
  const dropLog = (msg) => { try { api?.log?.(msg); } catch { /* nur Diagnose */ } };
  window.addEventListener("dragenter", (e) => {
    if (!loggedEnter) { loggedEnter = true; dropLog(`js dragenter types=${[...(e.dataTransfer?.types || [])].join("|")}`); }
    if (!hasFiles(e)) return;
    depth++;
    overlay.classList.add("is-on");
  });
  window.addEventListener("dragleave", () => { depth = Math.max(0, depth - 1); if (!depth) overlay.classList.remove("is-on"); });
  window.addEventListener("dragover", (e) => { if (hasFiles(e)) e.preventDefault(); });
  window.addEventListener("drop", (e) => {
    e.preventDefault();
    depth = 0;
    loggedEnter = false;
    overlay.classList.remove("is-on");
    const f = e.dataTransfer?.files?.[0];
    dropLog(`js drop types=${[...(e.dataTransfer?.types || [])].join("|")} file=${f ? `${f.name} (${f.size})` : "keine"}`);
    if (!f) {
      showError({ code: "drop_empty" });
      return;
    }
    if (api && api.__mock) { analyze(f.name); return; }
    const drop = (pendingDrop = { name: f.name, size: f.size });
    setTimeout(async () => {
      if (pendingDrop !== drop) return; // Python war schneller
      pendingDrop = null;
      const hit = await api.find_dropped(drop.name, drop.size);
      if (hit) analyze(hit);
      else showError({ code: "drop_notfound", name: drop.name });
    }, 1500);
  });

  window.vf = { onDropPath: (path) => { pendingDrop = null; analyze(path); } };

  // ------------------------------------------------------------------ Start
  async function loadSprite() {
    try {
      const svg = await (await fetch("icons.svg")).text();
      $("#sprite").innerHTML = svg;
    } catch { /* Icons fehlen dann, Funktion bleibt */ }
  }

  async function start(apiImpl) {
    if (api) return;
    api = apiImpl;
    const boot = await api.bootstrap();
    state.settings = boot.settings;
    state.recent = boot.recent || [];
    state.steamAccounts = boot.steam_accounts || 0;
    state.unmuter = !!boot.unmuter;
    state.latest = boot.latest || null;
    state.binds = boot.binds || null;
    setLanguage(state.settings.lang || "en", { rerender: false });
    renderRecent();
    updateProfile();
    showEmpty({ refresh: false });
  }

  // Bis die Einstellungen da sind: Englisch (Standardsprache)
  setLanguage("en", { rerender: false });
  loadSprite();
  if (new URLSearchParams(location.search).has("mock")) {
    // Nur Vorschau im Browser (?mock): Beispieldaten statt Python. Im Desktop-Fenster nie.
    const s = document.createElement("script");
    s.src = "mock.js";
    s.onload = () => start(window.vfMock);
    document.body.appendChild(s);
  } else if (window.pywebview?.api) start(window.pywebview.api);
  else window.addEventListener("pywebviewready", () => start(window.pywebview.api));
})();
