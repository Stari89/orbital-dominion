# Change Brief — Revert to Legacy's Three-Faction Premise (2026-07-12)

**Status:** Approved by creative director 2026-07-12. Re-opens **Gate 1**.
Supersedes the four-faction moderate-asymmetry model. This is the authoritative
brief the four authors work from; `00-vision.md` is revised first and re-approved
before fan-out.

## Decision

Replace the four-faction model (Trammel Guild / Grubstake Haulage / the Lambent /
Longview Syndicate) with **legacy's three factions, Linux/Mac/PC joke intact**,
now as **player-picked competitive sides** in the current 8-player elimination
RTS. Source of the restored premise: `legacy/docs/superpowers/specs/2026-05-26-game-setting-design.md`.

## The three factions

| Faction | Archetype | Doctrine (literal) | Gameplay hook (director-specified) | Aesthetic |
| --- | --- | --- | --- | --- |
| **The Collective** | Linux | Open-source swarm — many cheap, modular, self-repairing ships; no vulnerable command ship | **Modular ship construction**: build custom ships from interchangeable modules | Mismatched bolted hulls, green terminal-glow; ships named after distros |
| **Hegemony Corp** | Mac | Premium integrated — few expensive, powerful, inflexible ships | **Few high-quality units**: small roster of expensive, self-contained ships | White/silver, smooth seamless curves, everything matches |
| **The Dominion** | PC | Brute-force variety — overwhelming mixed old+new tech, backwards-compatible weapons | **Overclocking tanks**: heavy durable units that overclock past safe limits for burst power, at risk of self-damage | Chunky RGB-lit hulls, oversized weapons, visible cooling fans |

## What is NOT reverting

The game **structure stays as the current pack defines it**: 8-player competitive
**elimination** RTS, mutual gravity, fuel-as-cargo, trajectory-commitment,
extraction-pulse, lobby-locked teams. The director selected legacy's *factions*,
not legacy's single-player wave-defense premise. With 3 factions and up to 8
players, **mirror matches occur** — already handled by the owner-color-vs-
faction-color system. Legacy tone ("scrappy frontier optimism + gallows humor")
folds into the existing pulpy/wry register.

## The two overrides (logged for the record)

1. **Asymmetry: moderate → high.** Literal doctrines mean genuinely distinct
   playstyles (modular swarm vs. premium few vs. overclocking heavies), not a
   shared toolkit with a doctrine dial. The prior "moderate asymmetry over a
   shared commander toolkit" model is retired.
2. **Unit ceiling: no longer a fixed uniform ~50–60.** The prior ceiling
   (Vision called it "a design violation, not a tuning choice") is re-opened.
   **Architect owns a Phase-2 spike** with the mandate *"swarms must feel
   overwhelming"*: find the highest netcode-survivable unit count and decide
   whether caps are per-faction. **Gameplay** fits fairness (under mutual
   gravity, now with asymmetric counts) and **ux** fits legibility around
   whatever architect returns.

## Per-document work (post Gate-1 re-approval)

- **vision (00):** faction table rewritten; remove the "Legacy Linux/Mac/PC joke
  rejected" line; moderate→high asymmetry; unit-ceiling reworded to
  architect-spiked/possibly per-faction; Phase-2 handoffs updated. *(Done first,
  gates the rest.)*
- **loremaster (01):** wholesale faction rewrite — Collective/Hegemony/Dominion
  identities, names, linguistic skins, motion signatures, visual identity &
  emission, tone examples. Retire Trammel/Grubstake/Lambent/Longview.
- **gameplay (02):** doctrines + signature verbs reflecting the three hooks
  (modular construction / few high-quality / overclocking); high-asymmetry
  model; fairness under asymmetric unit counts; unit-ceiling references defer to
  architect's spike.
- **architect (03):** the unit-count spike mandate + netcode/determinism/sim
  budget for swarms; per-faction cap model; modular-ship-construction data model
  feasibility.
- **ux (04):** swarm-scale legibility; 3-faction visual identity
  (silhouette + material + motion); computing-culture palettes vs. the 8 owner
  colors; modular-ship readability at few-pixel scale.
- **decisions.md:** log the reversal and the two overrides.
