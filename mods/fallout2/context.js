// Context-window telemetry for Claude Code companions. Pure: no Herdr imports, so it can be tested.
//
// Claude Code keeps one JSONL transcript per session under ~/.claude/projects/<folder>/, where
// <folder> is the session's working directory with every non-alphanumeric character turned into
// "-". Each assistant line carries the API's `usage`. The context a session holds right now is
// the last main-chain reply's input + cache read + cache creation + output tokens.
// Only those numbers, the model name and the line's timestamp leave the script below.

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

/** `sh -c SCRIPT name <dir>...`: prints the default model, then for each folder its newest
 *  sessions (newest first) and their last few usage records. Reads only; no network. */
export const SCRIPT = String.raw`base="$CLAUDE_CONFIG_DIR"
[ -n "$base" ] || base="$HOME/.claude"
m=$(sed -n 's/.*"model"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' "$base/settings.json" 2>/dev/null | head -n 1)
printf '@@model\t%s\n' "$m"
for d in "$@"; do
  p="$base/projects/$d"
  [ -d "$p" ] || continue
  ls -t "$p"/*.jsonl 2>/dev/null | head -n ` + FILES_PER_DIR + String.raw` | while IFS= read -r f; do
    printf '@@file\t%s\n' "$d"
    tail -c 400000 "$f" | awk '
      function num(s, k,   i, r) { i = index(s, "\"" k "\":"); if (!i) return 0; r = substr(s, i + length(k) + 3, 15); sub(/[^0-9].*/, "", r); return r + 0 }
      index($0, "\"type\":\"assistant\"") {
        u = index($0, "\"usage\":{"); if (!u) next
        s = substr($0, u, 1200)
        side = index($0, "\"isSidechain\":true") ? 1 : 0
        m = ""; i = index($0, "\"model\":\""); if (i) { m = substr($0, i + 9, 80); sub(/".*/, "", m) }
        t = ""; i = index($0, "\"timestamp\":\""); if (i) { t = substr($0, i + 13, 40); sub(/".*/, "", t) }
        printf "@@u\t%d\t%s\t%d\t%d\t%d\t%d\t%s\n", side, m, num(s, "input_tokens"), num(s, "cache_creation_input_tokens"), num(s, "cache_read_input_tokens"), num(s, "output_tokens"), t
      }' | tail -n 6
  done
done
`;

/** Parses SCRIPT's output: { model, dirs: { <dir>: [ {used, model, ts} | null, ... ] } }, each
 *  folder's sessions newest first; null for a session with no usable reading. */
export function parseProbe(stdout) {
  const out = { model: "", dirs: {} };
  let cur = null;
  for (const line of String(stdout ?? "").split("\n")) {
    const f = line.split("\t");
    if (f[0] === "@@model") out.model = (f[1] ?? "").trim();
    else if (f[0] === "@@file") {
      cur = { reading: null };
      (out.dirs[f[1]] ??= []).push(cur);
    } else if (f[0] === "@@u" && cur) {
      if (f[1] === "1") continue; // a sub-agent's reply inside the session, not the session's own context
      const used = Number(f[3]) + Number(f[4]) + Number(f[5]) + Number(f[6]);
      if (!Number.isFinite(used) || used <= 0) continue; // synthetic / error lines carry zeros
      cur.reading = { used, model: f[2] ?? "", ts: f[7] ?? "" }; // the last one wins
    }
  }
  for (const d of Object.keys(out.dirs)) out.dirs[d] = out.dirs[d].map((x) => x.reading);
  return out;
}

/** The context window a reading is measured against. */
export function windowFor(model, used, defaultModel = "") {
  if (CONTEXT_WINDOW > 0) return CONTEXT_WINDOW;
  if (LARGE_MODELS.some((re) => re.test(model) || re.test(defaultModel))) return LARGE_WINDOW;
  return used > STANDARD_WINDOW ? LARGE_WINDOW : STANDARD_WINDOW;
}

/** Pairs agents with sessions. `targets`: [{address, dir, seq}] on one machine. Agents sharing a
 *  folder take its sessions newest first, most recently changed agent first.
 *  Returns { <address>: {used, window, left, pct, model, ts} }. */
export function assign(targets, probe) {
  const result = {};
  const byDir = {};
  for (const t of targets) (byDir[t.dir] ??= []).push(t);
  for (const [dir, list] of Object.entries(byDir)) {
    const sessions = probe.dirs[dir] ?? [];
    list.sort((a, b) => (b.seq ?? 0) - (a.seq ?? 0));
    list.forEach((t, i) => {
      const r = sessions[i];
      if (!r) return;
      const window = windowFor(r.model, r.used, probe.model);
      const left = Math.max(0, window - r.used);
      result[t.address] = { used: r.used, window, left, pct: Math.min(100, Math.round((r.used / window) * 1000) / 10), model: r.model, ts: r.ts };
    });
  }
  return result;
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
