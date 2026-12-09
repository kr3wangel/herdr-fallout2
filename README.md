# Fallout 2

> **This is kr3wangel's personal fork of [orescek/herdr-fallout2](https://github.com/orescek/herdr-fallout2).**
> See [What this fork adds](#what-this-fork-adds) and [Working on this fork](#working-on-this-fork).
> Everything below those sections is the upstream README.

## What this fork adds

- **Settlements and companions in one list on DATA.** The separate settlement list is gone; each
  settlement is a group header with its companions under it.
  - Click the name to switch to it, the arrow to fold it. The settlement you're viewing always
    stays open, and fold state is remembered.
  - The header shows status counts: `●` working, `◆` needs you, `✓` finished, `○` idle.
  - Hover a header for `↑ ↓` to reorder settlements and `⋯` for its menu (also on right-click):
    switch, new quest, rename, move, close.
  - `+ SETTLEMENT` sits at the bottom of the list.
- **Status-first companion cards.** Each card shows a status label (`WORKING`, `NEEDS YOU`,
  `FINISHED`, `IDLE`) and how long ago its status last changed. Blocked companions get an orange
  edge, and ones idle or finished for over a day are dimmed.
- **Rename companions.** Right-click a companion and choose **Rename companion…**. The name
  replaces Claude's title on DATA and MAP and belongs to the pane, so it survives restarting the
  agent there. Rename to nothing to go back to the title.
- **Vault-Tec settlements.** Right-click a settlement and choose **Assign to Vault-Tec**, then
  use the `VAULT-TEC: ON / OFF` button at the bottom of the sidebar to hide those
  settlements and their companions from DATA and from next/previous companion navigation. The
  settlement you're viewing always shows. While off, the button shows `◆ n` when n of them are
  blocked or finished. MAP and STAT still show everything.
- **Claude by default.** New settlements, quests and splits opened from the layout start
  `claude` instead of a plain shell, so `claude` must be on your `PATH`.
- **Clearance levels in the password trainer.** The hacking game now has four levels: NOVICE
  (4 letters), ADVANCED (5), EXPERT (6) and MASTER (7). Three wins in a row moves you up one
  level, and a loss resets the count. Each board mixes decoys close to the password with random ones.
- **`scripts/sync.sh`**, which installs this repo into Herdr (see below).

## Working on this fork

Herdr doesn't download layouts or mods. It loads whatever is in `~/.config/herdr-app/`. This repo
is the source, and `scripts/sync.sh` copies it there:

```
upstream (orescek)  ──git fetch upstream──▶  this repo  ──scripts/sync.sh──▶  ~/.config/herdr-app/  ◀── Herdr reads this
```

**Install on a new machine**

```sh
git clone https://github.com/kr3wangel/herdr-fallout2.git
cd herdr-fallout2
./scripts/sync.sh
herdr-app do layout.switch '{"name":"fallout2"}'
```

The sync script copies `mods/fallout2/`, `layouts/fallout2.*` and `themes/*.json`, then runs
`herdr-app check` on the mod. Set `HERDR_APP_HOME` to install somewhere other than `~/.config/herdr-app`.

**Make a change:** edit files here, run `./scripts/sync.sh`, then commit. Don't edit the
installed copy in `~/.config/herdr-app/mods/fallout2/`, because the next sync overwrites it.
Herdr updates leave this mod alone; they only replace Herdr's built-in layouts and mods.

**Pull in upstream changes**

```sh
git remote add upstream https://github.com/orescek/herdr-fallout2.git   # once
git fetch upstream
git rebase upstream/main          # replay this fork's commits on top of upstream
./scripts/sync.sh
git push --force-with-lease
```

A conflict comes up only where upstream changed the same lines as this fork. Upstream is itself
a fork of avihut/herdr-fallout, so following it also brings in avihut's changes.

---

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
