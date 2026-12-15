import { MODULE_ID } from "../constants.js";
import { featureSettings } from "../settings.js";
import { PRESETS, PRESET_ORDER } from "../lib/dicer-looks.js";

/**
 * Dicer themes for the Hero Die. When Dicer is active, the Hero Die wears one of this module's Dicer
 * themes instead of a Dice So Nice colorset: the defaults match the Dice So Nice gold and silver, plus a few
 * new skins. The themes are registered with Dicer (so they show in its theme browser, on a "Hero Points" tab)
 * and are read-only there: to make a look of your own, duplicate one in Dicer and edit the copy there.
 * With no Dicer this feature does nothing and the Dice So Nice colorsets in hero-die.js are used.
 */
export const id = "dicerThemes";
export const TAB_ID = `${MODULE_ID}.themes`;
export const themeId = (slug) => `${MODULE_ID}.hero-${slug}`;

export const settings = featureSettings(id, "DicerThemes");

export const CHOICES = () => Object.fromEntries(PRESET_ORDER.map((slug) => [slug, PRESETS[slug].name]));

let api = null;

/** The Dicer API once Dicer is up, else null. */
export const dicerApi = () => (game.modules.get("dicer")?.active ? game.modules.get("dicer").api ?? null : null);
export const dicerActive = () => !!dicerApi();

export function init() {
  // On by default when Dicer is there; the settings window greys the switch out when it is not.
  settings.register("enabled", { type: Boolean, default: !!game.modules.get("dicer")?.active });
  settings.register("theme", { type: String, default: "gold", choices: Object.fromEntries(PRESET_ORDER.map((k) => [k, k])) });
  Hooks.once("dicer.ready", register);
}

export function ready() {
  if (!api && dicerApi()) register(dicerApi());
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
    filter: (theme) => theme?.id?.startsWith(`${MODULE_ID}.`),
  });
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
  for (const card of element.querySelectorAll("[data-theme]")) {
    if (!isOurs(card.dataset.theme)) continue;
    card.classList.add("ohp-card");
    const badge = card.querySelector(".dicer-badge");
    if (badge) badge.textContent = tag;
  }
}

/**
 * The appearance the Hero Die wears under Dicer, or null when Dicer is off or this feature is off.
 * `override` ({ theme }) lets the settings window try a value that is not saved.
 */
export function heroLook(override) {
  if (!dicerActive() || !settings.get("enabled")) return null;
  const slug = override?.theme ?? settings.get("theme");
  return foundry.utils.deepClone(PRESETS[slug in PRESETS ? slug : "gold"].appearance);
}

/** Chat badge tint for the current Dicer theme. */
export const heroTint = () => PRESETS[settings.get("theme") in PRESETS ? settings.get("theme") : "gold"].tint;

/**
 * Opens Dicer's theme browser on the Hero Points tab. Dicer has no call for "open on this tab", so the
 * tab button is pressed once the window has drawn.
 */
export async function openDicerThemes() {
  const menu = game.settings.menus.get("dicer.themeBrowser");
  if (!dicerActive() || !menu) return ui.notifications.warn(game.i18n.localize("OHP.Features.DicerThemes.NoDicer"));
  await new menu.type().render();
  for (let i = 0; i < 20; i++) {
    const tab = document.querySelector(`[data-action="filter"][data-filter="${TAB_ID}"]`);
    if (tab) return tab.click();
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
}
