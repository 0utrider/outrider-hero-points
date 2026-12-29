import { MODULE_ID } from "../constants.js";
import { featureSettings } from "../settings.js";
import { PRESETS, PRESET_ORDER, tintFromAppearance } from "../lib/dicer-looks.js";

/**
 * Dicer themes for the Hero Die. When Dicer is active, the Hero Die wears one of this module's Dicer
 * themes instead of a Dice So Nice colorset: the defaults match the Dice So Nice gold and silver, plus a few
 * new skins. The themes are registered with Dicer (so they show in its theme browser, on a "Hero Points" tab)
 * and are read-only there: to make a look of your own, duplicate one in Dicer and edit the copy there.
 * The copy is a normal Dicer theme tagged `forModule` (kept through export and import), so it shows on our
 * tab and in the Theme choice. The chosen custom theme is copied into the `snapshot` world setting by a GM's
 * client, so every player draws it, whoever owns the theme.
 * With no Dicer, or with this feature off, the Dice So Nice colorsets in hero-die.js are used.
 */
export const id = "dicerThemes";
export const TAB_ID = `${MODULE_ID}.themes`;
export const themeId = (slug) => `${MODULE_ID}.hero-${slug}`;

export const settings = featureSettings(id, "DicerThemes");

const isPreset = (slug) => Object.hasOwn(PRESETS, slug);

/** id -> { name, appearance } of the custom themes the last Theme list showed (the window tries unsaved picks). */
const known = new Map();

/** This GM's (and the world's) themes made for this module. Needs a Dicer that has `listThemesFor`; else none. */
function customThemes() {
  try {
    return dicerApi()?.listThemesFor?.(MODULE_ID) ?? [];
  } catch {
    return [];
  }
}

/** Presets, then the custom themes. A pick that this client cannot list (another GM's) still shows, by its snapshot. */
export const CHOICES = () => {
  const out = Object.fromEntries(PRESET_ORDER.map((slug) => [slug, PRESETS[slug].name]));
  known.clear();
  for (const t of customThemes()) {
    known.set(t.id, { name: t.name, appearance: t.appearance });
    out[t.id] = t.name;
  }
  const current = settings.get("theme");
  if (!(current in out)) out[current] = settings.get("snapshot")?.id === current ? settings.get("snapshot").name : current;
  return out;
};

let api = null;

/** The Dicer API once Dicer is up, else null. */
export const dicerApi = () => (game.modules.get("dicer")?.active ? game.modules.get("dicer").api ?? null : null);
/** Whether Dicer is enabled. It attaches its API a little after `ready`, so call it through `dicerApi()`. */
export const dicerActive = () => !!game.modules.get("dicer")?.active;
/** Dicer 1 took the place of Dice So Nice. Dicer 2 is an add-on for it, so both are on and either can draw the die. */
export const dicerReplacesDsn = () => dicerActive() && foundry.utils.isNewerVersion("2.0.0", game.modules.get("dicer").version ?? "0");
/** Dicey (or its dev build, which Dicey's own macros also accept). */
export const diceyActive = () => ["dicey", "dicey-dev"].some((id) => game.modules.get(id)?.active);

export function init() {
  // On by default when Dicer is there; the settings window greys the switch out when it is not.
  settings.register("enabled", { type: Boolean, default: !!game.modules.get("dicer")?.active });
  // On by default when Dicer and Dicey are both there; the settings window greys the switch out when either is not.
  settings.register("dicey", { type: Boolean, default: !!game.modules.get("dicer")?.active && ["dicey", "dicey-dev"].some((id) => game.modules.get(id)?.active) });
  // A preset slug, or the id of one of the GM's Dicer themes made for this module.
  settings.register("theme", { type: String, default: "gold", onChange: () => refreshSnapshot() });
  // The chosen custom theme as { id, name, appearance }, so players draw it without owning it. Empty for a preset.
  settings.register("snapshot", { type: Object, default: {} });
  Hooks.once("dicer.ready", register);
}

export function ready() {
  if (!api && dicerApi()) register(dicerApi());
  refreshSnapshot();
}

/**
 * GM only: keeps `snapshot` equal to the chosen custom theme as the GM's Dicer has it. A preset clears it.
 * When this GM cannot read the theme (another GM's, or deleted) the last snapshot stays, so players keep it.
 */
export async function refreshSnapshot() {
  if (!game.user?.isGM) return;
  const slug = settings.get("theme");
  const snap = settings.get("snapshot");
  if (isPreset(slug)) return snap?.id ? settings.set("snapshot", {}) : undefined;
  const found = await dicerApi()?.getTheme?.(slug)?.catch?.(() => null);
  if (!found?.appearance) return;
  const next = { id: slug, name: found.name, appearance: found.appearance };
  if (!same(next, snap)) await settings.set("snapshot", next);
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** A theme made for this module was saved, imported or deleted (Dicer's `dicer.moduleThemes`). */
function onModuleThemes(moduleId, change) {
  if (moduleId !== MODULE_ID || !game.user?.isGM) return;
  if (change?.themes?.some((t) => t.id === settings.get("theme"))) refreshSnapshot();
  if (change?.reason === "imported") ui.notifications.info(game.i18n.format("OHP.Features.DicerThemes.Imported", { count: change.themes.length }));
}

function entry(slug) {
  const { name, appearance } = PRESETS[slug];
  return { id: themeId(slug), name, appearance, badge: game.i18n.localize("OHP.Features.DicerThemes.Tag"), soundMaterial: appearance.body.type === "metal" ? "metal" : "glass", perType: {} };
}

function register(dicer) {
  if (api || !dicer?.registerTheme) return;
  api = dicer;
  for (const slug of PRESET_ORDER) {
    if (!api.registerTheme(entry(slug), { moduleId: MODULE_ID, showInAll: true })) console.warn(`${MODULE_ID} | Dicer rejected theme "${slug}"`);
  }
  api.registerBrowserTab?.(MODULE_ID, {
    id: TAB_ID,
    label: game.i18n.localize("OHP.Features.DicerThemes.Tab"),
    icon: "fa-solid fa-circle-h",
    // our registered themes, and any theme made for this module (a copy keeps `forModule` through export and import)
    filter: (theme) => theme?.forModule === MODULE_ID || isOurs(theme?.id),
  });
  Hooks.on("dicer.moduleThemes", onModuleThemes);
  Hooks.on("renderApplicationV2", decorateBrowser);
}

const BROWSER_ID = "dicer-theme-browser";
const isOurs = (id) => typeof id === "string" && id.startsWith(`${MODULE_ID}.`);

/**
 * Gives our tab and cards the Outrider brand look, the way Dicey does: a purple tab, a purple
 * frame on each of our cards, and a short tag ("Hero Points") in the narrow preview panel. Dicer renders
 * the browser itself; this only touches classes and the tag text after it has drawn.
 */
function decorateBrowser(app, element) {
  if (app.id !== BROWSER_ID || !(element instanceof HTMLElement)) return;
  const tag = game.i18n.localize("OHP.Features.DicerThemes.Tag");
  const tab = element.querySelector(`.dicer-segmented [data-filter="${TAB_ID}"]`);
  tab?.classList.add("ohp-tab"); // the icon comes from the registration (registerBrowserTab)
  const custom = new Set(customThemes().map((t) => t.id));
  for (const card of element.querySelectorAll("[data-theme]")) {
    if (!isOurs(card.dataset.theme) && !custom.has(card.dataset.theme)) continue;
    card.classList.add("ohp-card");
    const badge = card.querySelector(".dicer-badge");
    if (badge) badge.textContent = tag;
  }
}

/**
 * The appearance the Hero Die wears under Dicer, or null when Dicer is off or this feature is off.
 * `override` ({ theme }) lets the settings window try a value that is not saved.
 */
export const heroLook = (override) => heroLooks(override)?.look ?? null;

/**
 * The Hero Die look and its chat tint, or null. Under Dicey's holiday option (and no unsaved `override`),
 * another module may supply the look first through the hook `outrider-hero-points.heroLook`, called with
 * `context = { look: null, tint: null, user }` on the client that builds the die: a handler sets `context.look`
 * to a full Dicer appearance (and `context.tint` to a CSS color for the chat badge) to replace the theme.
 */
export function heroLooks(override) {
  if (!dicerActive() || (!override && !settings.get("enabled"))) return null;
  if (!override && settings.get("dicey") && diceyActive()) {
    const context = { look: null, tint: null, user: game.user };
    Hooks.call(`${MODULE_ID}.heroLook`, context);
    if (context.look && typeof context.look === "object" && context.look.body) {
      return { look: foundry.utils.deepClone(context.look), tint: typeof context.tint === "string" ? context.tint : tintFromAppearance(context.look) };
    }
  }
  const look = themeLook(override);
  const slug = override?.theme ?? settings.get("theme");
  return { look, tint: isPreset(slug) ? PRESETS[slug].tint : tintFromAppearance(look) };
}

function themeLook(override) {
  const slug = override?.theme ?? settings.get("theme");
  if (isPreset(slug)) return foundry.utils.deepClone(PRESETS[slug].appearance);
  // A custom theme: the world snapshot (the same on every client), or, for a pick not saved yet, what the list showed.
  const snap = settings.get("snapshot");
  const mine = known.get(slug)?.appearance;
  const appearance = override ? mine ?? (snap?.id === slug ? snap.appearance : null) : snap?.id === slug ? snap.appearance : null;
  return foundry.utils.deepClone(appearance ?? PRESETS.gold.appearance);
}

/**
 * Opens Dicer's theme browser on the Hero Points tab. Dicer has no call for "open on this tab", so the
 * tab button is pressed once the window has drawn.
 */
export async function openDicerThemes() {
  const menu = game.settings.menus.get("dicer.themeBrowser");
  const open = dicerApi()?.openThemes; // Dicer 2
  if (!dicerActive() || !(open || menu)) return ui.notifications.warn(game.i18n.localize("OHP.Features.DicerThemes.NoDicer"));
  if (open) open();
  else await new menu.type().render(true);
  for (let i = 0; i < 20; i++) {
    const tab = document.querySelector(`[data-action="filter"][data-filter="${TAB_ID}"]`);
    if (tab) return tab.click();
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
}
