# Orbital Dominion Pre-Production — Agent Team Design

**Date:** 2026-07-11
**Status:** Approved by creative director (Damjan)

## Purpose

Run pre-production for the from-scratch rebuild of Orbital Dominion using a Claude Code Agent Team. The team produces a **full spec pack** — four linked design documents complete enough that implementation planning could start from them alone. **No code is written during pre-production.**

## Fixed constraints

These are settled and not up for debate by the team:

- **Genre/premise:** a real-time strategy game built on realistic restricted n-body orbital mechanics.
- **Multiplayer:** up to 8 players per match, any team composition (1v1, 2v2, 4v4, free-for-all, 2v2v2, …). No team-composition limits.
- **Art direction:** 2D with 8-bit or 16-bit console pixel-art aesthetics. The legacy CRT-radar/command-screen aesthetic is explicitly discarded.
- **Platform:** browser-first, authoritative server.
- **Scope of this effort:** specification documents only — zero implementation.

## Legacy usage

Everything in `/legacy` (code, docs, specs) is **inspiration, not a source of truth**. Teammates may read it for ideas and lessons learned, but every design choice must be justified on its own merits — "legacy did it this way" is not a rationale.

## The team

Five named teammates plus a coordinator. Each teammate has a persistent identity addressable via team messages.

| Teammate | Role | Owns |
| --- | --- | --- |
| `loremaster` | Lore keeper | `01-lore-bible.md` — universe, faction identities, tone, naming |
| `gameplay` | Gameplay designer | `02-gameplay-design.md` — mechanics, economy, combat, win conditions, multiplayer/team-composition rules |
| `architect` | Technical architect | `03-technical-architecture.md` — simulation, netcode, platform, performance budgets |
| `critic` | Spec critic | No document — reviews all drafts for contradictions, vagueness, scope creep, unanswered questions |
| `ux` | UX designer | `04-ux-design.md` — screens, controls, HUD, pixel-art direction, onboarding |

**Coordinator (Claude, main session):** runs the team, routes messages, manages the shared task list, synthesizes disagreements, and brings gate decisions to the creative director.

**Creative director (Damjan):** final say at every gate.

Each teammate receives a role brief containing: their mandate, the fixed constraints above, the legacy-usage rule, and the document contract below.

## Workflow — three phases, three gates

### Phase 1: Creative direction

`loremaster` and `gameplay` each write a short vision pitch (1–2 pages: setting concept, faction ideas, core loop). The other teammates weigh in via team messages. The coordinator synthesizes options and disagreements into a decision summary.

**Gate 1:** the creative director picks or blends a direction. The coordinator writes the approved direction into `00-vision.md`.

### Phase 2: Outlines, then parallel drafting

Each author writes their document's outline first.

**Gate 2:** the creative director approves all four outlines (cheapest point to redirect).

Then all four authors draft in parallel, messaging each other whenever domains touch (e.g., `ux` asks `gameplay` how maneuver planning works). The `critic` reviews each draft as it lands and files findings; the author revises until the critic signs off on that document.

### Phase 3: Integration

The `critic` performs a cross-document consistency pass: does the architecture support every gameplay system? does UX cover every mechanic? do cross-references agree? Authors fix the final round of findings.

**Gate 3:** the creative director reviews the finished spec pack.

## Deliverables

All documents live at the repo root; `/legacy` stays untouched.

```
docs/
└── pre-production/
    ├── 00-vision.md                  # Gate 1 output: approved creative direction
    ├── 01-lore-bible.md              # loremaster
    ├── 02-gameplay-design.md         # gameplay
    ├── 03-technical-architecture.md  # architect
    ├── 04-ux-design.md               # ux
    └── decisions.md                  # running log of gate decisions + rationale
```

### Document contract

Every spec document follows the same structure:

1. **Vision** — the full design.
2. **First Playable** — a clearly marked MVP cut: exactly what the first playable version includes, and what is deferred.
3. **Open Questions** — an explicit list, so nothing vague hides in prose.

Documents cross-reference each other by section; the Phase 3 consistency pass verifies the references actually agree.

## Working agreements

- **Disagreements:** teammates argue via messages first. If two document owners can't converge, the coordinator decides; if it's a creative call, it goes to the creative director. Every decision gets one line in `decisions.md` (maintained by the coordinator) with rationale.
- **Critic's standard:** a document passes when a competent implementer could plan from it without asking the author anything. Contradictions, vagueness ("some kind of resource system"), and unmarked scope creep are all findings.
- **Definition of done:** no document is done until the critic signs off; the pack is not done until the cross-consistency pass completes and Gate 3 approval is given.

## Out of scope

- Any implementation, prototyping, or code scaffolding.
- Repo tooling changes (linting, CI, workspace setup) — production concerns, decided after pre-production.
- Art asset production — the UX doc specifies direction and references, not final sprites.
