import { MODULE_ID, I18N, HERO_POINT_SLUG } from "../constants.js";
import { record } from "./history.js";

/**
 * Hero Point refresh (GM): sets or adds Hero Points for a session. Announced in chat and written to the log.
 *
 * Who: the members of the active Party actor ("The Party", renamable but permanent), or every PC.
 * Either way only characters whose Alliance is Party are touched (not Opposition, not Neutral).
 * How (`mode`): "min" brings anyone below N up to N and leaves the rest alone, "add" gives N more (up to
 * the maximum), for tables that carry Hero Points over, and "reset" sets everyone to exactly N (which can
 * lower someone).
 *
 *   game.modules.get("outrider-hero-points").api.refresh()                                // asks first
 *   game.modules.get("outrider-hero-points").api.refresh({ to: 1, scope: "party", mode: "min" })
 */
export const id = "refresh";
const t = (key, data) => (data ? game.i18n.format(`${I18N}.Refresh.${key}`, data) : game.i18n.localize(`${I18N}.Refresh.${key}`));
const esc = (s) => foundry.utils.escapeHTML?.(String(s)) ?? String(s);

export function init() {
  game.modules.get(MODULE_ID).api.refresh = refresh;
}

// @system-coupling: actor.getResource / updateResource are PF2e actor APIs (same as Pass the Torch).
const heroPoints = (actor) => actor?.getResource?.(HERO_POINT_SLUG) ?? null;

// @system-coupling: game.actors.party is the active Party actor, .members its characters (PF2e 8.x, SF2e 1.x);
// actor.alliance is "party", "opposition" or null (neutral).
const activeParty = () => game.actors.party ?? null;

/** Characters to change: the Party's members or all PCs, only those allied with the party. */
export function targets(scope) {
  const pool = scope === "all" ? game.actors.filter((a) => a.type === "character") : [...(activeParty()?.members ?? [])];
  return pool.filter((a) => a.type === "character" && heroPoints(a) && a.alliance === "party");
}

export const MODES = ["min", "add", "reset"];

// The dialog starts from this GM's last choices, kept on their user (so they follow the GM to any browser).
// Written with update() rather than setFlag, which throws when the flag scope's module is not the active one.
const LAST_FLAG = "refreshLast";
const lastChoices = () => game.user.flags?.[MODULE_ID]?.[LAST_FLAG] ?? {};
const saveChoices = (choices) => game.user.update({ [`flags.${MODULE_ID}.${LAST_FLAG}`]: choices }).catch(() => {});
const sel = (value, wanted) => (value === wanted ? " selected" : "");

export async function refresh({ to, scope, mode, add } = {}) {
  if (!game.user.isGM) return ui.notifications.warn(t("GMOnly"));
  const party = activeParty();
  if (to === undefined) {
    const last = lastChoices();
    const lastTo = Math.min(3, Math.max(1, Math.floor(Number(last.to) || 1)));
    const lastScope = last.scope === "all" || !party ? "all" : "party";
    const lastMode = MODES.includes(last.mode) ? last.mode : "min";
    const answer = await foundry.applications.api.DialogV2.wait({
      window: { title: t("Title"), icon: "fa-solid fa-sun" },
      position: { width: 420 }, // DialogV2 has no default width: without one the hint stretches it across the screen
      content: `
        <p>${t("Text")}</p>
        <div class="form-group"><label>${t("To")}</label><input type="number" name="to" min="1" max="3" step="1" value="${lastTo}"></div>
        <div class="form-group"><label>${t("Scope")}</label>
          <select name="scope">
            ${party ? `<option value="party"${sel(lastScope, "party")}>${esc(t("PartyOption", { name: party.name }))}</option>` : ""}
            <option value="all"${sel(lastScope, "all")}>${t("AllOption")}</option>
          </select></div>
        <div class="form-group"><label>${t("ModeLabel")}</label>
          <select name="mode">${MODES.map((m) => `<option value="${m}"${sel(lastMode, m)}>${t(`Mode.${m}`)}</option>`).join("")}</select>
          <p class="hint">${t("ModeHint")}</p></div>`,
      buttons: [
        {
          action: "go",
          label: t("Go"),
          icon: "fa-solid fa-sun",
          default: true,
          callback: (_e, button) => ({ to: Number(button.form.elements.to.value), scope: button.form.elements.scope.value, mode: button.form.elements.mode.value }),
        },
        { action: "cancel", label: t("Cancel"), icon: "fa-solid fa-xmark" },
      ],
      rejectClose: false,
    });
    if (!answer || answer === "cancel") return;
    ({ to, scope, mode } = answer);
    await saveChoices({ to, scope, mode });
  }
  to = Math.max(1, Math.floor(Number(to) || 1));
  scope = scope === "all" || !party ? "all" : "party";
  mode = MODES.includes(mode) ? mode : add === true ? "add" : "min"; // `add` is the older spelling

  let count = 0;
  for (const actor of targets(scope)) {
    const hp = heroPoints(actor);
    const goal = Math.min(mode === "add" ? hp.value + to : mode === "min" ? Math.max(hp.value, to) : to, hp.max);
    if (goal === hp.value) continue;
    await actor.updateResource(HERO_POINT_SLUG, goal);
    count += 1;
  }
  if (!count) return ui.notifications.info(t(mode === "add" ? "NothingAdd" : "Nothing"));

  const key = `${{ add: "Add", reset: "Reset", min: "Min" }[mode]}${count === 1 ? "One" : "Many"}`;
  await ChatMessage.create({
    speaker: { alias: t("Title") },
    content: `<div class="ohp-torch ohp-refresh"><i class="fa-solid fa-sun"></i><span>${t(`Announce${key}`, { count: `<strong>${esc(count)}</strong>`, to: `<strong>${esc(to)}</strong>` })}</span></div>`,
    flags: { [MODULE_ID]: { refresh: { count, to, mode } } },
  });
  await record({ type: "refresh", userId: game.user.id, count, to, mode });
  Hooks.callAll(`${MODULE_ID}.refreshed`, { count, to, mode, scope });
}
