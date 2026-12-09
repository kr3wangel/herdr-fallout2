# DATA screen: settlements as groups, status-first agent cards

Date: 2026-12-09
Scope: `mods/fallout2/main.js`, `mods/fallout2/kit.js` (only if a helper fits better there), one new pure module.

## Problem

The DATA sidebar shows a `SETTLEMENTS / WORKSPACES` list above the companion groups. The list
is only used to open, switch or close a settlement, which is rare, but it takes the top third of
the sidebar. Groups can't be reordered. Agent cards show status as a plain word, so a blocked
agent doesn't stand out, and there's no sense of how stale an agent is.

## Design

### 1. Layout

- Remove the `SETTLEMENTS / WORKSPACES` rule and the settlement cards from the DATA branch of
  `Sidebar.render`.
- One rule, `SETTLEMENTS / COMPANIONS`, then one group per settlement in `spaces()` order.
- Every settlement gets a group, including settlements with no agents. An empty group shows the
  header with `no agents yet` (faint) on the right and has no fold arrow.
- `+ SETTLEMENT` (existing `btn("new-space", …)`, same action) moves to the bottom of the list.
- Agents whose space isn't in `spaces()` still render ungrouped at the end, as today.
- Keep the `No agents reporting status.` line when there are no agents at all.

### 2. Group header

One row: `[fold] NAME  …  [counts] [↑ ↓ ⋯ on hover]`.

- **Click targets:** the row itself has no `on_click`. The arrow, the name, `↑`, `↓` and `⋯` are
  separate elements with their own `on_click`, each calling `cx.stop_propagation()` (pattern at
  `main.js` `vault-iris`). Right-click on the row opens the menu and also stops propagation.
- **Fold arrow** `▸`/`▾` (faint). Clicking the arrow toggles fold, stored in
  `shared("fallout2.folded")` exactly as today. The active settlement shows `▣` instead and
  can't fold (today's rule). Empty settlements show no arrow and can't fold.
- **Name** in uppercase. Clicking the name runs `space.select {id}`; on the active settlement
  it does nothing.
- **Counts** right-aligned, only non-zero ones, in this order:
  `● n` working (ink), `◆ n` blocked (danger), `✓ n` done (ink), `○ n` idle (faint).
  These replace today's `· N agents` text and today's collapsed-group `signal()`.
- **Reorder:** `↑` and `↓` (faint) move the settlement past its neighbour **on the same machine**
  (`s.machine`; `space.move` stays inside a machine's block). The neighbour is the previous/next
  entry in `spaces()` with the same `machine`. The command is `space.move {id, index: neighbour.index}`
  using `SpaceInfo.index`. Hide `↑` when there's no previous same-machine neighbour, `↓` when
  there's no next one. If the command is refused, do nothing.
- **Hover:** `↑ ↓ ⋯` show only while the header row is hovered. There is no group-hover styling,
  so put `.on_hover((hovered, cx) => …)` on the whole header row, keep the hovered space id on the
  `Sidebar` instance, `cx.notify()`, and render the controls conditionally. `companions()` takes
  that id as an argument. Only clear it when the hover-out is for the same id, so moving onto the
  child buttons doesn't flicker.
- **Menu:** right-click on the header, or clicking `⋯`, opens
  `menu("space", {id, canUp, canDown, active})`. The `space` menu becomes, in order:
  `Switch here` (omitted when `active`), `New quest`, `Rename settlement…`, `Move up` (only if
  `canUp`), `Move down` (only if `canDown`), `Close settlement…`. The move entries look up the
  neighbour from `spaces()` the same way the arrows do (share one helper).

### 3. Agent card

Replaces `agentCard(a)`. It builds its own element (the shared `card()` helper has no
right-aligned slots), with the same padding, left border, hover and colors as `card()`.

- **Line 1:** `signal(a.status)` square, title (`agentName(a)`, truncates), status label on the right:
  `WORKING` (ink), `NEEDS YOU` (danger) for `blocked`, `FINISHED` (ink) for `done`, `IDLE` (faint).
- **Line 2 (faint):** `address · peerName` (peer name only when present, as today), and on the
  right `ago(a.since, Date.now())`. If `a.since` is null, show nothing on the right.
- **Blocked:** left border uses `danger` instead of `edge`.
- **Focused:** unchanged (ink border, `selected` background).
- **Dimmed:** if `isStale(a, now)`, render the whole card (border included) at `.opacity(0.55)`.
  Never dim the focused agent. Agents with `since: null` never dim.
- Click (`goAgent`) and right-click (`menu("agent", …)`) unchanged.

### 4. Time refresh

`Sidebar.init` adds `cx.timer.every(30000, …)` that calls `cx.notify()` only when
`shared("fallout2.section")` is DATA (or unset), so the relative times move without re-rendering
other screens. No other data source is added; `since` comes from Herdr's `agents()`.

### 5. Pure helpers (new file `mods/fallout2/sidebar.js`, no Herdr imports)

- `ago(since, now)` → string. `null`/`undefined` → `""`. Under 10s → `now`. Under 60s →
  `Ns ago`. Under 60m → `Nm ago`. Under 24h → `Nh ago`. Otherwise `Nd ago`. All values floor.
  A future `since` (clock skew) → `now`.
- `groupCounts(agents)` → `{working, blocked, done, idle}` integers; unknown statuses ignored.
- `isStale(agent, now)` → true when status is `idle` or `done`, `since` is set, and
  `now - since > 24h`.

### 6. Testing

- A `node` script (not committed unless small and clean, e.g. `mods/fallout2/sidebar.test.mjs`
  run with `node --test`) covering `ago` boundaries (null, future, 9s, 10s, 59s, 60s, 59m, 60m,
  23h, 24h), `groupCounts`, and `isStale`.
- `herdr-app check` on the mod passes.
- After sync, a `herdr-app shot` of the DATA screen shows the groups, counts and cards.

## Out of scope

- A last-message preview (would require reading conversation text from Claude logs).
- The context-window gauge on cards (still on MAP).
- Drag-and-drop reordering.
- Changes to STAT, MAP, INV, RADIO screens.

## Addendum: Vault-Tec settlements (hide/show)

Some settlements are side projects the user wants out of the DATA list most of the time, without
the UI saying what they are. They're called **Vault-Tec** settlements.

- **Marking:** the `space` menu gains `Assign to Vault-Tec` / `Unassign from Vault-Tec` (one or the
  other, by current state), placed just before `Close settlement…`. Stored as a list of space ids in
  `shared("fallout2.vaulttec")`, like `fallout2.folded`.
- **Toggle:** a third bottom button after PHOSPHOR, same `btn()` style:
  `VAULT-TEC: SHOWN` / `VAULT-TEC: HIDDEN`, flipping `shared("fallout2.vaulttecHidden")` (boolean,
  default false = shown). When hidden and any agent in a hidden settlement is `blocked` or `done`,
  the label appends ` ◆ n` (n = that count).
- **When hidden:** Vault-Tec settlements (header and agents) are left out of the DATA list, and
  their agents are left out of `setAgentOrder(...)` so next/prev agent navigation skips them. The
  active settlement is always shown even if it's Vault-Tec. Ungrouped agents (unknown space) are
  unaffected.
- **Unchanged:** MAP, STAT, the footer objectives count, Herdr's own space switching, and the
  `↑ ↓` neighbour logic (moves still count hidden settlements as neighbours; that's acceptable).
- **Pure helper** in `sidebar.js`: `visibleSpaces(spaces, vaultIds, hidden)` returns spaces to show
  (all when `!hidden`; otherwise those not in `vaultIds`, plus the active one). Unit-test it.
