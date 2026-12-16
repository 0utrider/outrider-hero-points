import { MODULE_ID, HOOK_PREFIX, HERO_POINT_SLUG } from "../constants.js";
import { featureSettings } from "../settings.js";

/**
 * Sounds: a short chime set for Hero Point moments, played on every client.
 *   spend    the player spends a Hero Point (only the player who spent it hears it, at once)
 *   fanfare  the reroll lands (everyone, after the 3D dice stop)
 *   awe      the GM refreshes Hero Points
 *   torch    a Hero Point is passed
 * Files are in assets/sounds, made by tools/make-sounds.py. They go through Foundry's interface volume
 * (core audio), so this works the same with Dicer, Dice So Nice or neither.
 *
 * Another module can change or silence any of them through the hook `outrider-hero-points.sound`, called on
 * each client just before a sound plays, with `context = { name, src, volume, play, message, roll }`. A
 * handler may replace `src` or `volume`, or set `play` to false. It must be synchronous. `message` is the
 * chat message (null for spend), `roll` is the new roll (spend only). The settings preview does not call it.
 */
export const id = "sounds";

const settings = featureSettings(id, "Sounds");
const MARKER = "ohpHeroReroll"; // key on roll.options
const WAIT_MS = 6000; // longest we hold the fanfare for the dice

export const VOLUME_CHOICES = { 1: "100%", 0.75: "75%", 0.5: "50%", 0.25: "25%" };
export const SOUNDS = ["spend", "fanfare", "awe", "torch"];

export function init() {
  settings.register("enabled", { type: Boolean, default: true });
  settings.register("volume", { type: Number, default: 0.5, choices: Object.fromEntries(Object.keys(VOLUME_CHOICES).map((k) => [k, k])) });
}

export function ready() {
  Hooks.on(`${HOOK_PREFIX}.preReroll`, onPreReroll);
  Hooks.on("createChatMessage", onCreateMessage);
}

/**
 * Plays one of the sounds on this client. `force` is the settings window's preview: it ignores the switch
 * and skips the hook.
 * Returns a promise of the playing Sound (so the preview can stop it), or undefined when nothing plays.
 */
export function play(name, { force = false, volume, message = null, roll = null } = {}) {
  if (!SOUNDS.includes(name) || (!force && !settings.get("enabled"))) return;
  const level = Number(volume ?? settings.get("volume"));
  const context = {
    name,
    src: `modules/${MODULE_ID}/assets/sounds/hero-${name}.ogg`,
    volume: Number.isFinite(level) ? level : 0.5,
    play: true,
    message,
    roll,
  };
  if (!force) Hooks.call(`${MODULE_ID}.sound`, context);
  if (!context.play) return;
  return foundry.audio.AudioHelper.play({ src: context.src, volume: context.volume, loop: false }, false);
}

// @system-coupling: same hook and arguments as the Reroll Bonus feature (PF2e 8.5.1 / SF2e 1.5.1).
function onPreReroll(_oldRoll, newRoll, resource) {
  if (resource?.slug !== HERO_POINT_SLUG) return;
  newRoll.options[MARKER] = true; // rides on the message, so every client knows it was a Hero Point reroll
  play("spend", { roll: newRoll });
}

async function onCreateMessage(message) {
  const flags = message.flags?.[MODULE_ID];
  if (flags?.refresh) return play("awe", { message });
  if (flags?.passTheTorch) return play("torch", { message });
  if (!message.rolls?.some((r) => r.options?.[MARKER])) return;
  // Dice So Nice (and Dicer) keep the result back until the dice stop; the fanfare waits with it.
  const wait = game.dice3d?.waitFor3DAnimationByMessageID?.(message.id);
  if (wait) await Promise.race([Promise.resolve(wait).catch(() => {}), new Promise((resolve) => setTimeout(resolve, WAIT_MS))]);
  play("fanfare", { message });
}
