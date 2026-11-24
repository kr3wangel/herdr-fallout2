# Fallout 2

A fork of **[herdr-fallout](https://github.com/avihut/herdr-fallout/tree/main)** by Avihu Turzion.

The main credit goes to him: the Pip-Boy field console, the layout, both holotape games, the
discoveries, the artwork and the writing are all his work. This is that layout with two small
additions, kept as a separate layout (`fallout2`) so the original stays untouched.

## What version 2 adds

- **Context tokens per companion.** The MAP screen lists every settlement, its quests and where
  each companion is. Each Claude Code companion shows the tokens in its context window and what
  is left, with a gauge and a fleet total. Read every 30 seconds, while a Claude Code companion is
  running, from Claude Code's local session logs under `~/.claude/projects/` by one read-only `sh`
  script; only token counts, the model
  name and a timestamp are read. No network.
- **Session names.** Each Claude Code companion shows the name other Claude Code sessions know
  it by (`apertum-e4`, or its title once it has one) on the MAP rows, the DATA and telemetry
  cards and in pane headers, as `t5 Title - apertum-e4`, so you can tell one agent which other
  agent to talk to. Hover for the full session id. Read from Claude Code's registry of running
  sessions, `~/.claude/sessions/<pid>.json`: only the pid, session id, name and folder are taken,
  and the `.key` files beside them are never opened.
- **A map of Ljubljana for quests.** OPEN MAP shows the city in ASCII with a numbered pin per
  settlement and a star per companion. Placement is decorative.

New files: `map.js`, `maplayout.js`, `context.js`. Changed: `main.js` (MAP screen, credits, layout
name) and `kit.js` (the map dialog). Everything else is the original, with the mod name and
shared-state keys renamed to `fallout2`.

## License

MIT, as the original. See [LICENSE](LICENSE), which carries the original copyright notice.
Fallout, Pip-Boy and related names belong to their owners; this is an unofficial fan interface
with no affiliation or endorsement, as the original project's notice states.

## Install

Ask your agent: *Read ~/.config/herdr-app/AGENTS.md, then add this layout:* followed by this
repository's URL. Or copy `layouts/fallout2.json`, `layouts/fallout2.svg`, `mods/fallout2/` and the
two files in `themes/` into `~/.config/herdr-app/` (the themes are the original's, unchanged;
skip them if you already have the original installed), then run `herdr-app check ~/.config/herdr-app/mods/fallout2`, and switch with
`herdr-app do layout.switch '{"name":"fallout2"}'`.

`preview.png` is a mock-up rendered from the mod's code with made-up settlements and agents, not
a capture of a live window. [RECIPE.md](RECIPE.md) is the brief to rebuild it from scratch.
