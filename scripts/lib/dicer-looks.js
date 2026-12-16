/**
 * Dicer looks for the Hero Die. Plain data in Dicer's appearance shape (see THEME-API.md in the Dicer
 * repo). The first two match the Dice So Nice presets in features/hero-die.js; the rest are new.
 * None of this was seen on a GPU when it was written: tune by eye.
 */
export const PRESET_ORDER = ["gold", "silver", "amethyst", "obsidian", "starlight", "verdigris", "rose"];

const metal = (color, color2, finish, numbers, extra = {}) => ({
  body: { type: "metal", color, color2, finish, roughness: finish === "mirror" ? 0.05 : 0.2 },
  numbers: { contrast: false, depth: 0.6, ...numbers },
  ...extra,
});

/** slug -> { name, appearance, badge color for the chat tint }. */
export const PRESETS = {
  // Matches the Dice So Nice "Polished Gold": mirror gold, white numbers.
  gold: { name: "Polished Gold", tint: "#d4af37", appearance: metal("#ffd700", "#b8860b", "mirror", { fill: "paint", color: "#fff7d6", relief: "raised", outline: "#2b1a00", outlineWidth: 1, weight: 0.5 }) },
  // Matches "Chrome Silver": mirror silver, bright blue numbers.
  silver: { name: "Chrome Silver", tint: "#9aa0a8", appearance: metal("#f4f6fa", "#aab0ba", "mirror", { fill: "paint", color: "#0a45c8", relief: "raised", outline: "#001a66", outlineWidth: 0.8, weight: 0.4 }) },
  amethyst: {
    name: "Hero Amethyst",
    tint: "#8e5bd6",
    appearance: {
      body: { type: "gem", color: "#6b2fb8", color2: "#2a0e5c", roughness: 0.03 },
      numbers: { contrast: false, fill: "paint", color: "#ffffff", relief: "raised", depth: 0.5, outline: "#1c0838", outlineWidth: 0.7, weight: 0.3 },
    },
  },
  obsidian: {
    name: "Hero Obsidian",
    tint: "#6b6f7a",
    appearance: {
      body: { type: "gem", color: "#0b0b10", color2: "#2a2a35", roughness: 0.02 },
      numbers: { contrast: false, fill: "paint", color: "#f4f6ff", relief: "raised", depth: 0.6, outline: "#000000", outlineWidth: 0.5, weight: 0.2 },
    },
  },
  starlight: {
    name: "Hero Starlight",
    tint: "#6c8cff",
    appearance: {
      body: { type: "resin", color: "#101a4a", color2: "#050a24", roughness: 0.04 },
      interior: { type: "nebula", colors: ["#6c8cff", "#c4a7ff"], density: 0.15 },
      numbers: { contrast: false, fill: "paint", color: "#ffffff", relief: "raised", depth: 0.5, outline: "#050a24", outlineWidth: 1, weight: 0.5 },
    },
  },
  verdigris: {
    name: "Hero Verdigris",
    tint: "#3d9a86",
    appearance: metal("#b87333", "#2f7f6e", "patina", { fill: "paint", color: "#fff1c2", relief: "raised", outline: "#0f3a30", outlineWidth: 0.7, weight: 0.3 }),
  },
  rose: {
    name: "Hero Rose Gold",
    tint: "#d9928a",
    appearance: metal("#e8a598", "#a8625a", "polished", { fill: "paint", color: "#ffe9e0", relief: "raised", outline: "#4a1410", outlineWidth: 1, weight: 0.5 }),
  },
};

// The classic d4 lands point up, so its numbers sit at steep angles and are hard to read. The crystal d4 is not.
for (const preset of Object.values(PRESETS)) preset.appearance.shapes = { d4: "crystal" };

/** A copy of `look` for one die: d4 faces are small, so its numbers are drawn larger. */
export function lookForDie(look, die) {
  const copy = foundry.utils.deepClone(look);
  if (die?.faces === 4) copy.numbers = { ...copy.numbers, size: 1.35 };
  return copy;
}

const hex = (c) => (typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c) ? c : null);

/**
 * A chat badge tint for any Dicer appearance (a custom theme): the body color, or, when that is too
 * pale to read on a light chat card, the number color, the second body color or gold.
 */
export function tintFromAppearance(appearance) {
  const body = hex(appearance?.body?.color) ?? "#d4af37";
  const n = parseInt(body.slice(1), 16);
  const luma = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return luma > 0.85 ? hex(appearance?.numbers?.color) ?? hex(appearance?.body?.color2) ?? "#d4af37" : body;
}
