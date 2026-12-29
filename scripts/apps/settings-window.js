/**
 * The settings window, laid out like the other Outrider modules: search, a tab for each section,
 * nothing stored until Save, changed fields marked, a reset on every field and Reset Defaults for
 * the form. GM only (the menu is restricted); every setting is a world setting.
 *
 * The DOM is built in _renderHTML, no template file.
 */
import { CSS, MODULE_ID } from "../constants.js";
import { BONUS_CHOICES, TIER_BONUS_CHOICES } from "../lib/bonus.js";
import { MAX_CHOICES } from "../features/history.js";
import { RULES } from "../features/reroll-rules.js";
import { VOLUME_CHOICES, play as playSound } from "../features/sounds.js";
import { CHOICES as DICER_CHOICES, dicerActive, dicerReplacesDsn, diceyActive, openDicerThemes } from "../features/dicer-themes.js";
import { dsnActive } from "../features/hero-die.js";

const noDicer = () => !dicerActive();
const noDsn = () => !dsnActive() || dicerReplacesDsn(); // Dice So Nice cannot be used in a world that runs Dicer 1
const dsnMissing = () => !dsnActive();
const noDicey = () => noDicer() || !diceyActive();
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

/** The first dice bonus the form would roll (the flat ones have no die to show), or null. */
const diceFormula = (v, tiers) =>
  (v("rerollBonus.scaling") ? tiers().map((t) => t.bonus) : [v("rerollBonus.bonus")]).find((b) => /^\d+d\d+$/.test(b)) ?? null;
/** Which module would draw the Hero Die as the form stands: "dicer", "dsn" or null. */
const drawnBy = (v) => (dicerActive() && v("dicerThemes.enabled") ? "dicer" : !noDsn() && v("heroDie.enabled") ? "dsn" : null);

const { ApplicationV2 } = foundry.applications.api;

const OUTPOST_URL = "https://0utrider.github.io/outpost/";
const T = (key, data) => (data ? game.i18n.format(`OHP.Window.${key}`, data) : game.i18n.localize(`OHP.Window.${key}`));
const esc = (s) => foundry.utils.escapeHTML?.(String(s)) ?? String(s);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const ruleName = (name) => game.i18n.localize(`OHP.Features.RerollRules.Rule.${name}`);
const ruleChoices = () => Object.fromEntries(Object.entries(RULES).map(([k, name]) => [k, ruleName(name)]));
/** One line per rule: its name in bold (linked to its rules page when it has one), then what it does. */
const ruleHint = () =>
  Object.entries(RULES)
    .map(([k, name]) => {
      const url = RULE_LINKS[k]?.[game.system.id] ?? RULE_LINKS[k]?.any;
      const title = url ? `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(ruleName(name))}</a>` : esc(ruleName(name));
      return `<p><strong>${title}</strong>: ${esc(game.i18n.localize(`OHP.Window.Field.rerollRules.rule.Lines.${k}`))}</p>`;
    })
    .join("");

const heroColors = () => ({
  gold: game.i18n.localize("OHP.Features.HeroDie.Color.Gold"),
  silver: game.i18n.localize("OHP.Features.HeroDie.Color.Silver"),
  custom: game.i18n.localize("OHP.Features.HeroDie.Color.Custom"),
});

/**
 * Fields. `key` is the setting key (`<feature>.<name>`). Types: switch, select, text, color, tiers,
 * and button (no value: it only runs an action). `unused` greys a row out while it has no effect.
 */
const SECTIONS = [
  {
    id: "bonus",
    icon: "fa-solid fa-dice",
    fields: [
      { key: "rerollBonus.enabled", type: "switch" },
      { key: "rerollBonus.bonus", type: "select", choices: () => BONUS_CHOICES, unused: (v) => v("rerollBonus.scaling") },
      { key: "rerollBonus.label", type: "text" },
      { key: "rerollBonus.scaling", type: "switch" },
      { key: "rerollBonus.tiers", type: "tiers", unused: (v) => !v("rerollBonus.scaling") },
    ],
  },
  {
    id: "appearance",
    icon: "fa-solid fa-circle-h",
    fields: [
      { key: "heroDie.test", type: "button", action: "testDie", disabled: (v, tiers) => !diceFormula(v, tiers) || !drawnBy(v) },
      { key: "heading.dicer", type: "heading", missing: noDicer, link: LINKS.dicer },
      { key: "dicerThemes.enabled", type: "switch", unavailable: noDicer },
      { key: "dicerThemes.theme", type: "select", choices: DICER_CHOICES, unused: (v) => noDicer() || !v("dicerThemes.enabled") },
      { key: "dicerThemes.open", type: "button", action: "openDicer", label: "OpenDicer", icon: "fa-solid fa-dice-d20", disabled: (v) => noDicer() || !v("dicerThemes.enabled") },
      { key: "heading.dicey", type: "heading", missing: noDicey, why: () => (noDicer() ? "NeedsDicer" : "Missing"), link: LINKS.dicey, linkIf: () => !diceyActive() },
      { key: "dicerThemes.dicey", type: "switch", unavailable: noDicey, unused: (v) => noDicey() || !v("dicerThemes.enabled") },
      { key: "heading.dsn", type: "heading", missing: noDsn, why: () => (dicerReplacesDsn() ? "BlockedByDicer" : "Missing"), link: LINKS.dsn, linkIf: () => !dsnActive() && !dicerReplacesDsn() },
      { key: "heroDie.enabled", type: "switch", unavailable: noDsn, unused: (v) => noDsn() || drawnBy(v) === "dicer" },
      { key: "heroDie.color", type: "select", choices: heroColors, unused: (v) => drawnBy(v) !== "dsn" },
      ...["heroDie.customColor", "heroDie.customNumberColor", "heroDie.customOutlineColor"].map((key) => ({
        key,
        type: "color",
        unused: (v) => drawnBy(v) !== "dsn" || v("heroDie.color") !== "custom",
      })),
    ],
  },
  {
    id: "log",
    icon: "fa-solid fa-scroll",
    fields: [
      { key: "history.enabled", type: "switch" },
      { key: "history.max", type: "select", number: true, choices: () => MAX_CHOICES, unused: (v) => !v("history.enabled") },
      { key: "history.open", type: "button", action: "openLog", label: "Open", icon: "fa-solid fa-scroll" },
    ],
  },
  {
    id: "sounds",
    icon: "fa-solid fa-volume-high",
    fields: [
      { key: "sounds.enabled", type: "switch" },
      { key: "sounds.volume", type: "select", number: true, choices: () => VOLUME_CHOICES, unused: (v) => !v("sounds.enabled") },
      { key: "sounds.preview", type: "button", action: "playSounds", label: "PlaySounds", icon: "fa-solid fa-play", disabled: (v) => !v("sounds.enabled") },
    ],
  },
  {
    id: "keep",
    icon: "fa-solid fa-arrow-up-right-dots",
    fields: [
      { key: "keepBetter.enabled", type: "switch" },
      { key: "rerollRules.rule", type: "select", choices: ruleChoices, hintHtml: ruleHint },
      { key: "rerollRules.doubles", type: "switch", unused: (v) => v("rerollRules.rule") === "keeley" },
      { key: "rerollRules.badLuckRefund", type: "switch" },
    ],
  },
  {
    id: "torch",
    icon: "fa-solid fa-fire-flame-curved",
    fields: [
      { key: "passTheTorch.enabled", type: "switch" },
      { key: "passTheTorch.hudButton", type: "switch", disabled: (v) => !v("passTheTorch.enabled"), unused: (v) => !v("passTheTorch.enabled") },
    ],
  },
];

/** Tabs in alphabetical order of their (translated) names. */
const sortedSections = () => [...SECTIONS].sort((a, b) => T(`Tab.${a.id}`).localeCompare(T(`Tab.${b.id}`), game.i18n.lang));

const fields = () => SECTIONS.flatMap((s) => s.fields).filter((f) => f.type !== "button" && f.type !== "heading");
const fieldOf = (key) => fields().find((f) => f.key === key);
const defaultOf = (f) => foundry.utils.deepClone(game.settings.settings.get(`${MODULE_ID}.${f.key}`).default);

/** Tiers sorted by level, invalid rows dropped (the same cleaning the feature does). */
const cleanTiers = (list) =>
  (Array.isArray(list) ? list : [])
    .map((r) => ({ level: Number(r?.level), bonus: String(r?.bonus) }))
    .filter((r) => Number.isInteger(r.level) && r.bonus in TIER_BONUS_CHOICES)
    .sort((a, b) => a.level - b.level);

const stored = (f) => {
  const value = game.settings.get(MODULE_ID, f.key);
  if (f.type === "tiers") return cleanTiers(value);
  if (f.type === "color") return String(value).toLowerCase();
  return value;
};

const options = (choices, selected) =>
  Object.entries(choices)
    .map(([v, l]) => `<option value="${esc(v)}"${v === selected ? " selected" : ""}>${esc(l)}</option>`)
    .join("");

/** A field's default in words, for its reset button. */
const defaultText = (f) => {
  const value = defaultOf(f);
  if (f.type === "switch") return T(value ? "On" : "Off");
  if (f.type === "select") return f.choices()[String(value)] ?? String(value);
  if (f.type === "tiers") return cleanTiers(value).map((t) => T("Tiers.Default", { level: t.level, bonus: TIER_BONUS_CHOICES[t.bonus] })).join(", ");
  return String(value) || T("Empty");
};

const tierRow = (tier) => `
  <div class="${CSS}-set-tier">
    <input type="number" data-part="level" min="0" max="30" step="1" value="${tier.level}" aria-label="${esc(T("Tiers.Level"))}">
    <select data-part="bonus" aria-label="${esc(T("Tiers.Bonus"))}">${options(TIER_BONUS_CHOICES, tier.bonus)}</select>
    <button type="button" data-action="removeTier" data-tooltip="${esc(T("Tiers.Remove"))}" aria-label="${esc(T("Tiers.Remove"))}"><i class="fa-solid fa-trash"></i></button>
  </div>`;

export class SettingsWindow extends ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: `${CSS}-settings`,
    tag: "form",
    classes: [`${CSS}-settings`],
    window: { title: "OHP.Window.Title", icon: "fa-solid fa-circle-h", resizable: true },
    position: { width: 1040, height: 680 },
    form: { handler: SettingsWindow.#onSubmit, closeOnSubmit: false, submitOnChange: false },
    actions: {
      // not "tab": that name is Foundry's own tab action
      pickTab: SettingsWindow.#onTab,
      reset: SettingsWindow.#onReset,
      resetAll: SettingsWindow.#onResetAll,
      openOutpost: () => window.open(OUTPOST_URL, "_blank", "noopener,noreferrer"),
      addTier: SettingsWindow.#onAddTier,
      removeTier: SettingsWindow.#onRemoveTier,
      testDie: SettingsWindow.#onTestDie,
      openDicer: () => openDicerThemes(),
      playSounds: SettingsWindow.#onPlaySounds,
      openLog: () => game.modules.get(MODULE_ID).api.openHistory(),
    },
  };

  #tab = sortedSections()[0].id;
  #query = "";
  #base = new Map(); // key -> what the field held when it was drawn

  async _prepareContext() {
    return {};
  }

  #row(key) {
    return this.element.querySelector(`[data-row="${key}"]`);
  }

  #fieldHtml(f) {
    if (f.type === "heading") {
      const base = `OHP.Window.Heading.${f.key.split(".")[1]}`;
      return `<div class="${CSS}-set-sub" data-heading="${f.key}">
        <h4>${esc(game.i18n.localize(`${base}.Name`))}</h4>
        <p>${esc(game.i18n.localize(`${base}.Hint`))}</p>
        <p class="${CSS}-set-missing"${f.missing() ? "" : " hidden"}><i class="fa-solid fa-triangle-exclamation"></i> <span>${esc(game.i18n.localize(`${base}.${f.why?.() ?? "Missing"}`))}</span>${f.link && (f.linkIf?.() ?? true) ? ` <a href="${esc(f.link)}" target="_blank" rel="noopener"><i class="fa-solid fa-arrow-up-right-from-square"></i> ${esc(T("GetIt"))}</a>` : ""}</p>
      </div>`;
    }
    const name = `OHP.Window.Field.${f.key}`;
    const label = esc(game.i18n.localize(`${name}.Name`));
    const hint = f.hintHtml ? f.hintHtml() : `<p>${esc(game.i18n.localize(`${name}.Hint`))}</p>`;
    const text = `<div class="${CSS}-set-text"><strong>${label}</strong>${hint}</div>`;
    const resetText = (reset) => (reset ? esc(T("ResetField", { value: game.i18n.localize(defaultText(f)) })) : "");
    const wrap = (inner, reset = true) => `
      <div class="${CSS}-set-row" data-row="${f.key}">
        ${text}
        <div class="${CSS}-set-controls">
          ${inner}
          ${reset ? `<button type="button" class="${CSS}-set-reset-field" data-action="reset" data-key="${f.key}" data-tooltip="${resetText(reset)}" aria-label="${resetText(reset)}"><i class="fa-solid fa-rotate-left"></i></button>` : ""}
        </div>
      </div>`;
    if (f.type === "button") {
      const button = `<button type="button" class="${CSS}-set-test" data-action="${f.action}"><i class="${f.icon ?? "fa-solid fa-dice-d20"}"></i> ${esc(T(f.label ?? "TestRoll"))}</button>`;
      return wrap(button, false);
    }
    const value = stored(f);
    switch (f.type) {
      case "switch":
        // A switch for a module that is not there shows as off, whatever an old save says.
        return wrap(`<label class="${CSS}-set-toggle"><input type="checkbox" data-input${value && !f.unavailable?.() ? " checked" : ""}><span class="${CSS}-set-slider"></span></label>`);
      case "select":
        return wrap(`<select data-input aria-label="${label}">${options(f.choices(), String(value))}</select>`);
      case "text":
        return wrap(`<input type="text" data-input value="${esc(value)}" aria-label="${label}" spellcheck="false">`);
      case "color":
        return wrap(`<input type="color" data-input value="${esc(value)}" aria-label="${label}">`);
      case "tiers":
        return wrap(`<div class="${CSS}-set-tiers" data-input>
          <div class="${CSS}-set-tier-list">${value.map(tierRow).join("")}</div>
          <button type="button" data-action="addTier"><i class="fa-solid fa-plus"></i> ${esc(T("Tiers.Add"))}</button>
        </div>`);
    }
    return "";
  }

  async _renderHTML() {
    const root = document.createElement("div");
    root.className = `${CSS}-set-root`;
    root.innerHTML = `
      <header class="${CSS}-set-top">
        <img class="${CSS}-set-logo" src="modules/${MODULE_ID}/assets/outrider-hero-points.webp" alt="">
        <input type="search" class="${CSS}-set-search" value="${esc(this.#query)}" placeholder="${esc(T("Search"))}" aria-label="${esc(T("Search"))}" autocomplete="off" spellcheck="false">
      </header>
      <div class="${CSS}-set-body">
        <nav class="${CSS}-set-nav">
          ${sortedSections().map((s) => `<button type="button" class="${CSS}-set-tab${s.id === this.#tab ? " active" : ""}" data-action="pickTab" data-tab="${s.id}"><i class="${s.icon}"></i> ${esc(T(`Tab.${s.id}`))}</button>`).join("")}
        </nav>
        <div class="${CSS}-set-panels">
          ${sortedSections().map(
            (s) => `<section class="${CSS}-set-panel${s.id === this.#tab ? " active" : ""}" data-panel="${s.id}">
              <header class="${CSS}-set-panel-head"><h3>${esc(T(`Tab.${s.id}`))}</h3></header>
              ${s.fields.map((f) => this.#fieldHtml(f)).join("")}
            </section>`,
          ).join("")}
        </div>
      </div>
      <footer class="${CSS}-set-footer">
        <div class="${CSS}-set-links">
          <button type="button" class="${CSS}-set-link" data-action="openOutpost" data-tooltip="${esc(T("OutpostHint"))}"><img src="modules/${MODULE_ID}/assets/outpost-128.webp" alt=""> ${esc(T("Outpost"))}</button>
          <button type="button" class="${CSS}-set-link" data-action="openLog" data-tooltip="${esc(T("OpenLogHint"))}"><i class="fa-solid fa-scroll"></i> ${esc(T("OpenLog"))}</button>
        </div>
        <div class="${CSS}-set-actions">
          <button type="button" data-action="resetAll" data-tooltip="${esc(T("ResetAllHint"))}"><i class="fa-solid fa-arrow-rotate-left"></i> ${esc(T("ResetAll"))}</button>
          <button type="submit" class="bright"><i class="fa-solid fa-floppy-disk"></i> ${esc(T("Save"))}</button>
        </div>
      </footer>`;
    return root;
  }

  _replaceHTML(result, content) {
    content.replaceChildren(result);
  }

  /** The wheel never edits a value: it scrolls the window instead. */
  _onFirstRender(context, options) {
    super._onFirstRender?.(context, options);
    this.element.addEventListener(
      "wheel",
      (event) => {
        if (!event.target.closest?.("select, input[type=range], input[type=number]")) return;
        event.stopImmediatePropagation();
        event.target.blur?.();
      },
      { capture: true, passive: true },
    );
    for (const name of ["input", "change"]) {
      this.element.addEventListener(name, (event) => {
        if (event.target.closest(`.${CSS}-set-row`)) this.#refresh();
      });
    }
  }

  _onRender(context, options) {
    super._onRender?.(context, options);
    this.#base.clear();
    for (const f of fields()) this.#base.set(f.key, this.#read(f));
    this.element.querySelector(`.${CSS}-set-search`)?.addEventListener("input", (event) => {
      this.#query = event.currentTarget.value;
      this.#filter();
    });
    this.#refresh();
    this.#filter();
    this.#drawPreview();
  }

  _onClose(options) {
    this.#stopPreview();
    super._onClose?.(options);
  }

  /** The value a field shows now, in the shape the setting stores. */
  #read(f, row = this.#row(f.key)) {
    if (f.type === "switch") return row.querySelector("input[type=checkbox]").checked;
    if (f.type === "tiers") {
      return cleanTiers([...row.querySelectorAll(`.${CSS}-set-tier`)].map((el) => ({
        level: el.querySelector("[data-part=level]").value,
        bonus: el.querySelector("[data-part=bonus]").value,
      })));
    }
    const value = row.querySelector("[data-input]").value;
    if (f.number) return Number(value);
    return f.type === "color" ? value.toLowerCase() : value;
  }

  #write(f, value) {
    const row = this.#row(f.key);
    if (f.type === "switch") row.querySelector("input[type=checkbox]").checked = value === true;
    else if (f.type === "tiers") row.querySelector(`.${CSS}-set-tier-list`).innerHTML = cleanTiers(value).map(tierRow).join("");
    else row.querySelector("[data-input]").value = f.type === "color" ? String(value).toLowerCase() : value;
  }

  /** Value of a field by key, as the form shows it now (for the `unused` rules). */
  #value = (key) => this.#read(fieldOf(key));
  #tiers = () => this.#read(fieldOf("rerollBonus.tiers"));

  /** Changed marks, reset buttons and greyed rows. */
  #refresh() {
    for (const f of fields()) {
      const row = this.#row(f.key);
      const value = this.#read(f, row);
      row.classList.toggle("is-changed", !same(value, this.#base.get(f.key)));
      row.querySelector(`.${CSS}-set-reset-field`).disabled = same(value, this.#normalDefault(f));
      row.classList.toggle("is-unused", !!f.unused?.(this.#value));
      const control = row.querySelector("input[type=checkbox]");
      if (control && (f.disabled || f.unavailable)) control.disabled = !!(f.unavailable?.() || f.disabled?.(this.#value));
    }
    for (const f of SECTIONS.flatMap((sec) => sec.fields).filter((x) => x.type === "button" && x.disabled)) {
      const button = this.#row(f.key)?.querySelector("button");
      if (button) button.disabled = !!f.disabled(this.#value, this.#tiers);
    }
    // Switching sounds off greys the preview button, so it must not be left playing.
    if (!this.#value("sounds.enabled")) this.#stopPreview();
  }

  #normalDefault(f) {
    const value = defaultOf(f);
    return f.type === "tiers" ? cleanTiers(value) : f.type === "color" ? String(value).toLowerCase() : value;
  }

  /** Search shows matching rows from every tab. */
  #filter() {
    const words = this.#query.toLocaleLowerCase().split(/\s+/).filter(Boolean);
    this.element.classList.toggle(`${CSS}-searching`, words.length > 0);
    for (const row of this.element.querySelectorAll(`.${CSS}-set-row`)) {
      const text = row.querySelector(`.${CSS}-set-text`).textContent.toLocaleLowerCase();
      row.hidden = words.length > 0 && !words.every((w) => text.includes(w));
    }
    for (const el of this.element.querySelectorAll(`.${CSS}-set-sub`)) el.hidden = words.length > 0;
    for (const panel of this.element.querySelectorAll(`.${CSS}-set-panel`)) {
      panel.classList.toggle("has-match", !!panel.querySelector(`.${CSS}-set-row:not([hidden])`));
    }
  }

  /** Tabs switch in place, so the form keeps what was set on the other tab. */
  static #onTab(_event, target) {
    this.#tab = target.dataset.tab;
    for (const el of this.element.querySelectorAll("[data-tab]")) el.classList.toggle("active", el.dataset.tab === this.#tab);
    for (const el of this.element.querySelectorAll("[data-panel]")) el.classList.toggle("active", el.dataset.panel === this.#tab);
  }

  static #onReset(_event, target) {
    const f = fieldOf(target.dataset.key);
    if (!f) return;
    this.#write(f, defaultOf(f));
    this.#refresh();
  }

  /** Every field back to its default. Form only: nothing is stored until Save. */
  static #onResetAll() {
    for (const f of fields()) this.#write(f, defaultOf(f));
    this.#refresh();
  }

  static #onAddTier() {
    const list = this.#row("rerollBonus.tiers").querySelector(`.${CSS}-set-tier-list`);
    const last = this.#read(fieldOf("rerollBonus.tiers")).at(-1);
    list.insertAdjacentHTML("beforeend", tierRow({ level: last ? Math.min(last.level + 1, 30) : 1, bonus: last?.bonus ?? "1d4" }));
    this.#refresh();
  }

  static #onRemoveTier(_event, target) {
    target.closest(`.${CSS}-set-tier`).remove();
    this.#refresh();
  }

  /** Plays the four sounds one after another at the volume in the form; a second click stops them. */
  static #onPlaySounds() {
    if (this.#preview) return this.#stopPreview();
    const volume = this.#value("sounds.volume");
    const preview = { timers: [], sounds: [] };
    this.#preview = preview;
    for (const [name, at] of [["fanfare", 0], ["spend", 3000], ["awe", 5000], ["torch", 10000]]) {
      preview.timers.push(setTimeout(() => {
        const sound = playSound(name, { force: true, volume });
        if (!sound) return;
        preview.sounds.push(sound);
        // The last sound ending puts the button back to Play.
        if (name === "torch") sound.then((s) => s?.addEventListener?.("end", () => this.#preview === preview && this.#stopPreview(), { once: true }));
      }, at));
    }
    this.#drawPreview();
  }

  #preview = null; // { timers, sounds } while the preview runs

  /** Stops the preview: no more sounds start, and the ones playing stop. */
  #stopPreview() {
    const preview = this.#preview;
    if (!preview) return;
    this.#preview = null;
    preview.timers.forEach(clearTimeout);
    for (const sound of preview.sounds) sound.then((s) => s?.playing && s.stop()).catch(() => {});
    this.#drawPreview();
  }

  /** The preview button reads Play or Stop. */
  #drawPreview() {
    const button = this.element?.querySelector('button[data-action="playSounds"]');
    if (!button) return;
    const playing = !!this.#preview;
    button.innerHTML = `<i class="fa-solid ${playing ? "fa-stop" : "fa-play"}"></i> ${esc(T(playing ? "StopSounds" : "PlaySounds"))}`;
    button.setAttribute("aria-pressed", String(playing));
  }

  /** Plays the bonus die with the look the form has now, saved or not, through whichever module draws it. */
  static async #onTestDie() {
    const { testRoll } = await import("../features/hero-die.js");
    const v = this.#value;
    const formula = diceFormula(v, this.#tiers);
    const by = drawnBy(v);
    if (!formula || !by) return;
    if (by === "dicer") {
      const { heroLook } = await import("../features/dicer-themes.js");
      const look = heroLook({ theme: v("dicerThemes.theme") });
      return testRoll(formula, { look });
    }
    const choice = v("heroDie.color");
    const colors = choice === "custom"
      ? { background: v("heroDie.customColor"), foreground: v("heroDie.customNumberColor"), outline: v("heroDie.customOutlineColor"), edge: v("heroDie.customColor") }
      : undefined;
    await testRoll(formula, { choice, colors });
  }

  /** Saves what changed since the window was drawn, and nothing else. */
  static async #onSubmit() {
    const changed = fields().filter((f) => !same(this.#read(f), this.#base.get(f.key)));
    if (!changed.length) return;
    for (const f of changed) await game.settings.set(MODULE_ID, f.key, this.#read(f));
    ui.notifications.info(T("Saved"));
    await this.render();
  }
}
