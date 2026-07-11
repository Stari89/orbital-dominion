# 01 — Lore Bible (Orbital Dominion)

> **Status: REVERT PASS 2026-07-12.** Gate 1 was re-opened by director call to
> restore legacy's three-faction Linux/Mac/PC premise
> (`notes/faction-revert-brief.md`); this bible's faction section (§3) and all
> faction-dependent naming and visual-fiction content are rewritten to match the
> revised `00-vision.md`. Everything the revert does not touch — the Spindle/Claim
> setting, Drift/slush canon, the body archetypes, the bounded-board and
> no-body-moving guardrails — carries over unchanged from the Phase 2b draft.
> Cross-references to `02`/`03`/`04` use their pre-revert section numbers where
> those docs haven't yet landed their own revert passes; expect drift until the
> next cross-consistency pass reconciles them.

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
  among them. Frontier graveyard flavor; the register the Dominion picks its
  salvage from (§3.4).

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
and why fuel is a cargo you ship rather than a number you spend (§2.3).
Cross-ref **`02`** (core loop, delta-v as master currency).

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
advanced fabrication and the highest tiers of tech and units across all three
outfits (`02 §3.1` resource model). Its glow is **intrinsic**: the crystal is
lit from within, a hard, faintly wrong luminance that no coating fully hides.
This intrinsic light is the diegetic basis for the numinous "this material is
not natural" read the art wants (`04` emissive rendering). No outfit burns
Drift itself or wears its glow as a mark of faith — that heresy belonged to a
now-retired faction and is not canon here (§2.3).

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

No outfit burns Drift itself, and none cuts its slush with the ore. All three
factions fly on the same slush, refined the same way — what distinguishes them
is what each does with the tank it's given. The Dominion's overclock hook
spends thrust and hull integrity past the rated limit (`02 §5`); that is a
hardware risk, not a fuel grade. Cross-ref **`02 §3.1`**.

### 3. The powers (faction identity — not mechanics)

#### 3.1 Framing

The powers of the Spindle are **rival prospector-outfits**, not nations and not
races — but unlike the model this section once described, they no longer share
a toolkit. Each runs the same economy, the same physics, and the same win
condition, but builds and fights out of a **completely different engineering
culture** (`00-vision` Factions; `02 §5`). This is **high asymmetry**: the
"shared commander's toolkit plus a doctrine dial" model is retired (see
`notes/faction-revert-brief.md`) — an outfit's construction method and combat
identity are its own, not a shared frame with one dial turned. The mechanical
shape of each doctrine and its signature hook are owned by **`02 §5`**; this
section owns only what those outfits *are*: their personality, their
silhouette, their motion, and their names.

Because teams are lobby-locked (§5.1), faction fiction **never assumes mid-match
betrayal**. An outfit is a coherent culture with a way of building and a way of
talking; it is not defined by who it stabs. And because any player may pick any
outfit, including two players picking the same one in a mirror match
(`02 §5.1` / `02 §6.1`), each faction's identity must ride on channels that
survive being duplicated and recolored — silhouette, material, and motion,
never ownership hue (§4.3).

**Three powers, all shipping in First Playable**, spaced across as wide a
personality gamut as three sides can hold so each reads instantly, even at a
handful of pixels: **The Collective**, **Hegemony Corp**, and **The Dominion**
— three answers to the same question ("how do you build and crew a fleet to
take a Claim?") drawn from a joke as old as computing itself. There is no
fourth outfit and no deferred faction; the prior Longview Syndicate concept is
retired outright (`notes/faction-revert-brief.md`).

#### 3.2 The Collective — the open-source swarm *(ships in First Playable)*

Communal, adaptive, unbothered by ownership. The Collective isn't a company or
a crew — it's a *practice*: anyone with the plans and enough scrap can build a
Collective hull, and anyone who improves the plans pushes the change back out
for the next hull down the line. They showed up on this Claim the way they
show up on every Claim — because someone leaked the survey data, and a
thousand independent prospectors decided, separately and simultaneously, to go
take a look. There is no Collective boss to kill; there is only the swarm, and
the swarm keeps building (`02 §5`, doctrine hook: **modular ship
construction** — hulls built from interchangeable modules, no vulnerable
command ship).

- **Silhouette:** mismatched, bolted-together, visibly modular — panels,
  tanks, and weapon pods from a dozen different hull families jammed onto one
  frame with exposed bolts and patch plating. Nothing about a Collective hull
  looks like it shipped from one factory, because it didn't.
- **Material:** raw and unfinished metal, cannibalized parts, and a fixed
  **green terminal-glow** at every seam, vent, and readout — the one light
  that's always on, whatever else got bolted on around it (§4.3).
- **Motion (shared spec, §4.3):** small constant corrections as a hull's
  modules balance load against each other — never quite settled, always
  adjusting — but the swarm in aggregate reads as fluid, a school of fish
  rather than a formation. The eye reads them as *the ones who never stop
  tinkering, even mid-flight.*

Their hull lines take names in the spirit of the old joke — short, faintly
nerdy, distro-flavored — but shipped copy must use **invented parody names**,
never real distro trademarks (§4.2). "Is this hull named after a real project"
is a standing check on any Collective flavor text before it ships.

#### 3.3 Hegemony Corp — the premium integration *(ships in First Playable)*

Proud, proprietary, and allergic to a loose bolt. Hegemony Corp doesn't build a
fleet, it *launches a product line* — once, perfectly, rather than iterate in
public the way the Collective does. Every Hegemony hull is self-contained,
vertically integrated, and finished to a standard nobody else on the Claim can
match — at the cost of being unable to un-commit once a hull is built (`02 §5`,
doctrine hook: **few high-quality units** — a small roster of expensive,
self-contained ships).

- **Silhouette:** seamless white/silver curves, unibody construction, no
  visible bolts, vents, or seams. It looks machined from one piece, because in
  Hegemony's telling, it was.
- **Material:** brushed white/silver, soft even lighting, no clutter, no
  patchwork — the cleanest hull on the Claim, and the best possible canvas for
  the ownership tint to read on (§4.3).
- **Motion (shared spec, §4.3):** smooth, confident, minimal correction —
  Hegemony hulls move like the trajectory was already solved before the burn.
  The eye reads them as *the ones who never look like they're trying.*

Hegemony's linguistic skin (§4.2) is corporate product-naming: clean,
singular, capitalized nouns presented like trademarks. "Hegemony doesn't need
a slogan. Hegemony *is* the slogan."

#### 3.4 The Dominion — the overclocked brute force *(ships in First Playable)*

Brash, maximalist, and constitutionally unable to leave a part under-rated.
The Dominion runs whatever hardware it could scavenge, buy, or bolt together
over a decade of Claims — old military surplus fused to last month's weapon
tech, backwards-compatible by necessity because nobody's throwing away a
working gun. What the Dominion lacks in elegance it makes up in raw,
overdriven power: every hull runs its systems past the number on the spec
sheet, trading a real risk of cooking itself for a burst nothing else on the
Claim can match (`02 §5`, doctrine hook: **overclocking tanks** — heavy,
durable units that push past safe limits for burst power, at risk of
self-damage).

- **Silhouette:** chunky, bulky, generationally mismatched — oversized weapon
  barrels, visible heat-pipes and cooling fans, hardware bolted on because it
  worked, not because it matched.
- **Material:** scavenged plating in a dozen finishes, and a fixed
  **multicolor accent-lighting rig** — cycling, never a single held hue —
  running the length of every hull (§4.3). It is the one thing every Dominion
  owner insists on, whatever else they can't afford to fix.
- **Motion (shared spec, §4.3):** aggressive, high-variance burns; hulls
  visibly strain and shudder under thrust, with the occasional stutter or
  backfire that reads as the overclock costing something. The eye reads them
  as *the ones running hotter than they should, right up until they don't.*

The Wakes' derelicts and dead comets (§1.2) are where the Dominion does its
actual shopping — the graveyard-salvage register once carried by a retired
outfit now belongs here.

#### 3.5 No single-point dependency

No outfit's identity or fiction may hinge on one irreplaceable unit type. This
is a canon rule, not a preference: legacy's Prism-style single-point-of-failure
is explicitly rejected (`00-vision` Rejected alternatives; `02 §5`). Every
power stays self-sufficient and mirror-matchable at any team size — the
Collective is still the Collective with three hulls or thirty, Hegemony's
doctrine doesn't change because it only ever fields one hull at a time, and
the Dominion's brute-force identity never hinges on any single scavenged hull
design. Fiction must describe cultures and ways of building, never a keystone
gadget the whole outfit collapses without.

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
| "Somebody forked the hull again. It's uglier. It's faster. Ship it." | "The engineering department filed a design change." |
| "You lost the yard. Ships fly till the slush runs out — make it count." | "Your home base is destroyed. Remaining units will operate autonomously." |
| "That Dominion tank just cooked its own capacitor bank showing off. Worth it." | "Dominion unit sustained self-inflicted damage from overclocking." |

Rule of thumb: if a line could appear in a spreadsheet, it is off-tone. If it
sounds like a tired prospector saying it into a helmet mic, it is on-tone.

#### 4.2 Naming conventions

Names are **short, evocative, pronounceable, and era-appropriate** — one or two
words, no invented alien phonemes, no lore-dump compounds. The Spindle is a
human frontier, so its language is human: each outfit's speech is drawn from a
real, recognizable culture of *building things* — open-source, corporate
product, and PC-gaming hardware — so a name signals its allegiance before you
know anything else.

**The locked names** (these replace the `00-vision.md` working names everywhere):

- **The region / setting:** the **Spindle** (frontier belt); a **Claim** (one
  struck system = one match); **Drift** (the ore); **slush** (propellant); and
  the body archetypes of §1.2 (the Cinder, the Baron, Lodes, Slagworlds, Wakes).
- **The three powers:** **The Collective** (open-source swarm), **Hegemony
  Corp** (premium integration), **The Dominion** (overclocked brute force).
  *(Supersedes the Trammel Guild / Grubstake Haulage / the Lambent / the
  Longview Syndicate model entirely — see `notes/faction-revert-brief.md`.)*

**Per-faction linguistic skin** (governs unit flavor-names, structure names, and
in-world barks):

- **The Collective — open-source / command-line terse.** Nouns straight from
  software culture: *Fork, Patch, Daemon, Root, Kernel, Cache, Mirror, Grep,
  Pipeline.* Lowercase-feeling, faintly nerdy, never grand.
- **Hegemony Corp — product / marketing / trademark-clean.** Single
  capitalized nouns that read like a product line: *Prime, Halo, Studio,
  Vault, Genius, Campus, Valet.* Never plural, never hyphenated.
- **The Dominion — PC-gaming / hardware culture, loud.** Terms lifted straight
  from the rig: *Rig, Tower, Frag, Ping, Overclock, Reload, Furnace, Stack,
  Miner.* Always a little too much.

**Shipping-copy caution (Collective hull names).** Legacy's joke was "ships
named after distros"; the joke survives, but shipped flavor text must use
**invented** distro-style names, never real ones — trademark risk aside, a
parody name reads funnier anyway. Working examples: *Drebian, Redcap, Alpen,
Slacker, Archon* — all clearly "doing the bit" without naming an actual
project. Flag any Collective hull name against real open-source projects
before it ships.

**Faction flavor-names layer on top of gameplay's functional role names (§7.8).**
Gameplay (`02`) owns the stable, faction-agnostic *role*; this bible owns the
*flavor name* each outfit gives that role. One role = one gameplay concept,
worn by up to **three** faction-flavored names (down from four — the Longview
row is retired, not merely deferred). The table below maps the **First
Playable role list gameplay locked** (`02 §8`: home base, outpost, extractor,
refinery, depot, tanker, strike craft, lance craft, sensor picket) into each
faction's linguistic skin. Note the flavor names deliberately avoid gameplay's
functional words — the energy unit's *role* is "lance craft," so no faction's
flavor name is "Lance."

| Functional role (owned by `02`) | The Collective | Hegemony Corp | The Dominion |
| --- | --- | --- | --- |
| Home base | the Root | the Campus | the Rig |
| Outpost | the Fork | the Store | the Tower |
| Extractor | the Daemon | the Harvest | the Miner |
| Refinery | the Pipeline | the Studio | the Furnace |
| Depot | the Cache | the Vault | the Stack |
| Tanker | the Mirror | the Valet | the Reload |
| Strike craft *(kinetic)* | the Patch | the Prime | the Frag |
| Lance craft *(energy)* | the Kernel | the Halo | the Overclock |
| Sensor picket | the Grep | the Genius | the Ping |

**Signature-verb flavor names.** The mechanical verbs behind each faction's
doctrine hook are owned by `02 §5` and are being locked there in parallel with
this revert; the names below are this bible's proposed in-fiction phrasing,
sent to gameplay to adopt or rename once the mechanical verb is final:
Collective *modular ship construction* → **compiling a hull**; Hegemony Corp
*few high-quality units* → **the launch**; Dominion *overclocking tanks* →
**redlining** (doubles as their own linguistic-skin word, above).

#### 4.3 Visual-fiction rules

The identity split is a **hard constraint** (agreed loremaster ↔ ux, Phase 1;
`00-vision` Factions; `04 §8`) and survives the revert unchanged:

- **Faction = silhouette + material treatment + motion signature.** This is the
  stable identity, and it is deliberately hue-independent so it survives under an
  ownership tint and under mirror-match duplication.
- **Ownership = a separate per-player hue channel** (up to 8), carried on hull and
  outline and banner. Faction palettes **never** double as the 8 owner colors.
- **Relationship (ally/enemy/neutral) = a separate layer**, static per match
  because teams are lobby-locked (§5.1). It is a rendering concern owned by ux,
  not a hue hardcoded to a side.

**Two factions now carry a fixed emission signature, not one.** The old rule —
one faction's glow is locked and immune to the ownership tint, because
emission reads as brightness/bloom rather than hull hue — is reused for both:

- **The Collective's green terminal-glow** (vents, seams, readouts) is a fixed
  emissive accent, not the hull's dominant hue. It must clear whichever owner
  hue sits nearest green in the 8-owner set.
- **The Dominion's accent lighting** is fixed as a **cycling multicolor rig,
  never a single held hue** — it is defined by *always changing*, which is
  itself what keeps it from ever reading as one competing owner color.
- **Hegemony Corp carries no emission signature.** Its identity is the
  *absence* of glow and clutter; its clean white/silver hull is, if anything,
  the best possible canvas for the ownership tint to read on.

**Resolved with ux (§7.6).** ux's revert-pass legibility check (`04` OQ4/OQ11,
§8, §16) ran both emissions against the current 8-owner-hue candidate set. The
Collective's green terminal-glow stays a **dim, desaturated CRT-phosphor
green**, restricted to seams/vents/readouts as a small-area bloom — never a
saturated hull-fill hue — which is what keeps it off owner slot 3's saturated
bluish-green (Okabe–Ito slot 3). Canon commits to "dim phosphor green," not a
specific hex; the exact value is ux's implementation call. If playtest still
reads a collision, either fallback is acceptable canon: bias the glow toward
amber/cyan instead of green, or reserve owner slot 3 out of Collective
matches. The Dominion's cycling rig resolves the same way ux proposed: it
reads through **animation** (a slow cycling pulse) while ownership stays a
static, non-animating hue, so the two channels are never asked to agree at a
single instant. Hegemony Corp's achromatic hull clears all 8 by construction —
no open issue there.

**Motion signature is a three-way shared spec** (loremaster + gameplay + ux,
locked Phase 1; `04` OQ7 — reopened by the revert, §7.6). Motion is the most
legible identity carrier on a moving board — the eye reads velocity and burn
cadence even at ~3 px — so a faction's movement profile must serve fiction
(this bible), doctrine (`02 §5`), and legibility (`04 §4`) at once:

| Faction | Motion signature (fiction read) | Doctrine tie (`02`) |
| --- | --- | --- |
| The Collective | constant small corrections per-hull; fluid, school-of-fish swarm in aggregate | modular / self-repair |
| Hegemony Corp | smooth, confident, minimal-correction glides — moves like it's already solved | premium / few high-quality |
| The Dominion | aggressive high-variance burns; visible strain, occasional stutter or backfire | overclock / burst-at-risk |

#### 4.4 Diegetic UI & flavor

The HUD is framed in-world as **prospector's survey gear** — the instruments an
outfit reads to fly a field it cannot see with the naked eye. The visible gravity
field (L-point markers, dithered gravity-contour rings, sphere-of-influence
boundaries, transfer-window indicators) is not an omniscient overlay; it is *the
readout of the instruments*, the survey a working crew depends on (`04 §3`).
Alerts are the gear talking back — blunt, on-tone, a little sardonic (§4.1). Unit
barks, where they exist, are crew chatter in the faction's linguistic skin
(§4.2): the Collective chatters in status updates, Hegemony Corp speaks like a
product briefing, the Dominion brags between burns. This framing keeps even the
most abstract on-screen information (a contour ring, a transfer window) inside
the fiction rather than floating above it. Cross-ref **`04 §3, §7, §9`**
(gravity-field visualization, planning aids, HUD).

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

- **Three factions, fully identified and finally named:** **The Collective**,
  **Hegemony Corp**, and **The Dominion** — each with its silhouette, material,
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
- **The two fixed emission signatures** (§4.3): the Collective's dim
  phosphor-green terminal-glow and the Dominion's cycling multicolor rig —
  cleared against the revert's owner-hue set with ux (§7.6).

### 6.2 What is deferred to Vision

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

- **7.2 — Final faction names.** *(Resolved, revert 2026-07-12.)* Locked in
  §4.2: The Collective, Hegemony Corp, The Dominion. Supersedes the Trammel
  Guild / Grubstake Haulage / the Lambent / the Longview Syndicate model
  entirely, per `notes/faction-revert-brief.md`. Propagation into `02`/`03`/`04`
  is each author's parallel Phase-2 revert work; cross-doc section numbers this
  bible cites (e.g. `02 §5.x`) may drift until those passes land and get
  reconciled at the next cross-consistency pass.

- **7.3 — Drift's in-world nomenclature.** *(Resolved, revert 2026-07-12.)*
  "Drift" is the universal miners' slang and the canonical term (§2.1); "slush"
  is propellant (§2.3). Each outfit's private name for Drift follows its
  linguistic skin (§4.2) — Collective "the source," Hegemony Corp "the asset,"
  Dominion "the loot" — as flavor, with "Drift" as the shared word everyone
  actually uses.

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

- **7.6 — Emission-signature clearance.** *(Resolved with ux, revert
  2026-07-12.)* Two factions now carry a fixed emission signature instead of
  one (§4.3): the Collective's dim desaturated green terminal-glow (bloom-only,
  never a saturated hull-fill, kept off owner slot 3's bluish-green — amber/cyan
  bias or slot-3 reservation as fallback if playtest disagrees) and the
  Dominion's cycling multicolor accent rig (resolved by animation: a moving
  color reads as Dominion material, a static color reads as ownership). Checked
  against ux's candidate 8-owner-hue set (`04` OQ4/OQ11, §8, §16); Hegemony
  Corp's achromatic hull clears all 8 by construction. Exact hex values remain
  ux's implementation call.

- **7.7 — FFA vs. team framing.** *(Resolved.)* FFA gets a distinct *flavor*
  stance only — the "trust no one, no pacts" register (§5.1) — never distinct
  mechanics. Team play wears the "pact struck before the drop" framing. One line
  of framing each; no mechanical divergence.

- **7.8 — Naming ownership.** *(Resolved with gameplay pre-revert; role
  skinning re-applied and re-confirmed 2026-07-12.)* `02` owns the functional
  *role* names — stable, faction-agnostic, load-bearing for its tables; this
  bible owns the *flavor* name and per-faction linguistic skin layered on top
  (§4.2). One role = one gameplay concept with up to **three** faction-flavored
  names (down from four — the process, not just the Longview row, survives the
  revert). The First Playable role list (`02 §8`: home base, outpost,
  extractor, refinery, depot, tanker, strike craft, lance craft, sensor
  picket) is now fully re-skinned for the three restored factions in the §4.2
  table. Checked against gameplay's parallel `02` revert: strike craft and
  lance craft remain **two shared functional roles across all three
  factions** — Hegemony and the Dominion field them as fixed hulls, the
  Collective assembles them as modular recipes on the same chassis (`02 §5.4`,
  `02` combat roster table) — so the high-asymmetry model (§3.1) does not
  break the two-combat-role structure or this bible's per-faction naming
  table. Closed.
