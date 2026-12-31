# Outrider's Hero Points

<div align="center">

[![Part of Outrider's Outpost](https://img.shields.io/badge/Part%20of-Outrider%27s%20Outpost-7000d6?style=for-the-badge)](https://0utrider.github.io/outpost/)
[![Available on Foundry Package Browser](https://img.shields.io/badge/Foundry-Package%20Page-7000d6?style=for-the-badge)](https://foundryvtt.com/packages/outrider-hero-points)

<img src="media/hero-die.gif" width="600" alt="A Hero Point reroll: a purple d20 lands on 12 and a glowing, axe-shaped d4 on 3">

*Spend the point. Roll something extra.*

</div>

A Hero Point reroll is one more d20, and it can easily come up worse. This [Foundry VTT](https://foundryvtt.com/) module
lets a GM add a bonus die to it, change how the reroll works, and let players hand their points to each other. It works in
**Pathfinder 2e** and **Starfinder 2e**.

Everything that changes the rules is off until a GM turns it on. A new install starts with the sounds and the log. Mythic Point
rerolls are never touched.

## Install

Paste this manifest URL into **Add-on Modules → Install Module**:

```
https://github.com/0utrider/outrider-hero-points/releases/latest/download/module.json
```

| | |
|---|---|
| **Needs** | Foundry VTT 14, with PF2e or SF2e. On v13, stay on [1.5.3](https://github.com/0utrider/outrider-hero-points/releases/tag/v1.5.3). |
| **To change the settings** | [Outrider's Outpost](https://github.com/0utrider/outpost), free |
| **For 3D dice** | [Dice So Nice](https://foundryvtt.com/packages/dice-so-nice) |
| **Optional** | [Dicer](https://github.com/roileaf/dicer) for more Hero Die looks, [libWrapper](https://foundryvtt.com/packages/lib-wrapper) |

## Reroll bonus

<p align="center"><img src="media/reroll-card.webp" width="420" alt="The chat card of a Hero Point reroll, with a +1d4 bonus badge and the tags Doubles, Bad Luck and Keep Better"></p>

Every Hero Point reroll adds a bonus to the new total: a flat +1 to +3, or a die, `1d4` unless you pick another. It counts
toward the degree of success, and a badge on the chat card shows what it was.

The bonus can also grow with the character. The default tiers are 1d4 from level 1, 1d6 from level 7 and 1d8 from level 13, and you can edit them.

## The Hero Die

The bonus die gets its own look, so the table can tell it from the d20. With Dice So Nice it is polished gold, chrome silver
or colors you choose. With Dicer there are seven themes, and you can make your own.

With [Things Got Dicey](https://github.com/0utrider/dicey) and Dicer, it wears a holiday look while one is in season.

Turn the Hero Die looks off and the bonus die wears what each player picked for that die in Dice So Nice's 3D Dice Settings. With
Dicer, pick it under the **Dice role** of the roll, for example **Other checks**. The dice at the top of this page are from Dicey: the
d4 is Warpstone in the Axehead shape, the d20 is Masquerade.

## Reroll rules

| Option | What it does |
|---|---|
| **Keep the better** | The higher of the two totals counts, not always the new one. |
| **Galactic** | A d20 result under 10 counts as 10. This is a [Starfinder 2e variant](https://2e.aonsrd.com/rules/857-galactic-hero-points). |
| **Keeley's** | The d20 is replaced by 1d10 + 10. |
| **Doubles refund** | Roll the same number as before and the Hero Point comes back. Not used with Keeley's. |
| **Bad-luck refund** | If the reroll still fails, or does worse than the first roll, the Hero Point comes back. |

The rules in use are tagged on the reroll's chat card.

## Pass the Torch

<p align="center"><img src="media/pass-the-torch.webp" width="700" alt="The torch button on a character's Token HUD, and the chat message: Sable passes the torch, Corwin gains a Hero Point"></p>

A player gives one of their Hero Points to an ally, from a button on the token or a macro. Chat announces it. A GM has to be connected.

## For the GM

- **Hero Point Refresh:** a macro that hands out Hero Points at the start of a session, to the party or to every PC. Bring everyone up to a
  number, add to what they have, or set it exactly.
- **Hero Point Log:** rerolls, refunds, gifts and refreshes in one window that every player can open. It fills while a GM is connected.
- **Sounds:** short chimes when a point is spent, a reroll lands, points are refreshed or the torch is passed.

The macros are in **Outrider's Mods / Hero Points** in the Macros sidebar.

## Settings

<p align="center"><img src="media/settings.webp" width="760" alt="The Outpost Panel open on the Hero Points Reroll Rules page"></p>

Settings are for the GM, and live in [Outrider's Outpost](https://github.com/0utrider/outpost), one window for every Outrider
module. Open it from **Configure Settings → Outrider's Hero Points → Open Settings Panel**, or with the **Hero Points Settings** macro.

Without Outpost the module keeps working on the settings it has, but they cannot be changed. A later version will require it.

## For developers

The macro API, the hooks for other modules and the code layout are in [CONTRIBUTING.md](CONTRIBUTING.md).

## License

GPL-3.0-or-later. See `LICENSE`.
