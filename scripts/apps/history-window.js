import { CSS, MODULE_ID } from "../constants.js";

const { ApplicationV2, DialogV2 } = foundry.applications.api;
const T = (key, data) => (data ? game.i18n.format(`OHP.History.${key}`, data) : game.i18n.localize(`OHP.History.${key}`));
const esc = (s) => foundry.utils.escapeHTML?.(String(s)) ?? String(s);

const TYPES = {
  reroll: { icon: "fa-solid fa-circle-h" },
  torch: { icon: "fa-solid fa-fire-flame-curved" },
  refresh: { icon: "fa-solid fa-sun" },
  refund: { icon: "fa-solid fa-rotate-left" },
};
const FILTERS = ["all", ...Object.keys(TYPES)];

/** One line of text for an entry, with names escaped. */
function describe(e) {
  const b = (v) => `<strong>${esc(v)}</strong>`;
  switch (e.type) {
    case "reroll": {
      const result = e.old != null ? T("Reroll.Result", { old: e.old, total: e.total }) : T("Reroll.Total", { total: e.total });
      const bonus = e.bonus ? ` <span class="${CSS}-log-tag">+${esc(e.bonus)}</span>` : "";
      return `${T("Reroll.Text", { actor: b(e.actor) })} ${result}${bonus}`;
    }
    case "torch":
      return T("Torch.Text", { giver: b(e.actor), recipient: b(e.recipient) });
    case "refund":
      return T(`Refund.${e.reason === "doubles" ? "Doubles" : "BadLuck"}`, { actor: b(e.actor) });
    case "refresh":
      return T(`Refresh.${{ add: "Add", reset: "Reset" }[e.mode ?? (e.add ? "add" : "min")] ?? "Min"}${e.count === 1 ? "One" : "Many"}`, { count: b(e.count), to: b(e.to) });
  }
  return "";
}

/** The Hero Point log. One window per client; it redraws when the log changes. */
export class HistoryWindow extends ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: `${CSS}-history`,
    classes: [`${CSS}-history`],
    window: { title: "OHP.History.Title", icon: "fa-solid fa-circle-h", resizable: true },
    position: { width: 520, height: 560 },
    actions: { filter: HistoryWindow.#onFilter, clear: HistoryWindow.#onClear },
  };

  #filter = "all";

  async _prepareContext() {
    const { entries } = await import("../features/history.js");
    return { entries: entries() };
  }

  async _renderHTML({ entries }) {
    const shown = entries.filter((e) => this.#filter === "all" || e.type === this.#filter);
    const rows = shown
      .map((e) => {
        const user = game.users.get(e.userId);
        const when = new Date(e.t).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
        return `<li class="${CSS}-log-entry" data-type="${e.type}">
          <i class="${TYPES[e.type]?.icon ?? "fa-solid fa-circle"}"></i>
          <div>
            <p>${describe(e)}</p>
            <small>${user ? `<span class="${CSS}-log-user" style="--c:${user.color?.css ?? "#888"}">${esc(user.name)}</span> · ` : ""}${esc(when)}</small>
          </div>
        </li>`;
      })
      .join("");

    const root = document.createElement("div");
    root.className = `${CSS}-log-root`;
    root.innerHTML = `
      <header class="${CSS}-log-top">
        <img src="modules/${MODULE_ID}/assets/outrider-hero-points.webp" alt="">
        <div><h2>${esc(T("Heading"))}</h2><p>${esc(T("Count", { n: entries.length }))}</p></div>
      </header>
      <nav class="${CSS}-log-filters">
        ${FILTERS.map((f) => `<button type="button" class="${f === this.#filter ? "active" : ""}" data-action="filter" data-filter="${f}">${esc(T(`Filter.${f}`))}</button>`).join("")}
        ${game.user.isGM ? `<button type="button" class="${CSS}-log-clear" data-action="clear" data-tooltip="${esc(T("ClearHint"))}"><i class="fa-solid fa-trash"></i></button>` : ""}
      </nav>
      <ol class="${CSS}-log-list">${rows || `<li class="${CSS}-log-empty">${esc(T("Empty"))}</li>`}</ol>`;
    return root;
  }

  _replaceHTML(result, content) {
    content.replaceChildren(result);
  }

  static #onFilter(_event, target) {
    this.#filter = target.dataset.filter;
    this.render();
  }

  static async #onClear() {
    const ok = await DialogV2.confirm({
      window: { title: T("Clear") },
      position: { width: 400 },
      content: `<p>${esc(T("ClearConfirm"))}</p>`,
      rejectClose: false,
    });
    if (ok) await (await import("../features/history.js")).clear();
  }
}

export function openHistory() {
  const existing = foundry.applications.instances.get(`${CSS}-history`);
  if (existing) return existing.render({ force: true });
  return new HistoryWindow().render({ force: true });
}
