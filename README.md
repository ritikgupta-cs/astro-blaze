# Astro Blaze 🚀

A fast-paced HTML5 Canvas arcade space shooter built with zero dependencies — ready to play on desktop and mobile via GitHub Pages.

## Features
- **Procedural Unique Asteroids**: Every asteroid gets its own irregular polygon silhouette, size tier (small / medium / large), craters, mineral palette, spin, and damage cracks. Large asteroids split into smaller ones when destroyed!
- **Time-Based Speed Ramp**: Both your **spaceship speed** and **asteroid fall speed** accelerate smoothly over time (tracked live via the `SPD` multiplier in the HUD).
- **Level-Based Fire Rate**: Your firing rate automatically increases every level (tracked live via `RATE` in the HUD).
- **Attacking Villain Satellites & Rockets**:
  - **Level 3+**: Hostile **Satellites** drift across space, telegraph their shot, and fire aimed plasma bolts back at you.
  - **Level 4+**: Sleek **Attack Rockets** lock on with a warning alert and launch crimson missiles while diving.
  - **Level 6+**: **Dread Command Satellites** fire 3-way spreads and guarantee bonus power-up drops.
- **Falling Bonus Power-Ups**:
  - **Triple Fire (`///`)** — 3-way spread shot (stackable duration).
  - **Stealth Shield (`◈`)** — Cloak & invincible hex-shield mode; enemy shots and asteroids harmlessly deflect/shatter on contact.
  - **Bomb Clear (`✹`)** — Massive shockwave clears every asteroid, enemy, and bullet on screen.
  - **Overdrive (`⚡`)** — Temporary +75% firing rate boost (stacks with Triple Fire!).
  - **Hull Repair (`✚`)** — Restores +1 life (up to 5).
- **Extras**: Combo multiplier, Web Audio synthesized SFX with mute toggle, persistent high score (`localStorage`), pause menu, responsive mobile touch-drag controls, and `prefers-reduced-motion` support.

## Controls
- **Move**: `←` `→` `↑` `↓` or `W` `A` `S` `D` (or click/touch & drag on canvas)
- **Fire**: Auto-fire is enabled by default (`F` or HUD `AUTO` button to toggle; hold `Space` to fire manually)
- **Pause / Resume**: `P` or `Esc`
- **Mute Audio**: `M`

## Local Run
Open `index.html` directly in any modern browser, or serve it with:
```bash
python -m http.server 8080
```
