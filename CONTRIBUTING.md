# Working on Outrider's Hero Points

Plain ES modules, no build step. Notes for anyone changing the module or connecting another one to it.

## Macro API

```js
const { api } = game.modules.get("outrider-hero-points");
api.openHistory();        // the log
api.refresh();            // GM: ask, then refresh
api.openSettings();       // GM: the settings
api.passTheTorch();       // selected token or assigned character
api.passTheTorch(actor);  // explicit giver
```

## Hooks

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
media/                 # README pictures, not in the release zip
tools/make-sounds.py   # synthesises the sounds (needs ffmpeg)
```

## Adding a feature
1. Create `scripts/features/<name>.js` exporting `id`, `init()`, and optionally `ready()`. Anything needing GM authority: `registerGMHandler()` in `init()`, `executeAsGM()` at runtime.
2. Use `featureSettings(id, "<I18nKey>")` for settings; strings go under `OHP.Features.<I18nKey>`. To show a setting, add it to `settings-declaration.js`, with its texts under `OHP.Window.Field`.
3. Import it and append it to `FEATURES` in `features/index.js`.
