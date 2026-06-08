# Solar System Aesthetics — Design Spec

> **Status:** Design approved (brainstorm 2026-06-07). Scope: rendering of celestial bodies (star, planet, moons) in the client. Ships/units, projectiles, and the existing render-loop crash are out of scope.

## Goal

Replace the flat mass-colored circles that currently represent celestial bodies with **procedurally-shaded pixel-art spheres** that look good across the entire zoom range, with **direction-aware lighting** (day side faces the star) and a **level-of-detail (LOD) system** so bodies stay crisp from a 4px blip to a screen-filling planet.

This is a **client-side rendering** concern only. It does not touch the authoritative simulation and is not bound by the sim's determinism rules — but body appearance must be _stable_ (see [Seeding](#seeding--determinism)).

## Visual identity

- **Full-color pixel art** (the "PX-A" direction). No CRT scanlines.
- Bodies are rasterized at low resolution and displayed with nearest-neighbor scaling (`image-rendering: pixelated` equivalent in Pixi: `scaleMode: 'nearest'`), so pixels are sharp and chunky on purpose.
- Hard **shade banding** (≈5 quantized brightness steps) is the core of the look — not smooth gradients.
- Each body sits on the existing dark starfield with a soft per-body glow.

## Body taxonomy

Bodies are classified by mass (matching the current `massToColor` thresholds in `body-sprite.ts`):

| Kind       | Mass    | Color ramps                        | Lighting                                    |
| ---------- | ------- | ---------------------------------- | ------------------------------------------- |
| **Star**   | ≥ 10000 | corona ramp (deep red → white-hot) | self-lit (radial brightness), no terminator |
| **Planet** | ≥ 100   | ocean ramp + land ramp             | lit by star (terminator)                    |
| **Moon**   | < 100   | grey ramp + craters                | lit by star (terminator)                    |

The **light source** is the dominant star (the most massive body; in the current system, body index 0 at the origin). All non-star bodies are lit from it.

A body's **world radius** is its current display radius (`massToRadius(mass)`, clamped 3–30u). On-screen pixel diameter = `2 · worldRadius · camera.zoom`.

## Procedural sphere renderer

A pure function rasterizes a body into an RGBA buffer:

```
renderBody(res, kind, seed, lightDir, featureFlags) -> ImageData (res × res)
```

For each pixel `(px, py)` inside the disc of radius `res/2`:

1. **Sphere normal.** `dx, dy` = normalized offset from center; skip if `dx²+dy² > 1`. `dz = sqrt(1 - dx² - dy²)` (points at viewer). Normal `N = (dx, dy, dz)`.
2. **Lambert term.** `rawLam = N · lightDir`. (Star: brightness `= 1 - dist_from_center`, plus radial noise — no light direction.)
3. **Surface class.** Value-noise sampled at a frequency proportional to `res` decides ocean vs. land (planet) or smooth vs. crater (moon). Noise is seeded per body (see below).
4. **Sharp terminator + banding.** Brightness ramps from 0 to full over a narrow window: `t = clamp(rawLam / TERMINATOR_WIDTH, 0, 1)` (`TERMINATOR_WIDTH = 0.12`), quantized into `SHADE_BANDS = 4` steps and mapped across the 5-stop ramp. Small width = sharp day/night transition; few bands = minimal banding across the lit face. (Tuned after review — earlier `lam^0.85` × 5 bands spread too wide.)
5. Write the ramp color to the pixel.

Color ramps (5 stops each, dark→light) for ocean, land, grey/moon, corona are defined as constants and tuned during implementation; the brainstorm palette is the starting point.

### Dynamic lighting (terminator)

The light direction for a body is computed every frame from simulation positions:

```
lightDir2D = normalize(starPos − bodyPos)            // in-plane direction toward the star
lightDir   = (lightDir2D.x, lightDir2D.y, +0.25) normalized   // small +z so the lit limb isn't pure edge
```

Because the star sits in the orbital plane, roughly half the disc is lit and the terminator is the great circle perpendicular to `lightDir`. As a body orbits, the day side rotates to keep facing the star. Note the screen Y convention is **inverted** relative to world Y (see `worldToScreen`); `lightDir` must be computed in the same screen-space convention the rasterizer uses.

## LOD system

LOD is chosen by **on-screen pixel diameter**, not by zoom directly (a small moon and a large star at the same zoom need different tiers).

```
diameter = 2 · worldRadius · camera.zoom
```

- **Blip** (`diameter < 10px`): draw a simple filled disc (2–4px) — no sphere detail is resolvable. Tinted by body kind. This covers the far-out / `minZoom 0.1` end where a moon is ~1px.
- **Sphere tiers** — the texture is rendered ~`PIXEL_SCALE` (=4) times **smaller** than the on-screen size and nearest-neighbor **upscaled**, so each source texel is ~4 screen pixels — consistent chunky pixel-art at every zoom (a texture matched to the display size would downsample to a smooth sphere). Resolution snaps to a power of two, clamped:
  - Planet / Star: up to **256**; Moon: up to **128** (cap — moons never warrant 256); floor **8**.
  - `tier = clamp(nextPow2(ceil(diameter / PIXEL_SCALE)), 8, maxTierForKind)`
- **Beyond the top tier** (`diameter / PIXEL_SCALE > 256`): keep the top-tier texture and let Pixi scale it up further — pixels just get chunkier, which suits the aesthetic.

The Pixi `Sprite` for each body is sized to exactly `diameter` px regardless of which texture tier backs it, so apparent size tracks zoom continuously while texture detail steps. Because the texture is always smaller than the display size, bodies stay pixelated at all zoom levels (gaining more texels — detail — as they grow).

### Progressive detail (reward for zooming in)

Higher tiers enable extra surface features (lower tiers omit them — they wouldn't be visible and add cost):

| Feature                | Appears at tier ≥ | Notes                                                                                                                |
| ---------------------- | ----------------- | -------------------------------------------------------------------------------------------------------------------- |
| Cloud layer            | 64                | second value-noise layer, semi-transparent white; rotates with a deterministic phase derived from sim tick           |
| Night-side city lights | 128               | warm-yellow pixels sprinkled on **land** in the **shadowed** hemisphere (`lam < 0`); ties to the rotating terminator |

> Polar ice caps and an atmosphere rim were prototyped at tier ≥64 but **removed after review** — they read as "weird" against the flat pixel-art shading. The two feature flags (`caps`, `atmosphere`) and their colors (`ICE`, `ATMO`) are gone from `body-shading.ts`.

## Caching & re-render policy

Re-rasterizing a 256×256 sphere every frame for several bodies is wasteful, and the only inputs that change are the light angle (slowly, as bodies orbit) and the cloud phase.

- Cache textures keyed by `(bodyId, tier, quantizedLightAngle)`. Quantize the light angle to ~64 steps (≈5.6° each); re-render only when the bucket changes.
- Cloud phase (if animated) is likewise quantized to keep cache hits high.
- Evict tiers a body no longer uses (e.g., when zoomed away) to bound memory; keep at most the current and one adjacent tier per body.
- With ~3–10 bodies this keeps per-frame work near zero in steady state and small bursts on zoom/orbit transitions.

## Integration with existing code

- Replaces the body rendering in `packages/client/src/renderer/body-sprite.ts`. `BodyVisual` becomes a Pixi `Sprite` (nearest scale mode) plus its label, instead of a `Graphics` circle.
- A new module (e.g. `renderer/body-texture.ts`) owns the procedural rasterizer, ramps, tier selection, and texture cache.
- `updateBodyVisual` gains the camera zoom and the star's world position as inputs so it can compute `diameter` and `lightDir`, select the tier, set/swap the texture, and size the sprite. The off-screen culling already in `updateBodyVisual` is retained.
- `main.ts` already passes `camera`, `screenW/H` into `updateBodyVisual`; it must additionally resolve and pass the star position each frame. Body labels and the existing per-frame interpolation loop are unchanged.
- The glow can be a cheap additive halo sprite behind each body (or a Pixi filter on the body container), tuned per kind.

## Seeding & determinism

- Surface noise (continents, craters, clouds, city-light placement) is a pure function of `(bodyId, pixel coords)` via a hashed seed — **stable** for a given body across frames, runs, and clients (so it never shimmers and all players see the same world). This is cosmetic stability, separate from and not governed by the simulation's determinism rules.
- The terminator orientation derives from simulation positions, which are already deterministic, so lighting is automatically consistent.

## Out of scope

- Ship / unit sprites and projectiles (the LOD+rasterizer framework here is reusable for them later, but their art is a separate spec).
- The client render-loop crash (`updateParticleVisual` on changing particle count) — a separate bug.
- Camera zoom-limit changes — we keep the existing `0.1–200`.

## Testing

- **Unit-test the pure pieces:** `nextPow2`/tier selection across the diameter range (incl. blip threshold and the >256 clamp); `lightDir` computation for known star/body positions (planet left of star → lit on right, etc.); ramp/quantization mapping.
- **Determinism:** the rasterizer returns identical buffers for identical `(bodyId, res, lightDir, flags)` inputs.
- **Visual smoke:** drive the running client with the browser, screenshot at representative zooms (≈0.3, 5, 30, 100) and confirm blip → detailed-sphere transitions and that the day side faces Sol.

```

```
