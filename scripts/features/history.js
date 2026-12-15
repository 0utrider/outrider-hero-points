import { MODULE_ID, HOOK_PREFIX, HERO_POINT_SLUG } from "../constants.js";
import { featureSettings } from "../settings.js";
import { getRerollMessage, getRerollActor } from "../lib/reroll-context.js";
import { openHistory } from "../apps/history-window.js";

/**
 * Hero Point log: who spent, passed or refreshed Hero Points, kept in a world setting that every
 * player can read. Only the active GM's client writes it, so it fills while a GM is connected.
 *
 * Rerolls are found on the chat message: onPreReroll marks the new roll, and the GM's client
 * records the message when it is created. Pass the Torch and refresh call `record()` directly
 * (they already run on the GM's client).
 */
export const id = "history";
const MARKER = "ohpReroll"; // key on roll.options

export const settings = featureSettings(id, "History");

export const MAX_CHOICES = { 50: "50", 100: "100", 200: "200", 500: "500" };

export function init() {
  settings.register("enabled", { type: Boolean, default: true });
  settings.register("max", { type: Number, default: 100 });
  settings.register("log", {
    type: Array,
    default: [],
    onChange: () => foundry.applications.instances.get("ohp-history")?.render(),
  });
  const api = game.modules.get(MODULE_ID).api;
  api.openHistory = openHistory;
}

export function ready() {
  Hooks.on(`${HOOK_PREFIX}.preReroll`, onPreReroll);
  Hooks.on("createChatMessage", onCreateMessage);
}

/** The log, newest first. */
export const entries = () => (Array.isArray(settings.get("log")) ? settings.get("log") : []);

let queue = Promise.resolve();

/** Adds an entry. Call it on a GM's client; anywhere else it does nothing. */
export function record(entry) {
  if (!game.user.isGM || !settings.get("enabled")) return queue;
  queue = queue
    .catch(() => {})
    .then(() => {
      const max = Number(settings.get("max")) || 100;
      return settings.set("log", [{ id: foundry.utils.randomID(), t: Date.now(), ...entry }, ...entries()].slice(0, max));
    });
  return queue;
}

export const clear = () => (game.user.isGM ? settings.set("log", []) : Promise.resolve());

// @system-coupling: same hook and arguments as the Reroll Bonus feature (PF2e 8.5.1 / SF2e 1.5.1).
function onPreReroll(_oldRoll, newRoll, resource) {
  if (resource?.slug !== HERO_POINT_SLUG) return;
  const old = getRerollMessage()?.rolls?.at(-1)?.total;
  newRoll.options[MARKER] = { actor: getRerollActor()?.name ?? null, old: Number.isFinite(old) ? old : null };
}

function onCreateMessage(message) {
  if (!game.users.activeGM?.isSelf) return;
  const roll = message.rolls?.find((r) => r.options?.[MARKER]);
  if (!roll) return;
  const { actor, old } = roll.options[MARKER];
  const bonus = roll.options[`${MODULE_ID}.rerollBonus`];
  record({
    type: "reroll",
    userId: message.author?.id ?? null,
    actor: actor ?? message.speaker?.alias ?? "",
    old,
    total: roll.total,
    bonus: bonus?.bonus && bonus.bonus !== "0" ? bonus.bonus : null,
  });
}
