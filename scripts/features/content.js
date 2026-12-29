import { MODULE_ID } from "../constants.js";
import { featureSettings } from "../settings.js";
import { macrosNeedSync, packsNeedPlacement, supported, syncModuleMacros, syncModulePacks } from "../lib/outrider-mods.js";

/**
 * World content: the Macros compendium (Hero Point Log, Hero Point Refresh, Hero Points Settings, Pass the Torch) is
 * copied into world macros in the shared "Outrider's Mods" folder, in a subfolder of its own, with
 * Observer for everyone (the shared helper in scripts/lib/outrider-mods.js, copied from om-MASTER).
 * Only the active GM syncs, once per module version and again whenever a pack or macro is found out of place.
 */
export const id = "content";
const settings = featureSettings(id, "Content");

// Fixed 16-character id, unique to this module and type (see the branding doc's folder table).
export const MACRO_FOLDER = { id: "ohpModsMacroFldr", name: "Hero Points" };

export function init() {
  settings.register("syncedVersion", { type: String, default: "" });
}

export async function ready() {
  if (!supported() || !game.users.activeGM?.isSelf) return;
  const version = game.modules.get(MODULE_ID).version;
  const updated = settings.get("syncedVersion") !== version;
  if (!updated && !packsNeedPlacement(MODULE_ID) && !macrosNeedSync(MODULE_ID, { folder: MACRO_FOLDER })) return;
  try {
    await syncModulePacks(MODULE_ID, { folderNames: [] });
    await syncModuleMacros(MODULE_ID, { folder: MACRO_FOLDER });
    await settings.set("syncedVersion", version);
  } catch (err) {
    console.warn(`${MODULE_ID} | World content sync failed`, err);
  }
}
