// Context-window telemetry for Claude Code companions. Pure: no Herdr imports, so it can be tested.
//
// Claude Code keeps one JSONL transcript per session under ~/.claude/projects/<folder>/, where
// <folder> is the session's working directory with every non-alphanumeric character turned into
// "-". Each assistant line carries the API's `usage`. The context a session holds right now is
// the last main-chain reply's input + cache read + cache creation + output tokens.
// Only those numbers, the model name and the line's timestamp leave the script below.
//
// Claude Code also keeps a registry of running sessions, ~/.claude/sessions/<pid>.json, with each
// session's id, folder and the name other sessions know it by ("apertum-e4", or the title once
// it has one). That name is what the map shows beside a companion, and the pid is how a session
// is matched to its terminal.

/** 0 = automatic. Set to e.g. 200000 or 1000000 to force every companion's window size. */
export const CONTEXT_WINDOW = 0;
export const STANDARD_WINDOW = 200000;
export const LARGE_WINDOW = 1000000;
/** Model names (regular expressions) that always have the large window. */
export const LARGE_MODELS = [/\[1m\]/i];
/** Sessions looked at per folder: more agents than this in one folder show no reading. */
export const FILES_PER_DIR = 4;

/** The project folder name Claude Code uses for a working directory. */
export function dirFor(cwd) {
  return String(cwd ?? "").replace(/[^a-zA-Z0-9]/g, "-");
}

/** `sh -c SCRIPT name <dir>...`: prints the default model; then Claude Code's live sessions from
 *  its registry (`sessions/<pid>.json`: pid, the pids above it, session id, peer name, folder) with
 *  each one's last usage records; then for each folder its newest sessions (newest first) and
 *  theirs. Reads only; no network. It opens only `*.json` in the registry, never the `.key` files
 *  beside them, and takes four fields from each. */
export const SCRIPT = String.raw`base="$CLAUDE_CONFIG_DIR"
[ -n "$base" ] || base="$HOME/.claude"
m=$(sed -n 's/.*"model"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' "$base/settings.json" 2>/dev/null | head -n 1)
printf '@@model\t%s\n' "$m"
scan() {
  tail -c 400000 "$1" | awk '
    function num(s, k,   i, r) { i = index(s, "\"" k "\":"); if (!i) return 0; r = substr(s, i + length(k) + 3, 15); sub(/[^0-9].*/, "", r); return r + 0 }
    index($0, "\"type\":\"assistant\"") {
      u = index($0, "\"usage\":{"); if (!u) next
      s = substr($0, u, 1200)
      side = index($0, "\"isSidechain\":true") ? 1 : 0
      m = ""; i = index($0, "\"model\":\""); if (i) { m = substr($0, i + 9, 80); sub(/".*/, "", m) }
      t = ""; i = index($0, "\"timestamp\":\""); if (i) { t = substr($0, i + 13, 40); sub(/".*/, "", t) }
      printf "@@u\t%d\t%s\t%d\t%d\t%d\t%d\t%s\n", side, m, num(s, "input_tokens"), num(s, "cache_creation_input_tokens"), num(s, "cache_read_input_tokens"), num(s, "output_tokens"), t
    }' | tail -n 6
}
for j in "$base"/sessions/*.json; do
  [ -f "$j" ] || continue
  pid=$(sed -n 's/.*"pid":\([0-9][0-9]*\).*/\1/p' "$j" | head -n 1)
  sid=$(sed -n 's/.*"sessionId":"\([^"]*\)".*/\1/p' "$j" | head -n 1)
  [ -n "$pid" ] && [ -n "$sid" ] || continue
  ps -p "$pid" >/dev/null 2>&1 || continue
  name=$(sed -n 's/.*"name":"\([^"]*\)".*/\1/p' "$j" | head -n 1)
  cwd=$(sed -n 's/.*"cwd":"\([^"]*\)".*/\1/p' "$j" | head -n 1)
  chain=""; p="$pid"
  for i in 1 2 3 4 5 6; do
    p=$(ps -o ppid= -p "$p" 2>/dev/null | tr -d ' ')
    [ -n "$p" ] && [ "$p" -gt 1 ] || break
    chain="$chain,$p"
  done
  printf '@@s\t%s\t%s\t%s\t%s\t%s\n' "$pid" "$chain" "$sid" "$name" "$cwd"
  f=$(ls "$base"/projects/*/"$sid".jsonl 2>/dev/null | head -n 1)
  [ -n "$f" ] || continue
  printf '@@file\t-\t%s\n' "$sid"
  scan "$f"
done
for d in "$@"; do
  p="$base/projects/$d"
  [ -d "$p" ] || continue
  ls -t "$p"/*.jsonl 2>/dev/null | head -n ` + FILES_PER_DIR + String.raw` | while IFS= read -r f; do
    b=$(basename "$f" .jsonl)
    printf '@@file\t%s\t%s\n' "$d" "$b"
    scan "$f"
  done
done
`;

/** Parses SCRIPT's output: { model, sessions: [{pid, pids, sid, name, cwd}], bySid: { <sid>:
 *  reading }, dirs: { <dir>: [ {used, model, ts, sid} | null, ... ] } }. `pids`: the session's
 *  own pid and the pids above it. Each folder's sessions are newest first; null for a session
 *  with no usable reading. A reading is {used, model, ts}. */
export function parseProbe(stdout) {
  const out = { model: "", sessions: [], bySid: {}, dirs: {} };
  let cur = null;
  for (const line of String(stdout ?? "").split("\n")) {
    const f = line.split("\t");
    if (f[0] === "@@model") out.model = (f[1] ?? "").trim();
    else if (f[0] === "@@s") {
      const pid = Number(f[1]);
      out.sessions.push({ pid, pids: [pid, ...String(f[2] ?? "").split(",").filter(Boolean).map(Number)], sid: f[3] ?? "", name: f[4] ?? "", cwd: f[5] ?? "" });
    } else if (f[0] === "@@file") {
      cur = { sid: f[2] ?? "", reading: null };
      if (f[1] !== "-") (out.dirs[f[1]] ??= []).push(cur);
    } else if (f[0] === "@@u" && cur) {
      if (f[1] === "1") continue; // a sub-agent's reply inside the session, not the session's own context
      const used = Number(f[3]) + Number(f[4]) + Number(f[5]) + Number(f[6]);
      if (!Number.isFinite(used) || used <= 0) continue; // synthetic / error lines carry zeros
      cur.reading = { used, model: f[2] ?? "", ts: f[7] ?? "" }; // the last one wins
      if (cur.sid) out.bySid[cur.sid] = cur.reading;
    }
  }
  for (const d of Object.keys(out.dirs)) out.dirs[d] = out.dirs[d].map((x) => (x.reading ? { ...x.reading, sid: x.sid } : null));
  return out;
}

/** The context window a reading is measured against. */
export function windowFor(model, used, defaultModel = "") {
  if (CONTEXT_WINDOW > 0) return CONTEXT_WINDOW;
  if (LARGE_MODELS.some((re) => re.test(model) || re.test(defaultModel))) return LARGE_WINDOW;
  return used > STANDARD_WINDOW ? LARGE_WINDOW : STANDARD_WINDOW;
}

/** Pairs agents with sessions. `targets`: [{address, dir, seq, pids?, title?}] on one machine;
 *  `pids`: process ids Herdr reports for that terminal.
 *  A live session from the registry is paired exactly, in this order: by pid (the terminal's pid
 *  is the session's or one above it, and that pid belongs to one session only), then by title
 *  (the terminal's title is the session's name, one of each), then by folder when exactly one
 *  unpaired agent and one unpaired live session share it. What is left falls back to the folder's
 *  sessions newest first, most recently changed agent first: a reading, but no name.
 *  Returns { readings: { <address>: {used, window, left, pct, model, ts} },
 *            peers: { <address>: {name, sid} } }. */
export function assign(targets, probe) {
  const readings = {}, peers = {};
  const sessions = probe.sessions ?? [], bySid = probe.bySid ?? {};
  const reading = (r) => {
    const window = windowFor(r.model, r.used, probe.model);
    return { used: r.used, window, left: Math.max(0, window - r.used), pct: Math.min(100, Math.round((r.used / window) * 1000) / 10), model: r.model, ts: r.ts };
  };
  const taken = new Set(), done = new Set();
  const pair = (t, s) => {
    taken.add(s.sid); done.add(t.address);
    peers[t.address] = { name: s.name, sid: s.sid };
    if (bySid[s.sid]) readings[t.address] = reading(bySid[s.sid]);
  };
  // 1. by pid: only pids that belong to exactly one live session count
  const owners = new Map();
  for (const s of sessions) for (const pid of s.pids) owners.set(pid, owners.has(pid) ? null : s);
  for (const t of targets) {
    const found = [...new Set((t.pids ?? []).map((pid) => owners.get(pid)).filter(Boolean))];
    if (found.length === 1 && !taken.has(found[0].sid)) pair(t, found[0]);
  }
  // 2. by title
  for (const t of targets) {
    if (done.has(t.address) || !t.title) continue;
    const same = sessions.filter((s) => !taken.has(s.sid) && s.name === t.title);
    if (same.length === 1 && targets.filter((o) => !done.has(o.address) && o.title === t.title).length === 1) pair(t, same[0]);
  }
  // 3. by folder, when there is no choice to make
  for (const t of targets) {
    if (done.has(t.address)) continue;
    const here = sessions.filter((s) => !taken.has(s.sid) && dirFor(s.cwd) === t.dir);
    if (here.length === 1 && targets.filter((o) => !done.has(o.address) && o.dir === t.dir).length === 1) pair(t, here[0]);
  }
  // 4. the rest: a reading by recency, no name
  const byDir = {};
  for (const t of targets) if (!done.has(t.address)) (byDir[t.dir] ??= []).push(t);
  for (const [dir, list] of Object.entries(byDir)) {
    const free = (probe.dirs[dir] ?? []).filter((r) => !r || !taken.has(r.sid));
    list.sort((a, b) => (b.seq ?? 0) - (a.seq ?? 0));
    list.forEach((t, i) => { if (free[i]) readings[t.address] = reading(free[i]); });
  }
  return { readings, peers };
}

/** 950 -> "950", 229700 -> "229.7k", 1000000 -> "1M", 1250000 -> "1.25M". */
export function fmtTokens(n) {
  if (!Number.isFinite(n)) return "—";
  if (n < 1000) return String(Math.round(n));
  if (n < 999950) return (Math.round(n / 100) / 10).toString() + "k";
  return (Math.round(n / 10000) / 100).toString() + "M";
}

/** Fleet totals over the readings shown. */
export function summarize(ctx) {
  const list = Object.values(ctx ?? {});
  return { count: list.length, used: list.reduce((n, e) => n + e.used, 0), left: list.reduce((n, e) => n + e.left, 0), window: list.reduce((n, e) => n + e.window, 0) };
}
