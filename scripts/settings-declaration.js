/**
 * The module's settings pages, as data for the Outpost Panel, which draws them (scripts/lib/outpost-bridge.js).
 * Every setting is a world setting registered by its feature; here it gets a place, a control and its texts.
 * Texts are OHP.Window.Field.<setting key>.{Name,Hint}.
 */
import { CSS, MODULE_ID, SUPPORTED_SYSTEMS } from "./constants.js";
import { BONUS_CHOICES, TIER_BONUS_CHOICES } from "./lib/bonus.js";
import { MACRO_FOLDER } from "./features/content.js";
import { CHOICES as DICER_CHOICES, dicerActive, dicerReplacesDsn, diceyActive, heroLook, openDicerThemes } from "./features/dicer-themes.js";
import { dsnActive, testRoll } from "./features/hero-die.js";
import { MAX_CHOICES } from "./features/history.js";
import { RULES } from "./features/reroll-rules.js";
import { VOLUME_CHOICES, play as playSound } from "./features/sounds.js";

const W = "OHP.Window";
const T = (key, data) => (data ? game.i18n.format(`${W}.${key}`, data) : game.i18n.localize(`${W}.${key}`));
const esc = (s) => foundry.utils.escapeHTML(String(s));

/** Where to get a module that is not installed. */
const LINKS = {
  dicer: "https://github.com/roileaf/dicer",
  dsn: "https://foundryvtt.com/packages/dice-so-nice",
  dicey: "https://github.com/0utrider/dicey",
};
/** Archives of Nethys pages for the reroll rules, by game system where they differ. */
const RULE_LINKS = {
  standard: { pf2e: "https://2e.aonprd.com/Rules.aspx?ID=2333", sf2e: "https://2e.aonsrd.com/rules/729-hero-points" },
  galactic: { any: "https://2e.aonsrd.com/rules/857-galactic-hero-points" },
};

const field = (key, type, extra) => ({ key, type, label: `${W}.Field.${key}.Name`, hint: `${W}.Field.${key}.Hint`, ...extra });
/** `{ value: label }` as the panel wants it. Object keys are text, so number settings say so. */
const list = (choices, { number = false } = {}) => Object.entries(choices).map(([v, l]) => [number ? Number(v) : v, l]);

// --- the Hero Die ---------------------------------------------------------------------------------------

/** Dice So Nice cannot be used in a world that runs Dicer 1. */
const noDsn = () => !dsnActive() || dicerReplacesDsn();
/** Which module would draw the Hero Die as the form stands: "dicer", "dsn" or null. */
const drawnBy = (form) => (dicerActive() && form.value("dicerThemes.enabled") ? "dicer" : !noDsn() && form.value("heroDie.enabled") ? "dsn" : null);
/** The first dice bonus the form would roll (the flat ones have no die to show), or null. */
const diceFormula = (form) =>
  (form.value("rerollBonus.scaling") ? cleanTiers(form.value("rerollBonus.tiers")).map((t) => t.bonus) : [form.value("rerollBonus.bonus")]).find((b) => /^\d+d\d+$/.test(b)) ?? null;

/** Plays the bonus die with the look the form has now, saved or not, through whichever module draws it. */
function testDie(form) {
  const formula = diceFormula(form);
  const by = drawnBy(form);
  if (!formula || !by) return;
  if (by === "dicer") return testRoll(formula, { look: heroLook({ theme: form.value("dicerThemes.theme") }) });
  const choice = form.value("heroDie.color");
  const [background, foreground, outline] = ["customColor", "customNumberColor", "customOutlineColor"].map((k) => String(form.value(`heroDie.${k}`)));
  return testRoll(formula, { choice, colors: choice === "custom" ? { background, foreground, outline, edge: background } : undefined });
}

/** What a group says when the module it needs is not there. */
const needsModule = (name, missing, { why = () => "Missing", link = () => LINKS[name] } = {}) => () =>
  missing() ? { usable: false, note: `${W}.Heading.${name}.${why()}`, link: link() } : { usable: true };

const appearance = () => ({
  id: "appearance",
  icon: "fa-solid fa-circle-h",
  groups: [
    { fields: [field("heroDie.test", "button", { buttonLabel: `${W}.TestRoll`, icon: "fa-solid fa-dice-d20", onClick: testDie, disabled: (form) => !diceFormula(form) || !drawnBy(form) })] },
    {
      ...heading("dicer"),
      status: needsModule("dicer", () => !dicerActive()),
      fields: [
        field("dicerThemes.enabled", "switch"),
        field("dicerThemes.theme", "select", { optionsFn: () => list(DICER_CHOICES()), needs: ["dicerThemes.enabled", true] }),
        field("dicerThemes.open", "button", { buttonLabel: `${W}.OpenDicer`, icon: "fa-solid fa-dice-d20", onClick: () => openDicerThemes(), needs: ["dicerThemes.enabled", true] }),
      ],
    },
    {
      ...heading("dicey"),
      status: needsModule("dicey", () => !dicerActive() || !diceyActive(), {
        why: () => (dicerActive() ? "Missing" : "NeedsDicer"),
        link: () => (diceyActive() ? LINKS.dicer : LINKS.dicey),
      }),
      fields: [field("dicerThemes.dicey", "switch", { needs: ["dicerThemes.enabled", true] })],
    },
    {
      ...heading("dsn"),
      status: needsModule("dsn", noDsn, {
        why: () => (dicerReplacesDsn() ? "BlockedByDicer" : "Missing"),
        link: () => (dicerReplacesDsn() ? LINKS.dicer : LINKS.dsn),
      }),
      // Greyed while a Dicer theme is worn, but still editable: this is what the die wears once Use Dicer is off.
      fields: [
        field("heroDie.enabled", "switch", { needs: (form) => drawnBy(form) !== "dicer" }),
        field("heroDie.color", "select", { options: ["gold", "silver", "custom"].map((c) => [c, `OHP.Features.HeroDie.Color.${c[0].toUpperCase()}${c.slice(1)}`]), needs: (form) => drawnBy(form) === "dsn" }),
        ...["customColor", "customNumberColor", "customOutlineColor"].map((k) =>
          field(`heroDie.${k}`, "color", { needs: (form) => drawnBy(form) === "dsn" && form.value("heroDie.color") === "custom" }),
        ),
      ],
    },
  ],
});
const heading = (name) => ({ title: `${W}.Heading.${name}.Name`, hint: `${W}.Heading.${name}.Hint` });

// --- level tiers ----------------------------------------------------------------------------------------

/** Tiers sorted by level, invalid rows dropped (the same cleaning the feature does). */
const cleanTiers = (tiers) =>
  (Array.isArray(tiers) ? tiers : [])
    .map((r) => ({ level: r?.level === "" ? NaN : Number(r?.level), bonus: String(r?.bonus) }))
    .filter((r) => Number.isInteger(r.level) && r.bonus in TIER_BONUS_CHOICES)
    .sort((a, b) => a.level - b.level);
const tiersText = (tiers) => cleanTiers(tiers).map((t) => T("Tiers.Default", { level: t.level, bonus: TIER_BONUS_CHOICES[t.bonus] })).join(", ");

const tierRow = ({ level, bonus }, off) => `
  <div class="${CSS}-set-tier">
    <input type="number" data-part="level" min="0" max="30" step="1" value="${level}" aria-label="${esc(T("Tiers.Level"))}" ${off}>
    <select data-part="bonus" aria-label="${esc(T("Tiers.Bonus"))}" ${off}>${list(TIER_BONUS_CHOICES).map(([v, l]) => `<option value="${esc(v)}" ${v === bonus ? "selected" : ""}>${esc(l)}</option>`).join("")}</select>
    <button type="button" data-tier="remove" data-tooltip="${esc(T("Tiers.Remove"))}" aria-label="${esc(T("Tiers.Remove"))}" ${off}><i class="fa-solid fa-trash" inert></i></button>
  </div>`;

/** The tier editor: a level and a bonus per row. */
function drawTiers(element, { value, set, disabled }) {
  const off = disabled ? "disabled" : "";
  element.innerHTML = `<div class="${CSS}-set-tiers"><div class="${CSS}-set-tier-list">${cleanTiers(value).map((t) => tierRow(t, off)).join("")}</div>
    <button type="button" data-tier="add" ${off}><i class="fa-solid fa-plus" inert></i> ${esc(T("Tiers.Add"))}</button></div>`;
  const rows = element.querySelector(`.${CSS}-set-tier-list`);
  const read = () =>
    cleanTiers([...rows.children].map((el) => ({ level: el.querySelector("[data-part=level]").value, bonus: el.querySelector("[data-part=bonus]").value })));
  const root = element.firstElementChild;
  root.addEventListener("input", () => set(read()));
  root.addEventListener("click", (event) => {
    const button = event.target.closest("[data-tier]");
    if (!button) return;
    if (button.dataset.tier === "remove") button.closest(`.${CSS}-set-tier`).remove();
    else {
      const last = read().at(-1);
      rows.insertAdjacentHTML("beforeend", tierRow({ level: last ? Math.min(last.level + 1, 30) : 1, bonus: last?.bonus ?? "1d4" }, ""));
    }
    set(read());
  });
}

// --- the sound preview ----------------------------------------------------------------------------------

let preview = null; // { timers, sounds, form } while it runs

/** No more sounds start, and the ones playing stop. */
function stopPreview() {
  if (!preview) return;
  const { timers, sounds, form } = preview;
  preview = null;
  timers.forEach(clearTimeout);
  for (const sound of sounds) sound.then((s) => s?.playing && s.stop()).catch(() => {});
  form.refresh();
}

/** Plays the four sounds one after another at the volume in the form; a second click stops them. */
function togglePreview(form) {
  if (preview) return stopPreview();
  const run = { timers: [], sounds: [], form };
  preview = run;
  const volume = form.value("sounds.volume");
  for (const [name, at] of [["fanfare", 0], ["spend", 3000], ["awe", 5000], ["torch", 10000]]) {
    run.timers.push(
      setTimeout(() => {
        const sound = playSound(name, { force: true, volume });
        if (!sound) return;
        run.sounds.push(sound);
        // The last sound ending puts the button back to Play.
        if (name === "torch") sound.then((s) => s?.addEventListener?.("end", () => preview === run && stopPreview(), { once: true }));
      }, at),
    );
  }
  form.refresh();
}

// --- the reroll rules -----------------------------------------------------------------------------------

const ruleName = (name) => game.i18n.localize(`OHP.Features.RerollRules.Rule.${name}`);
const ruleField = () =>
  field("rerollRules.rule", "select", {
    options: Object.entries(RULES).map(([k, name]) => [k, ruleName(name)]),
    hint: Object.entries(RULES).map(([k, name]) => ({
      title: ruleName(name),
      text: T(`Field.rerollRules.rule.Lines.${k}`),
      url: RULE_LINKS[k]?.[game.system.id] ?? RULE_LINKS[k]?.any,
    })),
  });

// --- the footer -----------------------------------------------------------------------------------------

const openLog = () => game.modules.get(MODULE_ID).api.openHistory();

// --- the pages ------------------------------------------------------------------------------------------

const sections = () => [
  {
    id: "bonus",
    icon: "fa-solid fa-dice",
    fields: [
      field("rerollBonus.enabled", "switch"),
      field("rerollBonus.bonus", "select", { options: list(BONUS_CHOICES), needs: ["rerollBonus.scaling", false] }),
      field("rerollBonus.label", "text"),
      field("rerollBonus.scaling", "switch"),
      field("rerollBonus.tiers", "custom", {
        render: drawTiers,
        defaultText: tiersText(game.settings.settings.get(`${MODULE_ID}.rerollBonus.tiers`).default),
        needs: ["rerollBonus.scaling", true],
      }),
    ],
  },
  appearance(),
  {
    id: "log",
    icon: "fa-solid fa-scroll",
    fields: [
      field("history.enabled", "switch"),
      field("history.max", "select", { options: list(MAX_CHOICES, { number: true }), needs: ["history.enabled", true] }),
      field("history.open", "button", { buttonLabel: `${W}.Open`, icon: "fa-solid fa-scroll", onClick: openLog }),
    ],
  },
  {
    id: "sounds",
    icon: "fa-solid fa-volume-high",
    fields: [
      field("sounds.enabled", "switch"),
      field("sounds.volume", "select", { options: list(VOLUME_CHOICES, { number: true }), needs: ["sounds.enabled", true] }),
      field("sounds.preview", "button", {
        buttonLabel: () => `${W}.${preview ? "StopSounds" : "PlaySounds"}`,
        icon: () => `fa-solid ${preview ? "fa-stop" : "fa-play"}`,
        onClick: togglePreview,
        disabled: (form) => !preview && !form.value("sounds.enabled"), // a running preview can always be stopped
      }),
    ],
  },
  {
    id: "keep",
    icon: "fa-solid fa-arrow-up-right-dots",
    fields: [
      field("keepBetter.enabled", "switch"),
      ruleField(),
      field("rerollRules.doubles", "switch", { needs: (form) => form.value("rerollRules.rule") !== "keeley" }),
      field("rerollRules.badLuckRefund", "switch"),
    ],
  },
  {
    id: "torch",
    icon: "fa-solid fa-fire-flame-curved",
    fields: [field("passTheTorch.enabled", "switch"), field("passTheTorch.hudButton", "switch", { needs: ["passTheTorch.enabled", true] })],
  },
];

/** The declaration, or null in a game system this module does not support. Read once the settings are registered. */
export function declaration() {
  if (!SUPPORTED_SYSTEMS.includes(game.system.id)) return null;
  return {
    schema: 1,
    id: MODULE_ID,
    title: "Hero Points",
    image: `modules/${MODULE_ID}/assets/outrider-hero-points.webp`,
    // Pages in alphabetical order of their (translated) names.
    sections: sections()
      .map((s) => ({ ...s, gm: true, label: T(`Tab.${s.id}`) })) // world settings: players have nothing to set
      .sort((a, b) => a.label.localeCompare(b.label, game.i18n.lang)),
    footer: [{ label: `${W}.OpenLog`, hint: `${W}.OpenLogHint`, icon: "fa-solid fa-scroll", onClick: openLog }],
    macros: { folder: MACRO_FOLDER.id },
    onClose: stopPreview,
  };
}
