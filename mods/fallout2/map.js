// The MAP field screen: Ljubljana in ASCII with settlements (spaces) pinned to its districts, a
// gazetteer of quests (tabs) and where every companion (agent) is, plus each Claude Code companion's context window: tokens held now
// and what is left. The same map opens larger as a dialog (role "worldmap").

import { spaces, agents, panes, machines, terminals, run, shared, setShared, exec, checking, theme, settings } from "herdr";
import { div, h_flex, v_flex, pal, txt, btn, rule, signal, shell, open } from "./kit.js";
import { SITES, fitArt, compose, siteOf, pinLabel } from "./maplayout.js";

const INDENT = 30; // gazetteer rows sit this far in from a settlement's pin
const ROW = 18; // one quest or companion row
import { SCRIPT, dirFor, parseProbe, assign, fmtTokens, summarize } from "./context.js";

const CTX_KEY = "fallout2.ctx";
const PEER_KEY = "fallout2.peers"; // { address: { name, sid } }: each companion's Claude Code session
const REFRESH = 30000; // how often context readings are taken while a map is shown
const MAX_QUESTS = 6; // quests listed per settlement before "+N more"

// ---------------------------------------------------------------- context readings

const isClaude = (a) => a.app === "claude-code" || a.program?.key === "claude" || /claude/i.test(a.program?.name ?? "");
const machineName = (m) => m ?? "LOCAL";
export const zoomOf = () => Number(settings()?.zoom) || 1;
/** Every process id Herdr reports for a terminal (any numeric "…pid" field, two levels deep). */
function pidsOf(address) {
  const t = terminals().find((t) => t.address === address), found = [];
  const look = (o, depth) => {
    if (!o || typeof o !== "object") return;
    for (const [k, v] of Object.entries(o)) {
      if (typeof v === "number" && /pid/i.test(k) && v > 1) found.push(v);
      else if (depth < 2) look(v, depth + 1);
    }
  };
  look(t, 0);
  return found;
}

/** The name other Claude Code sessions know this companion's session by, or null. */
export function peerName(address) {
  return /** @type {Record<string, any>} */ (shared(PEER_KEY) ?? {})[address]?.name || null;
}

/** "Title - peer-name"; the title alone when there is no name or the two are the same. */
export function withPeer(title, address) {
  const name = peerName(address);
  if (!name || name === title) return title;
  return title ? `${title} - ${name}` : name;
}

let probing = false;
let lastProbe = 0;

/** Reads every Claude Code companion's context use into shared "fallout2.ctx". One read-only
 *  `sh` per machine that has such a companion; nothing runs under `herdr-app check`. */
async function refreshContext() {
  if (probing || checking()) return;
  probing = true;
  lastProbe = Date.now();
  try {
    const ps = panes(), ss = spaces(), byMachine = new Map();
    for (const a of agents().filter(isClaude)) {
      const cwd = ps.find((p) => p.pane === a.pane)?.cwd;
      if (!cwd) continue;
      const machine = ss.find((s) => s.id === a.space)?.machine ?? null;
      if (!byMachine.has(machine)) byMachine.set(machine, []);
      byMachine.get(machine).push({ address: a.address, seq: a.seq, dir: dirFor(cwd), title: a.title, pids: pidsOf(a.address) });
    }
    const next = {}, peers = {};
    for (const [machine, targets] of byMachine) {
      try {
        const dirs = [...new Set(targets.map((t) => t.dir))];
        const r = await exec("sh", ["-c", SCRIPT, "fallout2-context", ...dirs], { on: machine, timeout: 10000 });
        if (r.code === 0) {
          const paired = assign(targets, parseProbe(r.stdout));
          Object.assign(next, paired.readings);
          Object.assign(peers, paired.peers);
        }
      } catch { /* no sh, machine unreachable: those companions show no reading */ }
    }
    if (JSON.stringify(next) !== JSON.stringify(shared(CTX_KEY) ?? {})) setShared(CTX_KEY, next);
    if (JSON.stringify(peers) !== JSON.stringify(shared(PEER_KEY) ?? {})) setShared(PEER_KEY, peers);
  } finally {
    probing = false;
  }
}

/** Keeps readings fresh while `active()` says a map is on screen. Call from init. */
export function watchContext(cx, active) {
  const tick = (cx) => {
    if (!active() || Date.now() - lastProbe < REFRESH - 2000) return;
    cx.spawn(async (cx) => { await refreshContext(); cx.notify(); });
  };
  tick(cx);
  cx.timer.every(5000, tick);
}

const readings = () => /** @type {Record<string, any>} */ (shared(CTX_KEY) ?? {});

// ---------------------------------------------------------------- pieces

function clock(ts) {
  const d = new Date(ts);
  return Number.isNaN(d.getTime()) ? "unknown" : d.toLocaleTimeString();
}

function agentName(a) { return a.pane_name || a.title || a.program?.name || a.app || a.address; }

function ctxTip(a, e) {
  const peer = /** @type {Record<string, any>} */ (shared(PEER_KEY) ?? {})[a.address];
  const who = peer ? ` · session ${peer.name || "unnamed"} (${peer.sid})` : "";
  return ctxTipBody(a, e) + who;
}

function ctxTipBody(a, e) {
  if (e) return `${agentName(a)} · context ${fmtTokens(e.used)} of ${fmtTokens(e.window)} used (${e.pct}%), ${fmtTokens(e.left)} left · ${e.model || "model unknown"} · last reply ${clock(e.ts)}`;
  return isClaude(a) ? `${agentName(a)} · no context reading yet (no session log found for its folder)` : `${agentName(a)} · context is read for Claude Code companions only`;
}

/** A segmented gauge `width` px wide: filled to `pct` percent used. */
function gauge(pct, width, low) {
  const c = pal(), fill = Math.max(pct > 0 ? 2 : 0, Math.round(((width - 4) * Math.min(100, pct)) / 100));
  return div().w(width).h(8).flex_none().border(1).border_color(c.edge).p(1)
    .child(div().h_full().w(fill).bg(low ? c.danger : c.ink));
}

/** One companion's telemetry card. */
function companionCard(a, e, width, prefix) {
  const c = pal(), low = e && e.left / e.window < 0.15;
  let card = v_flex().id(`${prefix}-ctx-${a.address}`).w_full().flex_none().p(8).gap(4).border_l(3)
    .border_color(a.focused ? c.ink : c.edge).bg(a.focused ? theme().selected : c.well).cursor_pointer()
    .hover((s) => s.bg(theme().hover)).tooltip(ctxTip(a, e))
    .on_click(() => run("agent.focus", { terminal: a.address }))
    .child(h_flex().gap(6).items_center().child(signal(a.status)).child(txt(agentName(a), 12).flex_1().min_w(0).truncate()))
    .child(txt(`${a.address}${peerName(a.address) ? " · " + peerName(a.address) : ""} · ${a.status} · ${a.space_name} › ${a.tab_name}`, 10, c.faint).truncate());
  if (e) {
    card = card
      .child(h_flex().gap(6).items_center().child(gauge(e.pct, Math.max(60, width - 96), low)).child(txt(`${e.pct}% USED`, 10, low ? c.danger : c.ink)))
      .child(txt(`CTX ${fmtTokens(e.used)} / ${fmtTokens(e.window)} · ${fmtTokens(e.left)} LEFT`, 11, low ? c.danger : c.ink));
  } else {
    card = card.child(txt(isClaude(a) ? "CTX —  no session log found" : "CTX n/a  (Claude Code only)", 10, c.faint));
  }
  return card;
}

/** The companion list with context gauges, and fleet totals. */
export function telemetry(width, prefix) {
  const c = pal(), all = agents(), ctx = readings(), sum = summarize(Object.fromEntries(all.filter((a) => ctx[a.address]).map((a) => [a.address, ctx[a.address]])));
  let el = v_flex().w_full().gap(5).child(rule("COMPANION TELEMETRY / CONTEXT"));
  if (!all.length) return el.child(txt("No agents reporting status.", 11, c.faint));
  el = el.children(all.map((a) => companionCard(a, ctx[a.address], width, prefix)));
  if (sum.count) {
    el = el.child(rule("FLEET TOTAL"))
      .child(txt(`${fmtTokens(sum.used)} tokens in context across ${sum.count} companion${sum.count === 1 ? "" : "s"}`, 11))
      .child(txt(`${fmtTokens(sum.left)} left of ${fmtTokens(sum.window)}`, 11, c.faint));
  }
  return el.child(txt("Context = the last reply's input, cached and output tokens, read from Claude Code's local session log every 30 s. It is not your plan's usage limit.", 10, c.faint));
}

/** The map: Ljubljana in ASCII with a numbered pin per settlement and a star per companion,
 *  then the gazetteer: what each pin is, its quests and who is there. `width` px wide.
 *  `withMap` false gives the gazetteer alone (the sidebar: the drawing shows only in the dialog). */
export function mapPanel(width, prefix, withMap = true) {
  const c = pal(), ss = spaces(), all = agents(), ctx = readings();
  const { art, size } = fitArt(width - 14);
  const pins = ss.map((s) => ({ units: all.filter((a) => a.space === s.id).map((a) => a.address) }));
  const statusColor = (st) => (st === "blocked" ? c.danger : st === "idle" ? c.faint : st === "done" ? theme().done ?? c.paper : c.ink);
  const lineH = Math.round(size * 1.3);

  let sheet = v_flex().w_full().flex_none().p(6).border(1).border_color(c.edge).bg(c.well).overflow_hidden();
  compose(art, pins).forEach((segments, row) => {
    sheet = sheet.child(h_flex().h(lineH).flex_none().items_center().children(segments.map((seg, k) => {
      const id = `${prefix}-m-${row}-${k}`;
      if (seg.kind === "pin") {
        const s = ss[seg.pin], alarm = s.status === "blocked";
        return div().id(id).flex_none().text_size(size).cursor_pointer()
          .bg(s.active ? c.ink : alarm ? c.danger : c.well).text_color(s.active || alarm ? c.well : c.ink)
          .tooltip(`${s.name} · ${SITES[siteOf(seg.pin)]} · ${machineName(s.machine)} · ${s.tabs.length} quest${s.tabs.length === 1 ? "" : "s"} · ${s.status ?? "no agents"}${s.active ? " · you are here" : ""}`)
          .on_click(() => run("space.select", { id: s.id })).child(seg.text);
      }
      if (seg.kind === "unit") {
        const a = all.find((a) => a.address === seg.unit);
        let star = div().id(id).flex_none().text_size(size).cursor_pointer().text_color(statusColor(a.status))
          .tooltip(ctxTip(a, ctx[a.address])).on_click(() => run("agent.focus", { terminal: a.address })).child(seg.text);
        if (a.status === "working" && !shared("fallout2.reduced")) star = star.loop("opacity", { from: 0.35, to: 1, period: 1800 });
        return star;
      }
      return div().flex_none().text_size(size).text_color(seg.kind === "label" ? c.ink : c.faint).child(seg.text);
    })));
  });

  // gazetteer
  const known = machines();
  const names = [...new Set([...known.map((m) => m.name), ...ss.map((s) => s.machine)])];
  let list = v_flex().w_full().gap(2);
  for (const name of names) {
    const state = known.find((m) => m.name === name)?.layout ?? "unknown";
    list = list.child(h_flex().w_full().h(20).gap(6).items_center()
      .child(txt("◈ " + machineName(name), 11).flex_none())
      .child(txt("relay · layout " + state, 9, c.faint).flex_none())
      .child(div().flex_1().h(1).bg(c.edge)));
    const here = ss.filter((s) => s.machine === name);
    if (!here.length) list = list.child(txt("no settlements", 10, c.faint).pl(INDENT));
    for (const s of here) {
      const index = ss.indexOf(s), site = siteOf(index), alarm = s.status === "blocked";
      list = list.child(h_flex().id(`${prefix}-name-${s.id}`).w_full().h(20).gap(6).items_center().cursor_pointer()
        .hover((st) => st.bg(theme().hover)).on_click(() => run("space.select", { id: s.id }))
        .child(div().flex_none().text_size(11).bg(s.active ? c.ink : alarm ? c.danger : c.well).text_color(s.active || alarm ? c.well : c.ink).child(site ? `[${pinLabel(index)}]` : "[ ]"))
        .child(txt(s.name.toUpperCase(), 12).min_w(0).truncate())
        .child(txt(site ? SITES[site] : "off the map", 10, c.faint).flex_none())
        .when(s.active, (el) => el.child(txt("◄ YOU", 9, c.paper).flex_none())));
      const tabs = s.tabs.slice(0, MAX_QUESTS);
      const unit = (a) => {
        const e = ctx[a.address], low = e && e.left / e.window < 0.15, peer = peerName(a.address);
        return h_flex().id(`${prefix}-unit-${a.address}`).h(ROW).gap(4).items_center().pl(INDENT + 10).pr(4).cursor_pointer()
          .bg(a.focused ? c.ink + "30" : c.well).hover((st) => st.bg(theme().hover)).tooltip(ctxTip(a, e))
          .on_click(() => run("agent.focus", { terminal: a.address }))
          .child(div().flex_none().text_size(10).text_color(statusColor(a.status)).child("*"))
          .child(txt(a.address, 10).flex_none())
          .child(txt(agentName(a), 10, c.faint).flex_1().min_w(0).truncate())
          .when(Boolean(peer) && peer !== agentName(a), (el) => el.child(txt("- " + peer, 10, c.ink).flex_none()))
          .when(Boolean(e), (el) => el.child(txt(`${fmtTokens(e.left)} left`, 10, low ? c.danger : c.paper).flex_none()));
      };
      for (const t of tabs) {
        list = list.child(h_flex().id(`${prefix}-quest-${t.id}`).h(ROW).items_center().pl(INDENT).cursor_pointer()
          .hover((st) => st.bg(theme().hover)).tooltip(`Quest ${t.name} · ${t.status ?? "no agent status"} · ${t.panes} pane${t.panes === 1 ? "" : "s"}${t.settled ? " · parked" : ""}`)
          .on_click(() => { if (!s.active) run("space.select", { id: s.id }); run("tab.select", { id: t.id }); })
          .child(txt((t.active ? "▣ " : "□ ") + t.name + (t.settled ? " [parked]" : ""), 10, t.active && s.active ? c.ink : c.faint).min_w(0).truncate()));
        for (const a of all.filter((a) => a.space === s.id && a.tab === t.id)) list = list.child(unit(a));
      }
      if (s.tabs.length > tabs.length) list = list.child(txt(`+${s.tabs.length - tabs.length} more quest${s.tabs.length - tabs.length === 1 ? "" : "s"}`, 10, c.faint).pl(INDENT));
      // companions in quests not listed above still show
      for (const a of all.filter((a) => a.space === s.id && !tabs.some((t) => t.id === a.tab))) list = list.child(unit(a));
    }
  }
  if (!ss.length) list = list.child(txt("No settlements on any relay.", 11, c.faint));

  if (!withMap) return v_flex().w(width).flex_none().gap(6).child(list);
  return v_flex().w(width).flex_none().gap(6)
    .child(sheet)
    .child(txt("[n] settlement · * companion · schematic", 9, c.faint))
    .child(list);
}

/** The MAP screen in the sidebar. `width`: the sidebar's inner width. */
export function mapScreen(width) {
  const c = pal();
  return v_flex().w_full().gap(5)
    .child(btn("map-expand", "OPEN MAP OF LJUBLJANA ⤢", () => open("worldmap")))
    .child(rule("SETTLEMENTS / GAZETTEER"))
    .child(mapPanel(width, "sb", false))
    .child(telemetry(width, "sb"))
    .child(btn("machines", "MANAGE RELAYS", () => run("app.settings", { section: "machines" })));
}

/** The map as a dialog: the map on the left, telemetry on the right. */
export class WorldMap {
  init(_p, cx) {
    this.w = 900;
    watchContext(cx, () => true);
  }
  render() {
    // on_size_change reports window px; everything drawn here is multiplied by the app's zoom
    const side = 300, mapW = Math.max(240, this.w / zoomOf() - side - 14 - 30 - 16);
    return shell("WORLD MAP / RELAY SURVEY", h_flex().gap(14).items_start()
      .child(div().id("worldmap-scroll").flex_1().min_w(0).h_full().overflow_y_scrollbar().child(mapPanel(mapW, "wm")))
      .child(div().id("worldmap-side").w(side).flex_none().h_full().overflow_y_scrollbar().child(telemetry(side - 12, "wm"))))
      .id("worldmap-root")
      .on_size_change((s, cx) => { if (Math.abs(s.width - this.w) > 6) { this.w = s.width; cx.notify(); } });
  }
}
