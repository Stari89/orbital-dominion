# 01 — Lore Bible (Orbital Dominion)

> **Status: Phase 2b FULL DRAFT.** Conforms to `00-vision.md` (Gate 1, approved
> 2026-07-11) and to the canon guardrails agreed with architect (bounded board,
> economy never moves bodies). Cross-references to sibling docs use their live
> section numbers as of Phase 2b outlines; any that drift get reconciled in the
> Phase 3 cross-consistency pass. Naming pass is applied throughout: working
> names from `00-vision.md` are now replaced by the final names locked here (§4.2).

## 0. How to use this bible

### 0.1 Purpose & authority

This document owns the **universe, faction identity, tone, and naming** of
Orbital Dominion. It is the single source of truth for what the world *is* and
what things are *called*; it is not a source of truth for how anything *works*.
Where this bible touches a mechanic, a visual, or a system budget, it defers by
name to the doc that owns it — gameplay (`02`), architecture (`03`), or ux
(`04`) — and only supplies the fiction those decisions wear.

`00-vision.md` outranks this bible on any conflict. Where the two disagree, the
vision wins and this document is corrected.

### 0.2 The one rule

**Fiction serves the game.** Every lore element in this bible must be able to
justify a gameplay or visual decision; flavor that pays for nothing gets cut.
Where the fiction and a shipped mechanic disagree, the mechanic wins and the
fiction is rewritten to cover it. This rule is not a disclaimer — it is the
method. The whole setting below was reverse-engineered from the fixed
constraints (one gravity field, up-to-8 any-composition play, a live mutually
gravitating board, an unshareable resource, fuel as physical cargo), so that
each pillar of the world is load-bearing for something a player sees or does.

---

## PART 1 — VISION

### 1. The world

#### 1.1 The premise: "The Claim"

The frontier is a lawless belt of Drift-rich star systems called **the
Spindle** — named for the way its systems visibly *wind*, their orbits
interlocking and precessing like thread on a spool (§1.3). Drift, the crystallized
dark-energy ore the whole economy runs on (§2), is strewn through the Spindle in
sudden, obscene concentrations. When a new vein is found, the system it sits in
becomes **a Claim**: an unowned, freshly-struck field that no court, navy, or
treaty reaches in time to govern. Prospector-powers converge to take it before
anyone else can.

This is the diegetic answer to the two questions the fiction is required to
solve. *Why is everyone in one star system?* Because the physics mandates a
single gravity field, and because a Claim **is** that field — the Drift is here,
in these veins, around these bodies, and it cannot be carried home and divided
(§2.1). *Why can any number of powers fight in any alignment?* Because a Claim
belongs to whoever holds it, and holding it is a free-for-all with temporary
pacts, not a war between fixed nations (§5.1). Elimination is simply what
"taking the Claim" means: the last power with a foothold owns the field.

**Consistency note (load-bearing).** Every match is a *different* Claim — the
architecture generates a fresh, rotationally-symmetric system per match (`03`
system generator; `02 §6.2`). The Spindle framing exists precisely so this is
canon rather than a contradiction: there is deliberately **no fixed atlas** of
named planets, because there is no fixed map. The Spindle is a region full of
strikes; the bodies of any given Claim are named by **archetype** (§1.2), not by
a canonical star chart.

#### 1.2 The system as a place

A Claim is not a physics diagram with resources bolted on; it is a place with
frontier character, and its bodies read as *locations* — mining camps, hazard
worlds, derelict wrecks — so that a player builds a mental map of somewhere,
not a lookup table. Because the system is generated per match, these are
**body archetypes** — *classes*, not individuals — reusable across any generated
layout, each carrying its own flavor and its own gameplay stakes. **Multiplicity
follows the generator (`03 §3.4`):** the map is cyclic-C_N symmetric by player
count, so every off-center body exists as **N rotational copies** (one per
sector) or not at all — a Claim has *a* Baron in each sector, not one Baron over
all. The single exception is the central star, which sits on the axis of symmetry
and is therefore always one. Prospectors name by class ("a cinder," "a Baron"),
the way miners everywhere name the kind of thing, not the individual:

- **The Cinder** — the star (the one always-singular body, on the symmetry axis).
  A dim, ruddy frontier ember (dithered and banded in the art, `00-vision`
  Aesthetic). Prospectors call any such star "a cinder"; it lights the Claim and
  anchors the whole gravity well.
- **A Baron** — the dominant primary of a sector, usually a banded gas giant.
  Each Baron lords over *its* sector: Baron-mass drives the visible mutual-gravity
  drama (§1.3), and a Baron's low orbits are the deepest, most dangerous wells to
  besiege from (`02 §2.6`). On a symmetric Claim the Barons come as a matched set,
  one per player-sector.
- **Lodes** — the Drift-rich moons and rocks everyone actually fights over: the
  contested claim-sites where extraction happens and the extraction pulse gives
  you away (§2.2, `02 §3.3`).
- **Slagworlds** — hot, close-in rock. Hazard bodies; hard mining camps deep in
  the Cinder's glare.
- **Wakes** — the cold outer bodies and the derelicts and dead comets that drift
  among them. Frontier graveyard flavor; the register the haulers pick their
  salvage from (§3.3).

The **home base** each player is anchored to is itself a named place in this set —
your foothold and refinery, the stake that says the ground is yours (§5.2). The
proper names of a given Claim's bodies are generated or player-supplied flavor,
not canon; the archetypes above are canon. Cross-ref **`04`** (gravity-field
visualization, home-base landmarks) and **`03`** (system generator, body
configuration).

#### 1.3 The live, restless board (fiction cover for mutual gravity)

A Claim's system reads as **alive and restless**: the primaries visibly pull on
one another, orbits precessing and interlocking, cheap-transfer windows opening
and closing as the geometry winds (§4.4, `04 §3`). This is the diegetic cover
for the director's mutual-gravity call (`00-vision` Physics): the board itself is
in motion because the *bodies* are in motion, and the fiction says the systems of
the Spindle are simply *young and lively* in a way settled space is not.

**Canon guardrail (architect-confirmed, non-negotiable).** The board is
**dynamic-but-bounded and deterministic** — never *chaotic*, *unpredictable*, or
*collapsing*, and never "about to tear itself apart." Architect tunes toward a
stable, hierarchical system that visibly perturbs (precession, wobble,
resonance) but stays bounded far beyond a match, and validates every shipped seed
against ejection and collision (`03 §3.3` determinism, `03 §3.4` stability
validator). The lore must stay
inside the register "living, restless, interlocking orbits that visibly pull on
each other," and must **never** canonize the words *chaotic*, *unpredictable*,
*collapsing*, or their kin — they contradict determinism and the fairness model.
The Spindle winds; it does not unravel.

**Second guardrail: no player action ever moves a body.** The economy is not
coupled to the orbits — mining, building, and burning never shift a planet or a
moon. The fiction must never imply that a prospector's digging changes the
board. The one-line pre-empt, to be used wherever this could be misread: *the
Drift is why the orbits are so restless — but no one's digging ever shifts them.*
In-fiction cause of the restlessness is resolved in §2.2 / §7.4. Cross-ref
**`03 §3.3–3.4`** (determinism + stability/ejection budget).

#### 1.4 Tech level & why ships coast

The Spindle is a **delta-v world**. Propulsion is chemical- and ion-era: engines
burn a reaction mass that is finite, physical, and must be carried; there is no
in-system FTL, no reactionless drive, no teleport. This is the fiction that makes
the core verb honest. You do not *steer* a ship down a corridor — you spend a
finite budget of thrust to change its path, and between those spends it **coasts
on rails**, falling through the gravity field exactly as physics dictates (`02
§1.2`, §2.1). "Commit to a trajectory, then coast" is not an abstraction laid
over the world; it is what flying *is* in a world where fuel is real and gravity
is the only thing moving you for free.

That same finiteness is why an empty tank is a death sentence (§5.3, `02 §2.1`),
why fuel is a cargo you ship rather than a number you spend (§2.3), and why the
cult's heresy — feeding the sacred ore into their burns (§3.4) — is both
powerful and appalling. Cross-ref **`02`** (core loop, delta-v as master
currency).

### 2. Drift (resource canon)

#### 2.1 What Drift is

**Drift** is crystallized dark-energy ore: dense, luminous, and impossibly
valuable, laid down in veins through the bodies of the Spindle. It has two canon
properties, both authored to pay for gameplay and neither negotiable:

- **Finite and unsharable.** A Claim's Drift is *here*, in these veins, in this
  system, in quantities that run out. It cannot be split by treaty because it
  cannot be moved off the field faster than rivals can take it, and it cannot be
  synthesized. This is the engine of many-sided conflict: powers fight over it
  instead of trading for it, and a bigger coalition just means more mouths on the
  same finite field (`02 §3.2`, §6.2). It is the reason there is a war at all.
- **Extraction emits a detectable pulse.** You cannot pull Drift from a vein
  quietly — breaking it out of the rock releases a pulse that carries far through
  the dark, though rock and bodies **shadow** it: a moon between you and a watcher
  blocks the pulse the way it blocks line of sight, so mining in a body's shadow
  is a real concealment play. **Mining broadcasts your position** — unless you dig
  where no one can hear it. Growing your economy fights staying hidden; this is a
  core mechanic, adopted from lore into gameplay, and its mechanical detail (pulse
  range, scaling, occlusion, fog interaction) is owned by **`02 §3.3`**. This
  bible owns only the fiction: the pulse is intrinsic to the material, not a
  mistake a careful miner can avoid — only a signal a clever one can hide behind
  rock.

The name is miners' slang and it is canon (§7.3): "Drift," for the way the ore
seems to *drift* — and, wryly, for the orbital drift and coasting that flying it
demands. The pun is deliberate and on-tone.

#### 2.2 What Drift does in-world

Drift is worth a war because it is the Spindle's whole economy: it powers
advanced fabrication, the highest tiers of tech and units, and — at the cult's
peril — the most violent burns anyone can light (§3.4, `02 §3.1` resource
model). Its glow is **intrinsic**: the crystal is lit from within, a hard,
faintly wrong luminance that no coating fully hides. This intrinsic light is the
diegetic basis for two things at once — the numinous "this material is not
natural" read the art wants (`04` emissive rendering), and the Drift-cult's
fixed emission signal, the glow they refuse to mask because to them it is holy
(§3.4, §4.3).

**Drift is also why the board is restless (canon cause, §7.4).** The systems of
the Spindle are saturated with Drift, and a Drift-saturated system is a *lively*
one: the fiction attributes the visible interlocking and precession of the
primaries to the ore's saturation of the whole field. This makes Drift
double-duty fiction — it explains both *why everyone fights* and *why the orbits
move so visibly* — while staying strictly a **static property of the place**
(the saturation is simply how the Claim was found; it is not a process, not a
countdown, and not something anyone's mining accelerates or relieves). This
respects both guardrails in §1.3: the liveliness is a fixed backstory fact, and
no digging shifts a body. Cross-ref **`03`** (bounded-stability regime).

#### 2.3 Drift and propellant

Two different substances move the economy, and keeping them distinct is what
makes the fuel-as-cargo pillar legible. **Drift** is the high-value ore you
fight for. **Slush** — the miners' word for the commonplace cryogenic reaction
mass that ordinary engines burn — is the fuel you must physically ship to the
front (§7.3). Per gameplay's resolved three-resource economy (`02 §3.1`), slush
is **refined from bulk minerals** at a refinery (§4.2), not from Drift; it is
cheap and abundant relative to the ore, but it is *heavy* and *finite in the
field*, so getting it where your fleet needs it is itself an orbital-mechanics
problem: tankers ferry it, depots cache it forward, and cutting a rival's slush
line is real gameplay (`02 §3.4` fuel-as-cargo).

The one place Drift and thrust meet in the fiction is the **cult's heresy**. The
Lambent do not burn ordinary slush; they burn a **Drift-boosted grade — slush cut
with refined Drift** — for the highest raw thrust in the Spindle, spending the
sacred ore itself to fly (`02 §5.5`). They call it **burning the Gift** (§7.3):
powerful, loud, unstable, and to everyone else, obscene. This matches the shipped
mechanic exactly (§0.2) — the cult's thrust basis is Drift-boosted propellant,
not pure ore. Cross-ref **`02 §3.1`, `§5.5`**.

### 3. The powers (faction identity — not mechanics)

#### 3.1 Framing

The powers of the Spindle are **rival prospector-outfits of roughly peer
capability**, not nations and not races. They share the same commander's toolkit —
the same economy, the same physics, the same win condition, the same UI verbs —
because moderate asymmetry is the locked model (`00-vision` Factions; `02 §5.1`).
The **doctrine dial and the one signature verb** that mechanically distinguish
each outfit are owned by **`02 §5`**; this section owns only what those outfits
*are*: their personality, their silhouette, their motion, and their names.

Because teams are lobby-locked (§5.1), faction fiction **never assumes mid-match
betrayal**. An outfit is a coherent culture with a way of flying and a way of
talking; it is not defined by who it stabs. And because any player may pick any
outfit, including two players picking the same one in a mirror match (`02 §5.1`),
each faction's identity must ride on channels that survive being duplicated and
recolored — silhouette, material, and motion, never ownership hue (§4.3).

The four powers are spaced deliberately across a personality gamut so each reads
instantly, even at a handful of pixels. Three ship in First Playable (the
Trammel Guild, Grubstake Haulage, the Lambent); the fourth (the Longview
Syndicate) is designed in Vision and deferred from the MVP (§3.5, §6.2).

#### 3.2 The Trammel Guild — the austere engineers *(ships in First Playable)*

Cold, patient, disciplined. The Trammel Guild are orbital-mechanics purists who
hold **fuel discipline as a moral virtue** — waste is not a mistake to them, it
is a sin. Their whole identity hangs on **reading the field better than anyone
else**: they find the cheapest arc no one else can see, precompute the slingshot
that costs nothing, and arrive exactly when the geometry is kindest (`02 §5.3`,
signature verb *lay a flight-plan* — in-fiction the Guild calls it **scribing an
arc**, fitting their name). Their name is their creed — a *trammel* is
the draftsman's tool for scribing a perfect ellipse, and to trammel is to hold
in check; they scribe perfect orbits and hold their fuel in check.

- **Silhouette:** clean, angular, symmetric — a lattice/truss frame, crisp
  panels, nothing wasted. "Sharp and orderly" reads even at icon scale.
- **Material:** polished pale metal, precise edges; low emission.
- **Motion (shared spec, §4.3):** long, efficient coasts; burns are rare,
  deliberate, and perfectly timed. On a moving board the eye reads them as *the
  ones who never seem to be in a hurry and always arrive first.*

Their old flirtation with **Lagrange-fortress parking** — holding a fleet at a
stable L-point as a standing threat — survives only as a **grace note**, pending
architect's L4/L5 stability spike under mutual gravity (`00-vision` Physics; `02
§2.8`; `03` L4/L5 spike). It is *not* their soul; their soul is the efficient
transfer. If the spike proves stable parking holds, Lagrange fortresses graduate
back into a signature Guild beat; if it fails, the Guild loses a nice-to-have,
not its identity.

#### 3.3 Grubstake Haulage — the industrial haulers *(ships in First Playable)*

Brash, blue-collar, welded together from whatever the Wakes give up. Grubstake
Haulage — named for the frontier bargain where a backer stakes a prospector's
supplies for a cut — are the outfit that drowns problems in *throughput*. Their
culture is "we can afford to lose them, and there's always more coming."

Crucially, this is **economic mass, not more ships on screen.** The engine
enforces a uniform per-player particle ceiling (`03`; `02 §5.4`), so Grubstake
never fields a visibly bigger swarm than a rival — their edge is that their hulls
are *cheap, fast to build, and expendable*, so they win by replacement and
attrition across the whole match, not by blotting out the sky at any one moment
(`02 §5.4`, signature verb *dump expendable bodies* — in-fiction Grubstake calls
it **cutting 'em loose**). Write the churn; never write a beat where they
out-number the cap.

- **Silhouette:** fat, asymmetric, bolted-together bulk with protruding tanks —
  reads as a lumpy blob even at 4–6 px (this is the identity carrier at system
  scale, §4.3).
- **Material:** grime, rust, welds, and a **smoke plume** — but the grime is a
  *close-up reward only*; texture dies at icon scale, so the plume (a motion/
  particle signal) does the work far out (`04 §8`).
- **Motion (shared spec, §4.3):** slow, heavy wallow on ballistic arcs. They
  commit early and lumber; the eye reads them as *the slow tide that keeps coming
  back.*

#### 3.4 The Lambent — the Drift-cult *(ships in First Playable)*

Zealous, luminous, and unsettling. The Lambent venerate Drift as sacred matter
and mine it as a sacrament. Where every other outfit hides its emissions, the
Lambent *refuse to* — they burn a Drift-boosted grade (slush cut with refined
Drift) for the highest raw thrust in the Spindle (§2.3), and they wear the ore's
intrinsic glow as a mark of grace.
Their doctrine is high-thrust strike at a cost: hot, loud, unstable, and
fanatical (`02 §5.5`, signature verb *rapid powered re-vector* — in-fiction the
Lambent call it **the Rapture**). "Lambent" means softly glowing — it is what
they are and what they worship.

- **Silhouette:** organic and irregular, crystalline growths rather than
  fabricated frames — nothing about them looks *made*.
- **Material:** a **fixed intrinsic emission** — a lit-from-within core the
  ownership hue never recolors (§4.3, §7.6). This is the one signature emission
  in the game; only the Lambent glow, so the glow alone identifies them under any
  of the 8 owner tints (`04 §8`).
- **Motion (shared spec, §4.3):** hard, darting, high-thrust bursts. The eye
  reads them as *the ones who lunge — fast, wrong, and gone.*

Fiction guardrail: the Lambent are dangerous because of *thrust and zeal*, not
because of any board-altering power. Their glow gives them away exactly as
mining does (§2.1) — reverence is a liability made holy — and nothing they do
moves a body (§1.3).

#### 3.5 The Longview Syndicate — the syndicate *(Vision only — deferred from First Playable)*

Sleek, mercantile, and never quite trustworthy. The Longview Syndicate are a
surveillance-and-precision outfit that treats a war as a set of positions to
front-run: they see further, strike from further, and profit from being *present*
where the value is. Their name is their doctrine — the long view, the watcher's
edge — and their linguistic flavor is all ledgers and leverage (§4.2).

They are **deferred from First Playable** because their signature (area sensor
denial / extreme-range strike) touches netcode trust (`00-vision` Factions; `02
§5.6`). And by hard design constraint, their disruption stays **local and
physical**: a jamming zone you can fly around, parasitism that needs proximity you
can punish — **never** a global or remote disable, never a blackout of the whole
board. The fiction frames them as **vultures and eavesdroppers, not gods**: they
profit from presence at a place, so they are always somewhere, and always
hittable. Do not write Longview fiction that implies remote crippling or global
blindness — it would break both the netcode boundary and the anti-kingmaking
design (`02 §5.6`, `03` interest management).

- **Silhouette:** sleek, thin, elongated — needle hulls and antenna arrays.
- **Material:** dark chrome with specular glints; low, cold emission.
- **Motion (shared spec, §4.3):** lurks at range, repositions late; the eye
  reads them as *the ones already watching from where you weren't looking.*

#### 3.6 No single-point dependency

No outfit's identity or fiction may hinge on one irreplaceable unit type. This is
a canon rule, not a preference: legacy's Prism-style single-point-of-failure is
explicitly rejected (`00-vision` Rejected alternatives; `02 §5.1`). Every power
stays self-sufficient and mirror-matchable at any team size — the Guild is still
the Guild with a handful of hulls or a full fleet, and losing any one ship type
never unmakes a faction's doctrine. Fiction must describe cultures and ways of
flying, never a keystone gadget the whole outfit collapses without.

### 4. Tone, naming & visual-fiction

#### 4.1 Voice & tone guide

The register is **pulpy, punchy, and wry** — 8/16-bit console box-art bombast,
undercut with gallows humor. The Spindle is a dangerous place people go to get
rich and mostly die, and the writing knows it and grins. Names are short and
loud; alerts are blunt; the codex is confident and a little full of itself.
Never earnest, never grimdark, never a physics lecture.

The tone is a **hard filter on all shipping copy** — faction names, place names,
unit names, HUD alerts, victory/defeat lines, codex entries. When in doubt,
shorter and cheekier.

| On-tone | Off-tone (do not ship) |
| --- | --- |
| "Tank's dry. You're a rock now." | "Propellant reserves have been depleted." |
| "Somebody's digging out past the Baron. Rude." | "Mining activity detected in sector 7." |
| "The Lambent are lit up again. Wonderful." | "Enemy faction emissions have increased." |
| "You lost the yard. Ships fly till the slush runs out — make it count." | "Your home base is destroyed. Remaining units will operate autonomously." |
| "Grubstake never brings enough. Grubstake always brings more." | "The industrial haulers rely on unit quantity." |

Rule of thumb: if a line could appear in a spreadsheet, it is off-tone. If it
sounds like a tired prospector saying it into a helmet mic, it is on-tone.

#### 4.2 Naming conventions

Names are **short, evocative, pronounceable, and era-appropriate** — one or two
words, no invented alien phonemes, no lore-dump compounds. The Spindle is a
human frontier, so its language is human: mining slang, working-class blunt,
liturgical hush, and market cant, depending on who is talking. Each outfit has a
**linguistic skin** so a name signals its allegiance before you know anything
else.

**The locked names** (these replace the `00-vision.md` working names everywhere):

- **The region / setting:** the **Spindle** (frontier belt); a **Claim** (one
  struck system = one match); **Drift** (the ore); **slush** (propellant); and
  the body archetypes of §1.2 (the Cinder, the Baron, Lodes, Slagworlds, Wakes).
- **The four powers:** the **Trammel Guild** (engineers), **Grubstake Haulage**
  (haulers), the **Lambent** (Drift-cult), the **Longview Syndicate** (syndicate,
  deferred).

**Per-faction linguistic skin** (governs unit flavor-names, structure names, and
in-world barks):

- **Trammel Guild — technical / latinate / precise.** Nouns from navigation and
  geometry: *Ambit, Datum, Vector, Ascent, Vertex.* Cold and exact.
- **Grubstake Haulage — blunt Anglo-Saxon working slang.** Short, heavy, cheap:
  *Mule, Slug, Boxcar, Tin, Jerry, the Yard.* Sounds like tools.
- **The Lambent — liturgical / reverent.** The vocabulary of worship: *Censer,
  Reliquary, Vigil, Libation, the Chorus.* Hushed and a little frightening.
- **The Longview Syndicate — mercantile / legal / financial.** The vocabulary of
  the ledger: *Escrow, Broker, Lien, Proxy, Factor, the Tell.* Everything sounds
  like a transaction.

**Faction flavor-names layer on top of gameplay's functional role names (§7.8).**
Gameplay (`02`) owns the stable, faction-agnostic *role*; this bible owns the
*flavor name* each outfit gives that role. One role = one gameplay concept, worn
by up to four faction-flavored names. The table below maps the **First Playable
role list gameplay locked** (`02 §8`: home base, outpost, extractor, refinery,
depot, tanker, strike craft, lance craft, sensor picket) into each faction's
linguistic skin. Longview is Vision-tier (deferred, §3.5) but shown so the naming
system is complete; the Vision-only roles (interceptor/PD, missile craft, the
syndicate's denial craft) get skinned in the Vision pass (§6.2). Note the flavor
names deliberately avoid gameplay's functional words — the energy unit's *role* is
"lance craft," so no faction's flavor name is "Lance."

| Functional role (owned by `02`) | Trammel Guild | Grubstake Haulage | The Lambent | Longview Syndicate *(Vision)* |
| --- | --- | --- | --- | --- |
| Home base | the Datum | the Yard | the Reliquary | the Countinghouse |
| Outpost | Waypoint | the Stake | Shrine | Branch |
| Extractor | Auger | Grubber | Communicant | Assay |
| Refinery | Retort | the Still | Chrism | the Mint |
| Depot | Cache | the Dump | Font | Escrow |
| Tanker | Cistern | Jerry | Libation | Factor |
| Strike craft *(kinetic)* | Chord | Slug | Censer | Needle |
| Lance craft *(energy)* | Vector | Sizzler | Halo | Cutter |
| Sensor picket | Ambit | Lookout | Vigil | the Tell |

**Signature-verb flavor names** (the mechanical verbs are owned by `02 §5`; these
are the in-fiction names): Trammel *lay a flight-plan* → **scribing an arc**;
Grubstake *dump expendable bodies* → **cutting 'em loose**; Lambent *rapid
powered re-vector* → **the Rapture**. Sent to gameplay to cite alongside the
functional verbs.

#### 4.3 Visual-fiction rules

The identity split is a **hard constraint** (agreed loremaster ↔ ux, Phase 1;
`00-vision` Factions; `04 §8`):

- **Faction = silhouette + material treatment + motion signature.** This is the
  stable identity, and it is deliberately hue-independent so it survives under an
  ownership tint and under mirror-match duplication.
- **Ownership = a separate per-player hue channel** (up to 8), carried on hull and
  outline and banner. Faction palettes **never** double as the 8 owner colors.
- **Relationship (ally/enemy/neutral) = a separate layer**, static per match
  because teams are lobby-locked (§5.1). It is a rendering concern owned by ux,
  not a hue hardcoded to a side.

**The cult emission is the one signature exception.** The Lambent's glow is a
*fixed faction signal*: an inner emissive core the ownership hue never recolors,
because emission reads as brightness/bloom — a different visual dimension than
hull hue — and therefore survives under any of the 8 owner tints (§3.4, `04 §8`).
Only the Lambent glow, so the glow alone identifies them. The emission value is
**locked with ux**: a **hot white-violet core, reserved out of the 8 owner hues**,
biased **cool (blue-violet-white)** to hold maximum margin from the nearest owner
hue (the reddish-purple slot). It clears every owner tint because the glow is a
bright *bloom on the hull core* while ownership rides on the outline/banner tint —
different visual channels that co-exist on one sprite (§7.6; `04 §8`).

**Motion signature is a three-way shared spec** (loremaster + gameplay + ux,
locked Phase 1; `04` OQ7). Motion is the most legible identity carrier on a
moving board — the eye reads velocity and burn cadence even at ~3 px — so a
faction's movement profile must serve fiction (this bible), doctrine (`02 §5`),
and legibility (`04 §4`) at once, and is specified **once** here in fiction
terms, to be mirrored by the owners:

| Faction | Motion signature (fiction read) | Doctrine tie (`02`) |
| --- | --- | --- |
| Trammel Guild | long efficient coasts; rare, perfect burns | patient / logistics |
| Grubstake Haulage | slow heavy wallow on ballistic arcs | mass / attrition |
| The Lambent | hard darting high-thrust bursts | high-thrust strike |
| Longview Syndicate | holds at range; sparse precise burns, patient repositioning (repositions late) — deliberate, reads as lurking | precision / sensor-denial |

#### 4.4 Diegetic UI & flavor

The HUD is framed in-world as **prospector's survey gear** — the instruments an
outfit reads to fly a field it cannot see with the naked eye. The visible gravity
field (L-point markers, dithered gravity-contour rings, sphere-of-influence
boundaries, transfer-window indicators) is not an omniscient overlay; it is *the
readout of the instruments*, the survey a working crew depends on (`04 §3`).
Alerts are the gear talking back — blunt, on-tone, a little sardonic (§4.1). Unit
barks, where they exist, are crew chatter in the faction's linguistic skin (§4.2):
the Guild reports vectors, Grubstake grumbles, the Lambent intone, Longview
quotes a price. This framing keeps even the most abstract on-screen information
(a contour ring, a transfer window) inside the fiction rather than floating above
it. Cross-ref **`04 §3, §7, §9`** (gravity-field visualization, planning aids,
HUD).

### 5. Alliances, victory & elimination (fiction for locked mechanics)

#### 5.1 Alliances are pacts, fixed for the engagement

Teams are lobby-locked (`00-vision` Locked decisions; `02 §6.1`), and the fiction
matches the mechanic exactly: an alliance is a **pact struck before the drop** — a
compact between outfits to split a Claim, honored (or at least unbroken) for the
duration of the fight. There is no mid-match diplomacy because there is no
mid-match diplomacy in the game; a pact made in the lobby is a pact for the whole
engagement.

The opportunist, shifting-loyalty register — the marriages of convenience that
form and shatter — survives **only as free-for-all flavor** (§7.7): in FFA there
are no pacts, everyone is a rival, and the "trust no one" texture lives in the
*framing*, never in a mechanic that lets alliances change once the match begins.
This keeps the fiction honest about what the game actually does.

#### 5.2 The home base as your claim

Your **home base** is the stake that makes the ground yours: your foothold, your
refinery, and the fixed anchor that marks the field as claimed (§1.2; `02 §6.5`;
`04 §12`). It is the one place on a restless board that does not move — the mental
landmark players navigate by, the heart of your economy, and the target every
siege is aimed at. Fictionally it is where an outfit *plants its flag*: to hold
the Claim is to hold your base, and to lose it is to lose the ground.

#### 5.3 Elimination & the last stand

To take the Claim is to be the last power with a foothold; that is why the win
condition is elimination (`00-vision` Win condition; `02 §6.5`). When your home
base falls, you lose your production and your claim to the ground — but your
ships in the black do not vanish. They **fight on** on the slush already in their
tanks (§2.3): a doomed, dangerous last run whose clock is set by the fact that
*nothing is refining more* — no base, no new slush, and no resupply, because when
the base dies the forward stock is stranded with it (`02 §6.5`, carried-fuel-only).
What each hull carries only ever runs down, until the fuel is gone and you drift
(§1.4). Then you spectate.

The fiction owns the *feel* of this — the last stand is meant to read as a crew
that lost the yard and decided to make the survivors pay for it — while the
mechanics (remnant behavior, fuel bound, spectate transition) are owned by **`02
§6.5`** and its readability by **`04 §12`**. Kingmaking, in FFA, is accepted
frontier texture: a dying outfit spending its last slush to settle a grudge is
exactly the register "The Claim" is written in — bounded, in the end, by the tank.

---

## PART 2 — FIRST PLAYABLE (lore MVP cut)

The First Playable proves the core loop with the minimum fiction required to make
it read as a coherent *place*, not a physics sandbox. Lore's bar is small and
concrete (§6.3); everything past it is Vision.

### 6.1 What ships

- **Three factions, fully identified and finally named:** the **Trammel Guild**,
  **Grubstake Haulage**, and the **Lambent** — each with its silhouette, material,
  motion signature (§4.3), linguistic skin (§4.2), and doctrine tie to `02 §5`.
- **The Spindle / Claim framing** (§1.1) at the depth that explains, in one
  sentence, why everyone is fighting: a fresh Drift strike no one owns yet.
- **The body archetypes** (§1.2) the first generated maps use (the Cinder, the
  Baron, Lodes, Slagworlds, Wakes) — enough named character that a generated
  system reads as a place, without a fixed atlas the generator can't honor.
- **Drift canon** at minimum depth (§2): finite-and-unsharable, the extraction
  pulse, the intrinsic glow, and the slush-vs-Drift distinction that the
  fuel-as-cargo pillar needs (`02 §3.4`).
- **Tone and naming applied to all shipping content** (§4.1–4.2): faction and unit
  flavor-names for the shipped roles, HUD alert voice, victory/defeat lines.
- **The cult's fixed emission** as the one signature faction glow (§4.3): a hot
  white-violet core reserved out of the 8 owner hues, locked with ux (§7.6).

### 6.2 What is deferred to Vision

- The **Longview Syndicate's** full faction bible and all sensor-denial fiction
  (§3.5).
- Deep **Spindle history and timeline** (§7.5) — the MVP needs a place, not an
  epic.
- Extended **codex, unit barks, and secondary flavor**; the full multi-faction
  naming roster beyond the shipped roles.
- Any **FFA-specific "shifting loyalties" framing** beyond a one-line stance
  (§5.1, §7.7).

### 6.3 First Playable acceptance for lore

The bar, stated so it can be tested: **a new player can tell the three factions
apart by look, motion, and name, and can say in one sentence why everyone is
fighting.** That is the whole of what lore owes the MVP. Concretely:

- Shown three ships at icon scale (no color, no labels), a new player can name
  which outfit each belongs to from silhouette + motion alone (§4.3).
- Shown the three faction names and the word "Drift," a new player can guess each
  outfit's personality and state the stakes ("there's a strike, nobody owns it,
  everybody wants it").

Nothing more is required of lore for First Playable.

---

## PART 3 — OPEN QUESTIONS

Explicit and owned; nothing vague hides in the prose above.

- **7.1 — Per-Claim body naming.** *(Resolved in principle, detail open.)* Bodies
  are named by **archetype** (§1.2), not a fixed atlas, because the map is
  generated per match (`03`). Open detail: do generated bodies get
  procedurally-assigned proper names, player-supplied tags, or archetype labels
  only? Co-decide with **`04`** (how a body is labeled on the board) and **`03`**
  (what the generator emits per body). Low risk; does not block the draft.

- **7.2 — Final faction names.** *(Resolved.)* Locked in §4.2: Trammel Guild,
  Grubstake Haulage, the Lambent, the Longview Syndicate. The `00-vision.md`
  working names are superseded. Remaining: propagate into `02`/`04` at the Phase 3
  consistency pass.

- **7.3 — Drift's in-world nomenclature.** *(Resolved.)* "Drift" is the universal
  miners' slang and the canonical term (§2.1); "slush" is propellant (§2.3). Each
  outfit's private name for Drift follows its linguistic skin (§4.2) — Guild "the
  Condensate," Grubstake "paydirt," Lambent "the Gift," Longview "the asset" — as
  flavor, with "Drift" as the shared word everyone actually uses.

- **7.4 — Cause of the restless board.** *(Resolved with architect — confirmed on
  record.)* Canonized in §2.2: the system is unusually lively **because it is
  saturated with Drift** — a strictly static backstory property, paired with
  "young/restless" imagery, under the bounded/deterministic guardrail (§1.3).
  Architect confirmed this fits the stability model with no conflict and cites
  §1.3/§7.4 from `03`; the guardrail register maps to `03 §3.3` (determinism) and
  `03 §3.4` (stability validator). No remaining conflict; no digging shifts a body.

- **7.5 — History depth.** *(Open, low priority.)* How much backstory to canonize
  vs. leave implied. First Playable needs a place, not an epic (§6.2); the current
  stance is to canonize only what a body, an outfit, or a mechanic needs, and
  leave the Spindle's deeper history implied. Revisit for Vision.

- **7.6 — Cult emission hue.** *(Resolved with ux.)* Locked: **hot white-violet
  core, reserved out of the 8 owner hues** (§4.3). ux confirmed it collides with
  none of the 8 owner colors — including the reddish-purple owner tint — because
  the glow reads on the brightness/bloom dimension (a bright bloom on the hull
  core) while ownership rides on the outline/banner tint; different visual channels
  co-existing on one sprite. **Emission-clearance check done** against ux's final
  candidate hexes (the two blues #66C2F2 / #2E86D6 and reddish-purple #E68FBE): the
  white-violet core clears all three on value + saturation + the bloom dimension;
  the nearest neighbor is the reddish-purple, so the emission is biased **cool
  (blue-violet-white)** for margin (§4.3). Co-canonized in `04 §8`/OQ4. **Reciprocal cross-check
  done** (against ux's candidate 8-owner set, `04 §16`): the faction *sprite*
  palettes clear all eight as dominant hull hues — Trammel pale metal (cool
  silver-white), Lambent crystalline (dark/translucent), and Longview dark chrome
  are near-neutral and low-saturation. The one item to hold: Grubstake's rust
  material sits near the orange and vermillion owner slots, so it stays a
  **desaturated brown/ochre** material read and — per §4.3 — lives on the hull
  *fill* at close-up only, while ownership rides on outline/banner/glyph at icon
  scale; the two never compete on the same channel at the same scale. No owner slot
  needs shifting.

- **7.7 — FFA vs. team framing.** *(Resolved.)* FFA gets a distinct *flavor*
  stance only — the "trust no one, no pacts" register (§5.1) — never distinct
  mechanics. Team play wears the "pact struck before the drop" framing. One line
  of framing each; no mechanical divergence.

- **7.8 — Naming ownership.** *(Resolved with gameplay — role list received.)* `02`
  owns the functional *role* names — stable, faction-agnostic, load-bearing for its
  tables; this bible owns the *flavor* name and per-faction linguistic skin layered
  on top (§4.2). One role = one gameplay concept with up to four faction-flavored
  names. Gameplay handed over the locked First Playable role list (`02 §8`: home
  base, outpost, extractor, refinery, depot, tanker, strike craft, lance craft,
  sensor picket), now fully skinned in the §4.2 table; gameplay confirmed extractor
  and outpost are two distinct roles, exactly two combat-hull roles ship (kinetic
  strike craft + energy lance craft, both shared-toolkit and doctrine-tuned — no
  per-faction generic combatant), and refinery is a nameable role (minerals →
  slush) even if it ends up a base capability rather than a standalone build. The
  Vision-only roles (interceptor/PD, missile craft, the syndicate's denial craft)
  are skinned in the Vision pass (§6.2). Closed. (Note: `02` still uses working
  descriptors engineers/haulers/cult as functional handles; final-name propagation
  is a Phase 3 cross-consistency item, not a conflict.)
