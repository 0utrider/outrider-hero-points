import { MODULE_ID, SUPPORTED_SYSTEMS } from "./constants.js";
import { FEATURES } from "./features/index.js";
import { installRerollContext } from "./lib/reroll-context.js";
import { initSocket } from "./lib/socket.js";
import { connectOutpost } from "./lib/outpost-bridge.js";
import { declaration } from "./settings-declaration.js";

// At the top level: it adds its own `init` listener. "settings" is the key of the settings window this module had before.
const openSettings = connectOutpost({ declaration, packageId: MODULE_ID, name: "Hero Points", icon: "ohp-menu-icon", gmOnly: true, menuKey: "settings" });

const log = (...args) => console.log(`${MODULE_ID} |`, ...args);

function runPhase(phase) {
  for (const feature of FEATURES) {
    try {
      feature[phase]?.();
    } catch (err) {
      console.error(`${MODULE_ID} | feature "${feature.id}" failed during ${phase}`, err);
    }
  }
}

Hooks.once("init", () => {
  if (!SUPPORTED_SYSTEMS.includes(game.system.id)) {
    console.warn(`${MODULE_ID} | unsupported system "${game.system.id}", features disabled`);
    FEATURES.length = 0;
    return;
  }
  // Public API for macros: game.modules.get("outrider-hero-points").api
  game.modules.get(MODULE_ID).api = { openSettings };
  runPhase("init");
  log(`initialized ${FEATURES.length} feature(s): ${FEATURES.map((f) => f.id).join(", ")}`);
});

Hooks.once("ready", () => {
  if (!FEATURES.length) return;
  installRerollContext();
  initSocket();
  runPhase("ready");
});
