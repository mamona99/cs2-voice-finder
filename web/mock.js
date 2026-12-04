// Nur für die Vorschau im Browser ohne Desktop-Fenster. Echte Daten aus mock.json (zwei ausgewertete Demos).
// ?mock=pick zeigt die Spielerauswahl, ?mock=outside eine Demo außerhalb des CS2-Ordners, ?mock=empty ohne Verlauf.
// &view=result öffnet die erste Demo, &view=keys zusätzlich den Tasten-Dialog (für README-Screenshots).
(() => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const params = new URLSearchParams(location.search);
  const DIR = "C:\\Program Files (x86)\\Steam\\steamapps\\common\\Counter-Strike Global Offensive\\game\\csgo";
  let data = null;
  let recent = [];
  let custom = "";
  let lang = params.get("lang") || "";
  let binds = {
    actions: ["pause", "back", "forward", "ui", "speed1", "team", "enemy"],
    keys: { pause: "SPACE", back: "HOME", forward: "PGUP", ui: "PGDN", speed1: "END", team: "MOUSE4", enemy: "MOUSE5" },
    defaults: { pause: "SPACE", back: "HOME", forward: "PGUP", ui: "PGDN", speed1: "END", team: "MOUSE4", enemy: "MOUSE5" },
    seek_s: 10, start_tick: 500, key_file: true, cfg_dir: DIR + "\cfg",
    normal: { SPACE: "+jump", MOUSE4: "+voicerecord", T: "+voicerecord", Y: "messagemode", U: "messagemode2", MWHEELDOWN: "+jump", MWHEELUP: "invprev", MOUSE3: "player_ping", F: "+lookatweapon", DEL: "sellbackall" },
  };
  const load = async () => (data ??= await (await fetch("mock.json")).json());
  const withPlay = (r, outside = false) => outside
    ? { ...r, path: "C:\\Users\\you\\Downloads\\" + r.file, in_demo_dir: false, playdemo: null, play_root_ok: true, exists: true }
    : { ...r, in_demo_dir: true, playdemo: "playdemo " + r.file.replace(/\.dem$/, ""), play_root_ok: true, exists: true };
  const pub = () => ({
    name: "tamarind", steamid: "", auto_steam: true, lang,
    demo_dir_custom: custom, demo_dir_default: DIR, demo_dir: custom || DIR,
    demo_dir_check: { path: custom || DIR, exists: true, looks_like_cs2: true },
  });

  window.vfMock = {
    __mock: true,
    async bootstrap() {
      const d = await load();
      const now = Math.floor(Date.now() / 1000);
      recent = params.get("mock") === "empty" ? [] : Object.values(d).map((r, i) => ({ analyzed_at: now - i * 3600, result: withPlay(r) }));
      return { settings: pub(), recent, steam_accounts: 14, unmuter: true, latest: this._latest(), binds };
    },
    async write_spec() { await wait(200); return { ok: true }; },
    async save_binds(keys, seek_s, start_tick) { binds = { ...binds, keys, seek_s, start_tick }; return { ok: true, binds }; },
    _latest() {
      return { path: "C:\\Users\\you\\Downloads\\1-0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d-1-1.dem.zst", file: "1-0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d-1-1.dem.zst", size: 51234567, age_s: 840 };
    },
    async latest_download() { return this._latest(); },
    async unmute(path) {
      await wait(1400);
      const stem = path.split("\\").pop().replace(/\.dem$/, "");
      const unmuted = { path: path.replace(/\.dem$/, "_OdyCSunmuted.dem"), file: stem + "_OdyCSunmuted.dem", playdemo: `playdemo ${stem}_OdyCSunmuted`, muted_found: params.get("mock") !== "quiet", stats: {} };
      recent = recent.map((e) => (e.result.path === path ? { ...e, result: { ...e.result, unmuted } } : e));
      return { ok: true, unmuted, recent };
    },
    async find_dropped() { return null; },
    async set_lang(l) { lang = l; return true; },
    async log() { return true; },
    async check_dir(p) { const ok = /csgo$/i.test(p); return { path: p, exists: !/nope/i.test(p), looks_like_cs2: ok }; },
    async save_settings(name, auto, dir) { custom = dir; return { settings: { ...pub(), name, auto_steam: auto }, recent }; },
    async clear_recent() { recent = []; return []; },
    async remove_recent() { return recent; },
    async pick_file() { return "C:\\Users\\you\\Downloads\\1-0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d-1-1.dem.zst"; },
    async pick_folder() { return DIR; },
    async analyze(path) {
      const d = await load();
      await wait(900);
      if (!/\.(dem|zst|gz)$/.test(path)) return { ok: false, code: "not_dem", message: "Das ist keine CS2-Demo." };
      let r = path.includes("mirage") || path.endsWith(".zst") ? d["mirage513.dem"] : d["dodo.dem"];
      if (params.get("mock") === "pick") {
        const players = r.players.map((p) => ({ steamid: p.steamid, name: p.name, slot: p.slot, team: p.side === "opp" ? 3 : 2 }));
        return { ok: false, code: "me_not_found", message: "", searched_name: "NightOwl_old", path: r.path, map: r.map, file: r.file, players };
      }
      if (path.endsWith(".zst")) r = { ...withPlay({ ...r, file: "mirage_0212.dem", path: DIR + "\\mirage_0212.dem" }), source_file: path.split("\\").pop() };
      else r = withPlay(r, params.get("mock") === "outside");
      recent = [{ analyzed_at: Math.floor(Date.now() / 1000), result: r }, ...recent.filter((e) => e.result.path !== r.path)];
      return { ok: true, result: r, recent };
    },
    async move_demo(path) {
      await wait(500);
      const d = await load();
      const r = withPlay(d["dodo.dem"]);
      recent = [{ analyzed_at: Math.floor(Date.now() / 1000), result: r }, ...recent.filter((e) => e.result.path !== path && e.result.path !== r.path)];
      return { ok: true, result: r, recent };
    },
    async choose_me(path) { return this.analyze(path); },
    async copy(text) { await navigator.clipboard.writeText(text); return true; },
  };
  const view = params.get("view");
  if (view) {
    const go = () => {
      if (!document.querySelector(".recent-open")) return setTimeout(go, 50);
      document.querySelector(".recent-open").click();
      if (view === "keys") setTimeout(() => document.querySelector('[data-act="keys"]')?.click(), 400);
    };
    go();
  }
})();
