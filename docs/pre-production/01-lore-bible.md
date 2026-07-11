# 01 — Lore Bible (Orbital Dominion)

> **Status: Phase 2a OUTLINE.** Heading tree + 1–2 sentences per section only;
> full prose comes in Phase 2b drafting. Conforms to `00-vision.md` (Gate 1,
> approved 2026-07-11). Cross-references to sibling docs use working section
> names; those docs are outlining in parallel, so exact section numbers get
> reconciled at Gate 2.

## 0. How to use this bible

- **0.1 Purpose & authority.** This document owns the universe, faction
  identity, tone, and naming of Orbital Dominion; `00-vision.md` outranks it on
  any conflict. Every lore element here must be able to justify a gameplay or
  visual decision — flavor that pays for nothing gets cut.
- **0.2 The one rule.** Fiction serves the game: where lore and a shipped
  mechanic disagree, the mechanic wins and the fiction is rewritten to cover it
  (see §5, alliances/elimination).

---

## PART 1 — VISION

### 1. The world

- **1.1 The premise: "The Claim."** An unclaimed frontier star system, a fresh
  strike of Drift, and a scramble of prospector-powers racing to seize an
  ore that cannot be shared — the diegetic reason up to 8 powers converge and
  fight in one system (the physics mandates a single gravity field; the fiction
  justifies why everyone is *in* it). Tone register set in §4.1.
- **1.2 The system as a place.** The star, planets, and moons are named
  locations with frontier character (mining camps, derelicts, hazard bodies),
  not just physics props; naming pass in §4.2. Cross-ref **04-ux** (gravity-field
  visualization) and **03-architecture** (body configuration).
- **1.3 The live, restless board (fiction cover for mutual gravity).** The
  system reads as *alive and restless* — the primaries visibly pull on one
  another, orbits precessing and interlocking — giving diegetic cover for the
  director's mutual-gravity choice (`00-vision.md §Physics`). **Canon guardrail
  (architect-confirmed):** the board is dynamic-but-**bounded and
  deterministic**, never *chaotic*, *unpredictable*, or *collapsing*, and **no
  player action (mining included) ever moves a body**. In-fiction cause resolved
  in §7.4. Cross-ref **03-architecture** (stability/ejection budget).
- **1.4 Tech level & why ships coast.** A delta-v world: chemical/ion-era
  propulsion, no in-system FTL, fuel is finite and physical — this grounds
  "commit to trajectories, coast on rails" as fiction, not abstraction.
  Cross-ref **02-gameplay** (core loop) and §2.1 (fuel/Drift relationship).

### 2. Drift (resource canon)

- **2.1 What Drift is.** Crystallized dark-energy ore with two canon properties,
  both authored to pay for gameplay: **finite and unsharable** (the reason to
  fight, not trade) and **extraction emits a detectable pulse** (economy growth
  fights concealment). Mechanical detail owned by **02-gameplay** (resource
  model, extraction-pulse); this section owns only the fiction.
- **2.2 What Drift does in-world.** Why it is worth a war — what it powers, why
  its glow is intrinsic to the material (this is the diegetic basis for the
  cult's fixed emission signal, §3.4 / §4.3), and how it reads as "wrong" or
  numinous. Cross-ref **04-ux** (emissive rendering).
- **2.3 Drift and propellant.** Fiction for the fuel-as-cargo pillar: whether
  propellant is refined from Drift or a separate commonplace substance, and why
  it must be physically shipped. Cross-ref **02-gameplay** (fuel-as-cargo).

### 3. The powers (faction identity — not mechanics)

- **3.1 Framing.** Moderate asymmetry over a shared toolkit; each faction is a
  personality + a doctrine flavor, with the **doctrine dial and signature verb
  owned by 02-gameplay**. This section supplies identity, silhouette, motion,
  and naming only. Teams are lobby-locked (§5.1), so faction fiction never
  assumes mid-match betrayal.
- **3.2 The austere engineers** (ships in First Playable). Cold, patient,
  fuel-discipline-as-virtue; identity hangs on **efficient-transfer / delta-v
  mastery** ("they find the cheapest arc no one else can"). Lagrange-fortress
  parking is a *grace note only*, pending architect's L4/L5 spike
  (`00-vision.md §Physics`) — not their soul. Visual: clean angular symmetric
  silhouette; motion: long efficient coasts.
- **3.3 The industrial haulers** (ships in First Playable). Brash, blue-collar,
  salvage-built; "quantity over quality" reads as **economic churn and
  replaceability, never more particles on screen** (uniform unit ceiling —
  `00-vision.md §Scope`). Visual at icon scale: fat asymmetric silhouette +
  smoke plume (grime is a close-up reward only); motion: slow wallow on
  ballistic arcs.
- **3.4 The Drift-cult** (ships in First Playable). Zealous, luminous,
  unsettling; they venerate the ore and burn refined Drift for the highest raw
  thrust at a cost. Visual: organic/crystalline silhouette with a **fixed
  intrinsic emission** the ownership hue never recolors (§4.3); motion: hard,
  darting high-thrust burns.
- **3.5 The syndicate** (Vision only — deferred from First Playable). Sleek,
  mercantile, untrustworthy surveillance-and-precision outfit; disruption is
  **local and physical** (a denial field you fly around; parasitism that needs
  proximity), never a global/remote disable. Deferred because its signature verb
  touches netcode trust (`00-vision.md §Factions`). Cross-ref **02-gameplay** and
  **03-architecture**.
- **3.6 No single-point dependency.** No faction's identity or fiction may hinge
  on one irreplaceable unit type (legacy's Prism pattern is rejected); every
  power stays self-sufficient at any team size.

### 4. Tone, naming & visual-fiction

- **4.1 Voice & tone guide.** Pulpy, punchy, wry — 8/16-bit box-art bombast
  undercut with gallows humor; includes on-tone vs. off-tone examples so all
  written copy (names, alerts, codex) stays in register.
- **4.2 Naming conventions.** Rules for naming factions, ships, places, the
  system, and Drift itself — short, evocative, pronounceable, era-appropriate;
  a per-faction linguistic flavor so names signal allegiance. Working names in
  `00-vision.md` are placeholders pending this pass (§7).
- **4.3 Visual-fiction rules.** Faction identity = **silhouette + material
  treatment + motion**; **player ownership = a separate hue channel**
  (outline/tint/banner) that never uses faction palettes; cult emission is a
  fixed faction signal on hull-plus-outline-takes-ownership. Cross-ref **04-ux**
  (ownership-vs-faction color system, motion profiles) — motion is a shared
  three-way spec (lore identity + gameplay doctrine + ux legibility).
- **4.4 Diegetic UI & flavor.** How the HUD, alerts, and any unit barks sound
  in-world, and how the visible gravity field (L-markers, contour rings,
  transfer windows) is framed as instruments the prospectors read. Cross-ref
  **04-ux** (HUD, gravity-field visualization).

### 5. Alliances, victory & elimination (fiction for locked mechanics)

- **5.1 Alliances are pacts, fixed for the engagement.** Lobby-locked teams
  get fiction as pre-battle contracts/compacts; the opportunist, shifting-loyalty
  register lives **only as FFA-mode flavor**, with no mechanical mid-match
  diplomacy (`00-vision.md §Locked decisions`).
- **5.2 The home base as your claim.** Fiction for the fixed home anchor: it is
  your foothold, refinery, and the stake that marks the ground as yours — the
  board's persistent landmark. Cross-ref **02-gameplay** (win condition).
- **5.3 Elimination & the last stand.** Losing your base loses your production
  and your claim; remnant ships fighting on is a doomed run on the fuel they
  carry — dramatic, bounded, then you spectate. Cross-ref **02-gameplay**
  (elimination, fuel-as-cargo).

---

## PART 2 — FIRST PLAYABLE (lore MVP cut)

- **6.1 What ships.** Full identity + final names for the **three First
  Playable factions** (engineers, haulers, cult); the system named and mapped to
  the extent the first map needs; Drift canon (§2) at the minimum depth that
  makes the first playable read as a coherent *place*; tone and naming applied
  to all shipping content.
- **6.2 What is deferred to Vision.** The syndicate's faction bible; deep system
  history/timeline; extended codex, unit barks, and secondary named locations;
  the full multi-culture naming linguistics; any FFA-specific flavor framing
  beyond a one-line stance.
- **6.3 First Playable acceptance for lore.** The bar: a new player can tell the
  three factions apart by look, motion, and name, and can state in one sentence
  why everyone is fighting — nothing more is required of lore for MVP.

---

## PART 3 — OPEN QUESTIONS

- **7.1 The system's proper name** and the names of its key bodies (naming pass).
- **7.2 Final faction names** — the four `00-vision.md` working names are
  placeholders; lock names + per-faction linguistic style.
- **7.3 Drift's in-world nomenclature** — is "Drift" the common miners' slang, a
  brand, or the formal name; what do factions each call it?
- **7.4 [RESOLVED with architect] Cause of the restless board.** Canonized as
  *Drift-saturation makes the system unusually lively* — strictly static
  backstory (a fixed property of the place), paired with "young/restless"
  imagery, under the bounded/deterministic guardrail in §1.3. Final wording
  lands in Phase 2b drafting; no remaining conflict with the stability model.
- **7.5 History depth** — how much backstory to canonize vs. leave implied for
  an MVP that needs a place, not an epic.
- **7.6 Cult emission color** — the fixed faction-signal hue for Drift glow —
  co-decide with **04-ux** so it never collides with an ownership tint.
- **7.7 FFA vs. team framing** — does free-for-all get distinct fiction flavor
  (the "shifting loyalties" register) or is it purely a lobby setting?
- **7.8 [RESOLVED with gameplay] Naming ownership.** **02-gameplay** owns the
  functional *role* names (tanker, strike craft, sensor picket…) — stable,
  faction-agnostic, load-bearing for its tables. **Lore** owns the *flavor*
  names + per-faction linguistic skin layered on top (what each faction calls
  that role). One role = one gameplay concept with up to 4 faction-flavored
  names. Applied in §4.2.
