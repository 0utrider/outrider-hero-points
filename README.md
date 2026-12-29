# Outrider's Hero Points

<div align="center">

[![Part of Outrider's Outpost](https://img.shields.io/badge/Part%20of-Outrider%27s%20Outpost-7000d6?style=for-the-badge)](https://0utrider.github.io/outpost/)
[![Available on Foundry Package Browser](https://img.shields.io/badge/Foundry-Package%20Page-7000d6?style=for-the-badge)](https://foundryvtt.com/packages/outrider-hero-points)

</div>

Hero Point enhancements for **Pathfinder 2e** and **Starfinder 2e** on Foundry VTT v14. SF2e shares PF2e's API (`game.pf2e`, `pf2e.*` hooks), so one codebase serves both. Each feature is switched on or off by itself.

## Features

The settings (GM only) are in the panel of [Outrider's Outpost](https://github.com/0utrider/outpost), the one settings window for every Outrider module: **Configure Settings → Outrider's Hero Points → Open Settings Panel**, or the **Hero Points Settings** macro. Install Outpost to change them. Without it the module keeps working on the settings it has, and shows where to get it. The Appearance page has a Test roll button that plays the die on your screen only.

| Feature | Default | What it does |
|---|---|---|
| Reroll Bonus | off, `+1d4` when on | Adds `+1`/`+2`/`+3` or a die (`+1d2`…`+5d2`, `+1d4`…`+3d4`, `+1d6`…`+1d20`) to Hero Point rerolls. Off for new installs since 1.5.0; worlds that already used the module keep it on. |
| Reroll Bonus: Scale by Level | off | Bonus comes from GM-editable level tiers instead (default 1d4 @ 1, 1d6 @ 7, 1d8 @ 13). Tiers can scale down, and `+0` is allowed. |
| Hero Die | on, gold | Gives the bonus die a polished-metal Dice So Nice look: gold with white numbers, chrome silver with blue numbers, or a plain custom die (white die, white numbers, black outline by default; all three colors adjustable). Tints the chat badge to match. Needs Dice So Nice for the 3D dice. With Dicer on, used while the Dicer themes are off. |
| Hero Die: Dicer themes | on with Dicer | With Dicer active, the Hero Die wears a Dicer theme: Polished Gold and Chrome Silver (matching the Dice So Nice looks) or one of the new skins (Amethyst, Obsidian, Starlight, Verdigris, Rose Gold). They also show on a Hero Points tab in Dicer's theme browser, and the Appearance page has a button that opens it there. To make your own (Dicer 1.5.23 or newer), duplicate one in Dicer, edit the copy, then pick it under Theme. Players see it without owning it, and it stays a Hero Points theme through Dicer's export and import (pick it again after an import). Turn the Dicer themes off to use the Dice So Nice look instead (Dicer 2). |
| Holiday Hero Die | on with Dicer and Dicey | While a holiday is in season, the Hero Die can wear [Dicey](https://github.com/0utrider/dicey)'s holiday look in place of the theme. Needs Dicey 1.2.0 or newer, and Dicer. |
| Keep the Better | off | Hero Point rerolls keep the higher total instead of always the new roll. |
| Reroll Rules: Rule | Standard | Galactic (a d20 result under 10 counts as 10) or Keeley's (the d20 is replaced by 1d10 + 10). |
| Reroll Rules: Doubles refund | off | Rolling the same natural number as the original gives the Hero Point back. Not used with Keeley's. |
| Reroll Rules: Bad-luck refund | off | A reroll that is still a failure, or a worse degree than before, gives the Hero Point back. |
| Pass the Torch | off | A player gives one Hero Point to an allied character (Token HUD button or macro). Runs on the GM's client, announced in chat. Needs a GM online. |
| Hero Point Log | on, 100 entries | A log of Hero Point rerolls, refunds, Pass the Torch and refreshes that every player can open. Written while a GM is connected. |
| Hero Point Refresh | GM macro | Sets Hero Points for the Party or all PCs at the start of a session: bring everyone up to N (Minimum), give N more (Add) or set exactly N (Reset). Only characters allied with the party. |
| Sounds | on, 50% | A short set of chimes: a ping when a point is spent, a fanfare when the reroll lands, a swell on a GM refresh and a soft pair of notes for Pass the Torch. Volume and a preview button are on the Sounds page. |

A Hero Point reroll card carries a small tag for each reroll rule in force (and for Keep the Better). The rule that gave the point back is drawn solid.

Mythic Point rerolls are untouched by all features.

### Macros

The module adds a Macros compendium and copies it into **Outrider's Mods / Hero Points** in the Macros sidebar (Observer for everyone): **Hero Point Log**, **Hero Point Refresh** (GM only), **Pass the Torch** and **Hero Points Settings** (GM only).

```js
game.modules.get("outrider-hero-points").api.openHistory();   // the log
game.modules.get("outrider-hero-points").api.refresh();       // GM: ask, then refresh
game.modules.get("outrider-hero-points").api.openSettings();  // GM: the settings
```

```js
game.modules.get("outrider-hero-points").api.passTheTorch();        // selected token or assigned character
game.modules.get("outrider-hero-points").api.passTheTorch(actor);   // explicit giver
```

### Hooks

For other modules. Both are called with `Hooks.call` on each client, and a handler changes the `context` object it gets. Handlers must be synchronous.

| Hook | When | `context` |
|------|------|-----------|
| `outrider-hero-points.sound` | Just before a sound plays (not for the settings preview, and not with Sounds off). Set `play = false` to silence it, or change `src` or `volume`. | `name` (`spend`, `fanfare`, `awe`, `torch`), `src`, `volume`, `play`, `message` (null for `spend`), `roll` (the new roll for `spend`, else null) |
| `outrider-hero-points.heroLook` | When the Hero Die is built, with Dicer and Dicey's holiday option on. Set `look` to a full Dicer appearance (and `tint` to a CSS color) to replace the theme. | `look`, `tint`, `user` |

## System coupling

SF2e currently shares PF2e's codebase and API (`game.pf2e`, `pf2e.*` hooks, resource slugs), so one module serves both.
Every spot that depends on that shared surface is tagged. If the systems diverge, start here:

```bash
grep -rn "@system-coupling" scripts/
```

## Layout

```
scripts/
  main.js              # boot: runs init/ready for every registered feature
  constants.js         # MODULE_ID, SUPPORTED_SYSTEMS, HOOK_PREFIX, slugs
  settings.js          # featureSettings(): namespaced "<feature>.<key>" settings
  settings-declaration.js # the settings pages, as data for the Outpost Panel
  lib/
    outpost-bridge.js  # connects the module to Outrider's Outpost (shared file, copied as is)
    bonus.js           # bonus choices, term builder, bonus-die marker
    reroll-context.js  # wraps Check.rerollFromMessage so preReroll handlers know the actor
    socket.js          # GM relay (module socket, no socketlib dependency)
  apps/
    history-window.js  # the log window
  features/
    index.js           # FEATURES registry, add new features here (order matters)
    reroll-bonus.js
    history.js         # the Hero Point log
    refresh.js         # GM refresh macro API
    content.js         # copies the macro pack into the world
    hero-die.js
    dicer-themes.js    # Dicer themes for the Hero Die
    sounds.js          # the chimes
    keep-better.js
    reroll-rules.js    # Galactic, Keeley's and the refunds
    pass-the-torch.js
lang/en.json           # OHP.Features.<Feature>.*
styles/main.css
assets/                # module icon, Outpost icon, sounds/
tools/make-sounds.py   # synthesises the sounds (needs ffmpeg)
```

## Adding a feature
1. Create `scripts/features/<name>.js` exporting `id`, `init()`, and optionally `ready()`. Anything needing GM authority: `registerGMHandler()` in `init()`, `executeAsGM()` at runtime.
2. Use `featureSettings(id, "<I18nKey>")` for settings; strings go under `OHP.Features.<I18nKey>`. To show a setting, add it to `settings-declaration.js`, with its texts under `OHP.Window.Field`.
3. Import it and append it to `FEATURES` in `features/index.js`.

## Install

Paste this manifest URL into **Add-on Modules → Install Module**:

```
https://github.com/0utrider/outrider-hero-points/releases/latest/download/module.json
```

## License

GPL-3.0-or-later. See `LICENSE`.
