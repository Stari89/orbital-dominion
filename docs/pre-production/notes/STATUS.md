# Pre-Production Status (updated 2026-07-12)

**Mode: live iteration, no gates.** The phased gate/approval pipeline is retired
(director call). Work now flows as: director names a change → routed to the
owning author (loremaster/01, gameplay/02, architect/03, ux/04) → critic
consistency sweep on the batch → commit. We stop when the director is satisfied.
Durable state = files on disk + `decisions.md`; agent context is disposable.

## Where things stand

- **Three-faction revert: APPLIED across the whole pack.** The Collective
  (Linux), Hegemony Corp (Mac), The Dominion (PC) replace the retired
  four-faction model (Trammel/Grubstake/Lambent/Longview). Authority:
  `notes/faction-revert-brief.md`. Logged in `decisions.md` (reversal + two
  overrides: asymmetry moderate→high; unit ceiling → per-faction spike).
- **00–04 verified consistent** (2026-07-12): no live stale references, only
  intentional supersession notes; high-asymmetry model and the three factions
  stated consistently.
- **Milestone framing removed** (2026-07-12): phase/gate/First-Playable/MVP
  language stripped from the pack; the game is specced as one coherent design we
  iterate on. Deferred features became either part of the design or noted
  fallbacks. `decisions.md` tags cleaned to plain topics; frozen historical
  notes (`phase1-pitches.md`) left as dated provenance.

## Live open threads (not blocking, tracked in each doc's open-questions section)

- **Architect's unit-ceiling spike** — provisional per-faction envelope in use
  (Collective ~120–200/player, Dominion ~40–60, Hegemony ~15–25; 8-player
  Collective mirror ~1,600 total = worst case). Only the Collective's exact top
  end (120 vs 200) is genuinely open, pending a headless-harness sweep.
  Gameplay's projectile-budget math and ux's swarm-collapse threshold both fit
  around this.
- **Emission clearance** (green-glow + Dominion RGB vs. the 8 owner colors) —
  mitigation agreed on both the lore (01 §4.3) and ux (04) sides; exact
  hue/value picks still to pin.
- **Collective modular-construction data model** — architect confirmed feasible
  as data-not-code (build-event on the burn channel); starter module-set depth
  is gameplay's to scope.
