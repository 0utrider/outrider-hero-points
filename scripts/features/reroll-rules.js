import { BONUS_TERM_MARKER, CSS, HOOK_PREFIX, HERO_POINT_SLUG, MODULE_ID } from "../constants.js";
import { featureSettings } from "../settings.js";
import { getRerollActor, getRerollMessage } from "../lib/reroll-context.js";
import { executeAsGM, registerGMHandler } from "../lib/socket.js";
import { record } from "./history.js";

/**
 * Reroll rules: optional table variants for a Hero Point reroll (all off by default).
 *
 *  - Rule: Standard, Galactic (a d20 result under 10 counts as 10) or Keeley's
 *    (the d20 is replaced by 1d10 + 10).
 *  - Doubles Bonus: rolling the same natural number as the original refunds the Hero Point.
 *  - Bad-Luck Refund: a reroll that is still a failure, or a worse degree than before, refunds the Hero Point.
 *
 * The rule edits the evaluated d20 in `pf2e.reroll`, which the system fires before it works out the
 * degree of success and spends the Hero Point, so the degree, the chat card and Keep the Better all see
 * the changed number. The refunds wait for the new chat message (it holds the final degree) and run on the
 * client that made the reroll.
 *
 * Each reroll card also gets a row of tags naming the rules that were on (Galactic, Keeley's, Doubles, Bad Luck,
 * Keep the Better); the one that refunded the Hero Point is drawn solid.
 */
export const id = "rerollRules";
export const settings = featureSettings(id, "RerollRules");

export const RULES = { standard: "Standard", galactic: "Galactic", keeley: "Keeley" };

/** The refund waiting for this client's reroll message, if any. */
let pending = null;

export function init() {
  settings.register("rule", { type: String, default: "standard", choices: Object.fromEntries(Object.keys(RULES).map((k) => [k, k])) });
  settings.register("doubles", { type: Boolean, default: false });
  settings.register("badLuckRefund", { type: Boolean, default: false });
  // The refund is decided on the rerolling player's client; the log is written by the active GM's.
  registerGMHandler("logRefund", ({ actor, reason } = {}, userId) => {
    if (!["doubles", "badLuck"].includes(reason)) return;
    return record({ type: "refund", userId, actor: String(actor ?? "").slice(0, 100), reason });
  });
}

export function ready() {
  Hooks.on(`${HOOK_PREFIX}.reroll`, onReroll);
  Hooks.on("createChatMessage", onCreateMessage);
  Hooks.on("renderChatMessageHTML", onRenderChatMessage);
}

/** Roll option that lists the rules in force for a Hero Point reroll; the message flag names the refund. */
const TAGS_OPTION = "ohpRules";
const REFUND_FLAG = "refund";
const TAG_ORDER = ["galactic", "keeley", "doubles", "badLuck", "keepBetter"];

/** The rule in force: Standard when the saved value is not one we know. */
export const currentRule = () => (settings.get("rule") in RULES ? settings.get("rule") : "standard");

const isCheckD20 = (term) => term instanceof foundry.dice.terms.Die && term.faces === 20 && !term.options?.[BONUS_TERM_MARKER];
const d20Of = (roll) => roll?.dice?.find(isCheckD20) ?? null;
const natural = (die) => die?.results?.find((r) => r.active)?.result ?? null;
// @system-coupling: PF2e keeps the check context in flags.pf2e, SF2e in flags.sf2e (verified SF2e 1.7.2).
const checkContext = (message) => (message?.flags?.pf2e ?? message?.flags?.sf2e)?.context ?? null;
// `Roll#evaluateSync` cannot roll random dice (it counts them as 0), so ask the die term for a face.
const d10 = () => new foundry.dice.terms.Die({ number: 1, faces: 10 }).randomFace();

/** Degrees of success, worst first. */
const RANK = { criticalFailure: 0, failure: 1, success: 2, criticalSuccess: 3 };

// @system-coupling: `pf2e.reroll` is called as (oldRoll, newRoll, resource, keep) after the new roll is
// evaluated and before the degree is computed and the Hero Point is spent (verified PF2e 8.7.2).
function onReroll(oldRoll, newRoll, resource) {
  if (resource?.slug !== HERO_POINT_SLUG) return;
  const rule = currentRule();
  const doubles = settings.get("doubles") && rule !== "keeley";
  const badLuck = settings.get("badLuckRefund");
  const keepBetter = !!game.settings.get(MODULE_ID, "keepBetter.enabled");

  // Tag both rolls: the system posts whichever one it keeps.
  const tags = TAG_ORDER.filter((tag) => ({ galactic: rule === "galactic", keeley: rule === "keeley", doubles, badLuck, keepBetter })[tag]);
  if (tags.length) for (const roll of [oldRoll, newRoll]) if (roll?.options) roll.options[TAGS_OPTION] = tags;
  if (rule === "standard" && !doubles && !badLuck) return;

  const die = d20Of(newRoll);
  if (!die) return;
  const actor = getRerollActor();
  const refund = { actor, reasons: [], oldOutcome: checkContext(getRerollMessage())?.outcome ?? null, badLuck, timer: null };

  // The natural numbers are compared before a rule changes them.
  if (doubles && natural(die) !== null && natural(die) === natural(d20Of(oldRoll))) refund.reasons.push("doubles");

  if (rule !== "standard") {
    const before = die.total;
    for (const result of die.results.filter((r) => r.active)) {
      if (rule === "galactic" && result.result < 10) result.result = 10;
      else if (rule === "keeley") result.result = 10 + d10();
    }
    newRoll._total = (Number(newRoll._total) || 0) + (die.total - before);
  }

  if (actor && (refund.reasons.length || badLuck)) {
    clearTimeout(pending?.timer);
    pending = refund;
    refund.timer = setTimeout(() => pending === refund && (pending = null), 15000); // the reroll never posted
  }
}

// @system-coupling: the reroll is posted as a new chat message whose check context (flags.pf2e, or flags.sf2e on
// SF2e) carries `isReroll` and the final `outcome` (verified PF2e 8.7.2, SF2e 1.7.2).
async function onCreateMessage(message) {
  const refund = pending;
  const context = checkContext(message);
  if (!refund || !context?.isReroll || message.author?.id !== game.user.id) return;
  pending = null;
  clearTimeout(refund.timer);

  const now = context.outcome;
  if (refund.badLuck && now in RANK && (RANK[now] <= RANK.failure || (refund.oldOutcome in RANK && RANK[now] < RANK[refund.oldOutcome]))) refund.reasons.push("badLuck");
  if (!refund.reasons.length) return;

  const actor = refund.actor;
  const resource = actor.getResource?.(HERO_POINT_SLUG);
  if (!resource) return;
  const value = Math.min(resource.max ?? resource.value + 1, resource.value + 1);
  if (value <= resource.value) return;
  await actor.updateResource(HERO_POINT_SLUG, value);
  ui.notifications.info(game.i18n.format(`OHP.Features.RerollRules.Refunded.${refund.reasons[0]}`, { name: actor.name }));
  // The rerolling user wrote the message, so it may mark it; the card then draws the refund tag solid.
  await message.update({ [`flags.${MODULE_ID}.${REFUND_FLAG}`]: refund.reasons[0] }).catch(() => {});
  await executeAsGM("logRefund", { actor: actor.name, reason: refund.reasons[0] });
}

/** Draw the rule tags under the reroll. */
function onRenderChatMessage(message, html) {
  const tags = message.rolls?.map((r) => r.options?.[TAGS_OPTION]).find(Array.isArray)?.filter((tag) => TAG_ORDER.includes(tag));
  if (!tags?.length) return;
  // @system-coupling: ".reroll-second" is the new-roll block in the system's reroll card markup.
  const anchor = html.querySelector(".reroll-second") ?? html.querySelector(".message-content");
  if (!anchor || anchor.querySelector(`.${CSS}-rule-tags`)) return;

  const refunded = message.flags?.[MODULE_ID]?.[REFUND_FLAG];
  const row = document.createElement("div");
  row.className = `${CSS}-rule-tags`;
  for (const tag of tags) {
    const el = document.createElement("span");
    el.className = `${CSS}-rule-tag`;
    el.textContent = game.i18n.localize(`OHP.Features.RerollRules.Tag.${tag}`);
    el.dataset.tooltip = game.i18n.localize(`OHP.Features.RerollRules.TagHint.${tag}`);
    if (tag === refunded) {
      el.classList.add("is-refund");
      el.dataset.tooltip = game.i18n.localize("OHP.Features.RerollRules.TagRefunded");
      el.insertAdjacentHTML("afterbegin", '<i class="fa-solid fa-rotate-left"></i> ');
    }
    row.append(el);
  }
  const badge = anchor.querySelector(".ohp-badge");
  if (badge) badge.after(row);
  else anchor.prepend(row);
}
