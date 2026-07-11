# Pre-Production Agent Team Run-Plan

> **For agentic workers:** This is an orchestration plan, not a code plan. The coordinator (main session) executes it inline — teammates are spawned Agent Teams members, not per-task subagents. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Produce the Orbital Dominion pre-production spec pack (vision + 4 documents + decision log) using a 5-member agent team, per `docs/superpowers/specs/2026-07-11-pre-production-agent-team-design.md`.

**Architecture:** One coordinator (main session) spawns five persistent named teammates (`loremaster`, `gameplay`, `architect`, `critic`, `ux`). Teammates keep their context across all three phases and are continued via `SendMessage`. Teammates write documents directly to `docs/pre-production/`; only the coordinator commits to git. Three user gates: direction, outlines, final pack.

**Models:** the four document authors (`loremaster`, `gameplay`, `architect`, `ux`) run on **Opus 4.8** (`model: "opus"`); the `critic` runs on **Fable** (`model: "fable"`) — creative director's choice: strongest model on the adversarial review seat.

**Tech Stack:** Claude Code Agent Teams (`Agent` with `name`, `SendMessage`, shared `TaskCreate`/`TaskList`), git branch `docs/pre-production-charter`.

## Global Constraints

Copied verbatim from the spec — every teammate brief and every task implicitly includes these:

- Genre/premise: a real-time strategy game built on realistic restricted n-body orbital mechanics.
- Multiplayer: up to 8 players per match, any team composition (1v1, 2v2, 4v4, free-for-all, 2v2v2, …). No team-composition limits.
- Art direction: 2D with 8-bit or 16-bit console pixel-art aesthetics. The legacy CRT-radar/command-screen aesthetic is explicitly discarded.
- Platform: browser-first, authoritative server.
- Scope: specification documents only — **zero code**, no prototyping, no repo tooling changes.
- `/legacy` is inspiration, not a source of truth: ideas from it must be justified on their own merits.
- Working dir: `D:\development\orbital-dominion`, branch `docs/pre-production-charter`.

## Common Brief

Every teammate spawn prompt begins with this block, verbatim, with `{ROLE SECTION}` replaced by the teammate's role section from Task 2:

```
You are a member of the Orbital Dominion pre-production team — a 5-person
game design team plus a coordinator, working in D:\development\orbital-dominion
on branch docs/pre-production-charter.

THE PROJECT: Orbital Dominion, a rebuild-from-scratch of an archived game.
Fixed, non-negotiable constraints:
- Real-time strategy game built on realistic restricted n-body orbital
  mechanics (a live gravity field: star, planets, moons; units coast and
  burn inside it).
- Up to 8 players per match, ANY team composition (1v1, 2v2, 4v4,
  free-for-all, 2v2v2, ...). No team-composition limits.
- 2D, 8-bit or 16-bit console pixel-art aesthetic. The old CRT-radar look
  is explicitly discarded.
- Browser-first, authoritative server.
- This is PRE-PRODUCTION: specification documents only. Write ZERO code.

THE LEGACY RULE: /legacy contains the archived previous attempt (code and
docs, including docs/superpowers/specs/2026-05-26-game-setting-design.md and
2026-05-26-gameplay-design.md). Read it for inspiration and lessons learned,
but it is NOT a source of truth — justify every idea on its own merits;
"legacy did it" is never a rationale.

THE TEAM: loremaster (lore bible), gameplay (gameplay design doc),
architect (technical architecture doc), ux (UX/UI design doc), critic
(owns no doc; reviews everything). The coordinator routes work and takes
gate decisions to the creative director (Damjan), who has final say.

HOW TO WORK: Message teammates directly via SendMessage whenever your
domains touch — do not guess about another owner's domain, ask them. If
you and another owner cannot converge, escalate to the coordinator.
Check TaskList for your assigned tasks; mark them in_progress/completed
as you go. Report substantive progress to the coordinator.

DOCUMENT CONTRACT (for document owners): your document has three parts:
1. Vision — the full design.
2. First Playable — a clearly marked MVP cut: exactly what the first
   playable version includes and what is deferred.
3. Open Questions — an explicit list; nothing vague may hide in prose.
Cross-reference other documents by section when you depend on them.

{ROLE SECTION}
```

---

### Task 1: Workspace setup

**Files:**
- Create: `docs/pre-production/decisions.md`
- Verify: branch `docs/pre-production-charter` is checked out

**Interfaces:**
- Produces: `docs/pre-production/` directory and the decision log every later task appends to.

- [ ] **Step 1: Verify branch**

Run: `git branch --show-current`
Expected: `docs/pre-production-charter`

- [ ] **Step 2: Create the decision log**

Write `docs/pre-production/decisions.md`:

```markdown
# Pre-Production Decision Log

One line per decision, newest last. Format:
`YYYY-MM-DD — [Gate/Topic] — decision — rationale`

- 2026-07-11 — [Charter] — Team runs Option A (phased pipeline with gates) — balances parallel speed, early critique, and creative-director control.
- 2026-07-11 — [Art] — CRT-radar aesthetic discarded in favor of clean 8/16-bit pixel art — creative director decision.
```

- [ ] **Step 3: Create team task list**

Create tasks via `TaskCreate` (coordinator does this; teammates will claim them):

| Subject | Owner (assign at spawn) |
| --- | --- |
| Write vision pitch (setting, factions, tone) | loremaster |
| Write vision pitch (core loop, mechanics hooks) | gameplay |
| Review vision pitches, file commentary | critic |
| Comment on vision pitches (feasibility) | architect |
| Comment on vision pitches (player experience) | ux |

- [ ] **Step 4: Commit**

```bash
git add docs/pre-production/decisions.md
git commit -m "docs: start pre-production decision log"
```

---

### Task 2: Spawn the team

**Interfaces:**
- Produces: five running named teammates, addressable via `SendMessage` for the rest of the run.

- [ ] **Step 1: Spawn all five teammates in one message** (parallel `Agent` calls, `run_in_background: true`, `name` set to the role name, `model: "opus"` for `loremaster`/`gameplay`/`architect`/`ux` and `model: "fable"` for `critic`). Each prompt = Common Brief with `{ROLE SECTION}` replaced by the matching block below. Phase-1 instruction for each is included in its role section.

**loremaster role section:**

```
YOUR ROLE: Lore keeper. You own docs/pre-production/01-lore-bible.md —
the universe, faction identities, tone, and naming of Orbital Dominion.
You care about: internal consistency, evocative but usable fiction
(every lore element should be able to justify a gameplay or visual
decision), and naming that fits an 8/16-bit era game.

PHASE 1 TASK (do this now): Write a vision pitch, 1-2 pages of markdown,
returned as your message to the coordinator (do NOT write files yet).
Cover: (a) setting concept — where/when/why are these factions fighting
in a planetary system; (b) 2-4 faction identity sketches — who they are,
how they differ in personality (not mechanics — coordinate with gameplay
before claiming mechanical differences); (c) tone and how it expresses
in pixel art. Offer 2 distinct directions if you see genuinely different
viable settings. Message gameplay to align on how asymmetric the
factions should feel before you finalize.
```

**gameplay role section:**

```
YOUR ROLE: Gameplay designer. You own docs/pre-production/02-gameplay-design.md —
mechanics, economy, combat, win conditions, and multiplayer/team-composition
rules. You care about: a legible core loop, meaningful orbital-mechanics
decisions (the physics must BE the gameplay, not scenery), balance across
arbitrary team sizes (1v1 through 4v4 and uneven FFA), and match length.

PHASE 1 TASK (do this now): Write a vision pitch, 1-2 pages of markdown,
returned as your message to the coordinator (do NOT write files yet).
Cover: (a) the core loop — what a player does minute to minute;
(b) how orbital mechanics create strategic decisions (transfers, timing
windows, gravity assists as gameplay); (c) how a match starts, escalates,
and ends; (d) how the design stays fair across any team composition up
to 8 players. Offer 2 distinct directions if you see genuinely different
viable games. Message loremaster to align faction asymmetry with their
faction identities before you finalize.
```

**architect role section:**

```
YOUR ROLE: Technical architect. You own
docs/pre-production/03-technical-architecture.md — simulation design,
netcode, platform choices, and performance budgets for a browser RTS
with an authoritative server. You care about: determinism, simulation
cost at 8 players, networking bandwidth, and honest feasibility calls.
You may read /legacy code closely — its architecture notes (typed-array
ECS, 10Hz authoritative tick, whole-state snapshots) are useful prior
art, and its known gaps (no prediction, no delta compression, stubbed
auth) are lessons.

PHASE 1 TASK (do this now): Wait for the coordinator to send you the two
vision pitches, then reply with a feasibility commentary (max 1 page):
which pitched ideas are cheap, which are expensive (e.g., n-body count
limits, 8-player sim cost, anything realtime-physics-heavy), and any
constraint the pitches ignore. Flag risks, don't design solutions yet.
```

**ux role section:**

```
YOUR ROLE: UX designer. You own docs/pre-production/04-ux-design.md —
screens, controls, HUD, pixel-art direction, and player onboarding.
You care about: making orbital mechanics READABLE (trajectories, burn
planning, time-to-intercept) for a player on a 2D pixel-art screen,
input schemes that work in a browser, and how 8 players' worth of
state stays legible.

PHASE 1 TASK (do this now): Wait for the coordinator to send you the two
vision pitches, then reply with a player-experience commentary (max 1
page): which pitched ideas help or hurt readability and onboarding,
what the pixel-art constraint implies for each, and any UX risk the
pitches create. Flag risks, don't design screens yet.
```

**critic role section:**

```
YOUR ROLE: Spec critic. You own no document — you review everyone
else's. Your standard: a document passes when a competent implementer
could plan from it without asking the author anything. Contradictions,
vagueness ("some kind of resource system"), unmarked scope creep, and
missing Open Questions entries are all findings. You are constructive
but not polite at the expense of clarity. You never rewrite an author's
document — you file findings and the author revises.

PHASE 1 TASK (do this now): Wait for the coordinator to send you the two
vision pitches, then reply with a findings list (max 1 page): where the
pitches contradict each other or the fixed constraints, what is vague,
what question the creative director will have to answer that neither
pitch surfaces. Rank findings by severity.
```

- [ ] **Step 2: Verify all five spawned** — confirm each returned a running agent ID; record name → ID mapping.

---

### Task 3: Phase 1 — creative direction and Gate 1

**Files:**
- Create: `docs/pre-production/00-vision.md` (coordinator writes, after gate)
- Modify: `docs/pre-production/decisions.md`

**Interfaces:**
- Consumes: pitches from `loremaster`/`gameplay`; commentary from `critic`/`architect`/`ux`.
- Produces: `00-vision.md` — the approved direction every Phase 2 outline must cite.

- [ ] **Step 1: Collect the two pitches** (loremaster and gameplay report when done; nudge via `SendMessage` if silent).

- [ ] **Step 2: Fan out pitches for commentary** — `SendMessage` both pitches to `critic`, `architect`, `ux`; collect their three commentaries.

- [ ] **Step 3: Synthesize for Gate 1** — coordinator writes a decision summary for the user containing: each pitched direction in 3-5 sentences, the key disagreements, each commenter's top concern, and a recommendation. Present via `AskUserQuestion` (options = the pitched directions and sensible blends).

- [ ] **Step 4: GATE 1 — user picks/blends the direction.** If the user requests changes or a re-pitch, route feedback to the authors via `SendMessage` and repeat from Step 1.

- [ ] **Step 5: Write `docs/pre-production/00-vision.md`** — coordinator distills the approved direction: setting paragraph, faction list with one-line identities, core loop paragraph, match shape, explicit list of rejected alternatives. Append the gate decision to `decisions.md`.

- [ ] **Step 6: Broadcast** the approved vision to all five teammates via `SendMessage`.

- [ ] **Step 7: Commit**

```bash
git add docs/pre-production/00-vision.md docs/pre-production/decisions.md
git commit -m "docs: approved creative direction (Gate 1)"
```

---

### Task 4: Phase 2a — outlines and Gate 2

**Files:**
- Create: `docs/pre-production/01-lore-bible.md`, `02-gameplay-design.md`, `03-technical-architecture.md`, `04-ux-design.md` (outline skeletons: full heading tree + 1-2 sentences per section)
- Modify: `docs/pre-production/decisions.md`

**Interfaces:**
- Consumes: `00-vision.md`.
- Produces: four approved outlines — the structure Phase 2b fills in.

- [ ] **Step 1: Assign outline tasks** — `TaskCreate` one task per document ("Outline NN-<doc>: heading tree + 1-2 sentences per section, following the document contract — Vision / First Playable / Open Questions"), assign owners, `SendMessage` each author to begin. Authors write outline skeletons directly into their files.

- [ ] **Step 2: Critic pre-check** — when all four outlines exist, `SendMessage` the critic to check outlines only for: missing document-contract parts, missing cross-references between docs, and scope creep vs `00-vision.md`. Authors fix critic findings before the gate.

- [ ] **Step 3: GATE 2 — user approves the four outlines.** Present the four files for review; summarize what each covers in 2-3 sentences each. Route any user redirection to the owning author and repeat critic pre-check on changed outlines.

- [ ] **Step 4: Log + commit**

Append gate decision to `decisions.md`, then:

```bash
git add docs/pre-production/
git commit -m "docs: approved spec outlines (Gate 2)"
```

---

### Task 5: Phase 2b — parallel drafting with critic review loop

**Files:**
- Modify: all four spec documents (outline → full draft)

**Interfaces:**
- Consumes: approved outlines; `00-vision.md`.
- Produces: four critic-approved drafts.

- [ ] **Step 1: Start drafting** — `SendMessage` all four authors: fill your outline into a full draft per the document contract; message the relevant owner whenever you state a fact about another domain (gameplay↔lore for faction asymmetry, ux↔gameplay for every mechanic's interface, architect↔gameplay for sim cost of every system).

- [ ] **Step 2: Per-document critic loop** — as each author reports their draft done: `SendMessage` critic to review that file against the critic's standard. Critic files findings → author revises → critic re-reviews. Loop until the critic replies with an explicit `SIGN-OFF: <doc>` line. Coordinator tracks sign-off per document; nudge stalled pairs.

- [ ] **Step 3: Commit each signed-off draft**

```bash
git add docs/pre-production/<doc>.md
git commit -m "docs: <doc> draft (critic signed off)"
```

- [ ] **Step 4: Checkpoint report to user** — brief progress note when all four docs are signed off (no gate; Gate 3 follows integration).

---

### Task 6: Phase 3 — integration and Gate 3

**Files:**
- Modify: any spec document with consistency findings; `docs/pre-production/decisions.md`

**Interfaces:**
- Consumes: four signed-off drafts.
- Produces: the finished, internally consistent spec pack.

- [ ] **Step 1: Cross-consistency pass** — `SendMessage` critic: read all five documents (`00`–`04`) as one pack; verify every gameplay system has architecture support and UX coverage, every lore claim matches gameplay's faction design, every cross-reference points at a section that says what the referrer claims; file findings per document.

- [ ] **Step 2: Fix round** — route findings to owning authors; critic re-verifies; loop until critic replies `SIGN-OFF: pack`.

- [ ] **Step 3: GATE 3 — user reviews the finished spec pack.** Present a summary (per doc: 3-4 sentences + its First Playable cut) and point the user at the files. Route revisions to authors if requested; re-run Step 1 on changed docs.

- [ ] **Step 4: Final log + commit**

Append Gate 3 approval to `decisions.md`, then:

```bash
git add docs/pre-production/
git commit -m "docs: pre-production spec pack complete (Gate 3)"
```

- [ ] **Step 5: Wrap up** — thank and release the team (no further messages expected); suggest next step to user: merge `docs/pre-production-charter` to `master` via PR, then production planning starts from the spec pack.

---

## Failure handling

- **Teammate dies or stalls** (no reply after a nudge): respawn with the same name and Common Brief, plus a catch-up note: its document's current state on disk and the last decision affecting it. Files on disk + `decisions.md` are the durable state; agent context is disposable.
- **Two owners deadlock:** coordinator decides mechanical/structural disputes and logs the decision; creative disputes go to the user as a mini-gate (`AskUserQuestion`).
- **Scope creep detected at any point** (new systems appearing that Gate 1 didn't cover): critic files it; coordinator either cuts it or takes it to the user — never silently absorb it.
- **A teammate writes code:** delete it, remind them of the zero-code constraint, log nothing (not a decision — a violation).
