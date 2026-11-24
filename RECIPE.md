# Fallout 2

A Pip-Boy field console around the real Herdr terminals: an olive instrument bezel, green or amber phosphor controls, a settlement and companion ledger, two holotape games and hidden maintenance records. It is a fork of [herdr-fallout](https://github.com/avihut/herdr-fallout) by Avihu Turzion, whose design all of that is. Version 2 changes one screen: MAP lists every settlement, its quests and where each companion is, shows each Claude Code companion's context tokens used and left and the name other Claude Code sessions know it by, and opens a map of Ljubljana in ASCII with the settlements pinned to its districts.

![Fallout 2](preview.png)

## What you see

Everything outside MAP is the original layout, unchanged: build it from the original's RECIPE.md first, with the mod and layout named `fallout2`, the shared-state keys under `fallout2.`, and the layout button reading "Fallout 2 ▾". In short: a 68px top bar (vault iris, PIP-BOY / HERDR, STAT / INV / DATA / MAP / RADIO, help, layout menu), a 280px left console (240–420px) showing the chosen screen, a 42px quest strip over the native tab terminals (18px pane headers, 10px padding, 8px gap), and a 30px footer. Geist Mono 16 for terminals and UI. Themes `fallout-dark` / `fallout-light`: terminal `#11190f`, phosphor `#a6f58d` (dark) / `#24552a` (light), amber `#ffcd70` / `#71420b`, warning `#ffb875` / `#8a350d`.

The MAP screen in the left console, top to bottom:

- **OPEN MAP OF LJUBLJANA ⤢**, a full-width button.
- **Settlements / gazetteer.** One header line per machine: `◈ LOCAL` (or the machine's name), `relay · layout ready|loading|unavailable`, then a rule. Under it, one 20px line per settlement: its pin `[1]` (inverted when it is the shown space, warning colour when blocked), its name in capitals, the district it is pinned to in faint text, and `◄ YOU` on the shown one. A machine with no spaces says "no settlements".
- Under each settlement, indented 30px, an 18px row per quest: `▣ name` for the selected tab, `□ name` otherwise, `[parked]` when settled. At most 6 quests, then `+N more quests`.
- Under each quest, indented 40px, an 18px row per companion in it: a `*` in its status colour, its address, its title in faint text, then `- apertum-e4` (its Claude Code session name, left out when it equals the title), and on the right `770.3k left` (warning colour under 15% left). The focused companion's row is tinted.
- **Companion telemetry / context.** One card per agent with a 3px left border: status dot and title; `address · session name · status · space › tab`; an 8px gauge filled to the used share with `23% USED`; and `CTX 229.7k / 1M · 770.3k LEFT`. Other agents say `CTX n/a  (Claude Code only)`; a Claude Code agent with no reading says `CTX —  no session log found`.
- **Fleet total**: `601.3k tokens in context across 4 companions`, `2.6M left of 3.2M`, and one faint line saying what context means and that it is not the plan's usage limit.
- **MANAGE RELAYS**, opening the machines settings.

The map dialog (90% × 88% of the window, no frame, titled WORLD MAP / RELAY SURVEY with EJECT ×): on the left, in a 1px bordered sheet, Ljubljana drawn in text rows of the mono font, north up: Šmarna gora and the Sava across the north, the ring road as an outline, Šiška, Bežigrad, Tivoli and Rožnik, the railway and ŽP, Center, the Ljubljanica bending round Grad, Golovec, Moste and BTC, Polje, Vič, Trnovo, Rudnik, Šentvid, Črnuče and Ljubljansko barje. Terrain is faint, names are phosphor. Under the sheet, a one-line legend and the same gazetteer. On the right, a 300px column with the telemetry cards. Two drawings exist: 79 columns × 23 rows when the sheet is at least 441px wide, else 35 × 18. Text size is `floor(width / (cols × 0.62))`, held between 8 and 15.

## How it behaves

- **Pins.** The first ten spaces, in order, take Center, Šiška, Bežigrad, Moste, Vič, Rudnik, Trnovo, Šentvid, Črnuče, Polje. A taken site shows `[n]` (1–9, then A–Z); a free one a faint `·`. Later spaces appear only in the gazetteer, marked `[ ]` and "off the map". Placement is decorative.
- **Companions on the map.** One `*` per agent in that space, up to three, right of the pin, in its status colour: working phosphor and pulsing (opacity 0.35→1 over 1.8s, off under reduced motion), blocked warning, done the theme's `done`, idle faint.
- **Clicks.** A pin or settlement line: `space.select`. A quest row: `space.select` if needed, then `tab.select`. A star, companion row or telemetry card: `agent.focus`. Hovering a pin, star, row or card shows a tooltip; for a companion: context used of window, percent, left, model and the time of its last reply.
- **Context readings and session names.** Every 30s (checked by a 5s timer, first reading at once) the mod runs one read-only `sh` script per machine that has a Claude Code agent, on every screen, because pane headers and DATA show the names too. Readings go to shared `fallout2.ctx` as `{ address: { used, window, left, pct, model, ts } }` and names to `fallout2.peers` as `{ address: { name, sid } }`, each written only when it changes. Nothing runs under `herdr-app check` or without a Claude Code agent.
- **Session names elsewhere.** A pane header reads `t5 Title - apertum-e4`; the DATA companion cards' second line reads `t5 · apertum-e4 · idle · space`. Every companion tooltip ends with `session <name> (<full session id>)`.
- **Pairing a terminal with its session.** In order: by pid (a process id Herdr reports for the terminal is the session's own or one above it, and belongs to one live session only); by title (the terminal's title is the session's name, one of each); by folder when exactly one unpaired agent and one unpaired live session share it. Anything left gets a reading by recency (newest session to the most recently changed agent) and no name.
- **What a reading is.** `used` = input + cache creation + cache read + output tokens of the session's last main-chain assistant reply. `window` = 1,000,000 when the model name or Claude Code's default model contains `[1m]` or `used` is over 200,000, else 200,000; `CONTEXT_WINDOW` in `context.js` forces one size.
- Statuses, games, discoveries, phosphor and motion toggles, menus and the footer's network and battery readings behave as in the original.

## Built from

- **Layout** `layouts/fallout2.json`: the original's tree with `"mod": "fallout2"` in all five blocks and preview `layouts/fallout2.svg`.
- **Mod** `mods/fallout2`, eleven roles by `props.role`: the original's ten plus `worldmap`. Original files `main.js`, `kit.js`, `games.js`, `game.js`, `telemetry.js`, `assets/`.
- **`map.js`**: `peerName(address)` and `withPeer(title, address)` for the names, `mapPanel(width, prefix, withMap)` (the drawing and the gazetteer, or the gazetteer alone), `telemetry(width, prefix)`, `mapScreen(width)` for the sidebar, the `WorldMap` role, and `watchContext(cx, active)`. Uses `spaces`, `agents`, `panes` (each agent's `cwd`), `terminals` (any numeric `…pid` field, two levels deep), `machines`, `settings` (zoom), `theme`, `shared` / `setShared`, `checking`, `exec` (with `on` for other machines, 10s timeout), and `run`: `space.select`, `tab.select`, `agent.focus`, `app.settings`.
- **`maplayout.js`** (pure): the two drawings as arrays of strings, `(a)`…`(j)` marking the sites; `fitArt(width)`; `compose(art, pins)` returns each row as segments `{ text, kind: art | label | free | pin | unit }`, drawn as an `h_flex` of text divs, so pins and stars are ordinary clickable elements and nothing depends on pixel positions.
- **`context.js`** (pure): the `sh` script, `dirFor(cwd)`, `parseProbe`, `assign`, `windowFor`, `fmtTokens`, `summarize`.
- **The script** reads `$CLAUDE_CONFIG_DIR` or `~/.claude`: the `"model"` line of `settings.json`; then each `sessions/*.json` (never the `.key` files beside them) whose pid is alive, printing its pid, the six pids above it (`ps -o ppid=`), session id, name and folder, and the usage of `projects/*/<session id>.jsonl`; then for each folder `projects/<cwd with every non-alphanumeric character as "-">/` the 4 newest `*.jsonl`, taking the last 400,000 bytes of each through `awk` and printing only, per assistant line with a `"usage":{`: sidechain flag, model, the four token counts and the timestamp. Agents sharing a folder take its sessions newest first, most recently changed agent (`seq`) first.
- **`kit.js`** change: `open("worldmap")` opens the dialog with `width: 0.9, height: 0.88`. **`main.js`** changes: the MAP branch calls `mapScreen`, the sidebar measures itself with `on_size_change`, a CREDITS section in the manual, `fallout2` in the layout titles.
- **Programs run:** `sh` (with `ls`, `tail`, `awk`, `sed`, `head`, `ps`, `basename`, `tr`) for context and names, plus the original's `/usr/sbin/scutil --nwi` and `/usr/bin/pmset -g batt`. **Files read outside the mod:** Claude Code's settings, session registry and session logs, as above. **Network:** none.

## Watch out

- `on_size_change` reports window pixels, but everything a mod draws is multiplied by the app's zoom. Divide the reported width by `settings().zoom` before laying out, or the content is clipped on the right at any zoom above 1.
- Spaces inside the drawing must be no-break spaces (` `), or leading runs can be trimmed and rows shift.
- Leave the three cells after every site blank in the drawing. Stars are written there and would eat a label. The drawing's width must allow `[n]***` at its rightmost site.
- Classify letters with an explicit character set, not `\p{L}`.
- Match `"usage":{`, `"type":"assistant"` and the token keys as literal text with their quotes. Inside a message's text they are escaped, so a reply that talks about tokens cannot be mistaken for a usage record. Skip lines with `"isSidechain":true` (sub-agents) and readings that sum to zero (synthetic error lines).
- Do not send whole transcript lines back to the mod: one user line can be hundreds of kilobytes. Extract the numbers in `awk`.
- Write `fallout2.ctx` only when it changed: `setShared` re-renders every mod.
- The window size is a guess below 200,000 tokens on a 1M model unless the model name says so.
- A session's name is not derived from its id: read it from the registry. Never read or print anything else from a registry file, and never open the `.key` files.
- Shells and Herdr's own processes sit above several sessions at once, so a pid counts for pairing only when it belongs to exactly one live session. Never give a name on a guess: two unpaired agents in one folder with two live sessions get no names.
- Registry files outlive their process: skip any whose pid is not alive.
- The mono font must draw Š, Č, Ž and `·` at the same width as ASCII, or rows drift. If they do, write the names without carons.
- Context is read for Claude Code only.

## Done when

- `herdr-app check mods/fallout2` passes and `herdr-app status` shows no Fallout errors with the layout shown.
- MAP shows no drawing in the sidebar: the open-map button, every space under its machine with its pin and district, its tabs, and each agent under its tab.
- OPEN MAP shows Ljubljana with one pin per space in the order above and one star per agent; clicking a pin selects that space, clicking a star focuses that agent.
- With a Claude Code agent running, within 30s of opening MAP its row shows tokens left and its card `CTX used / window · left`, and the numbers move after its next reply.
- With an agent that is not Claude Code, its card says `CTX n/a  (Claude Code only)`.
- At zoom 1.2 nothing in the sidebar is clipped on the right.
- A Claude Code agent's pane header reads `t5 Title - name`, where the name is the one another Claude Code session lists for it as a peer; its DATA card and MAP row show the same name.
- With no Claude Code agent running, no `sh` runs.
- Everything in the original's "Done when" still holds.
