import { ui } from "../ui.js";
import "./winter.css";

const translated = {
  en: {
    fireHelp:
      "<b>Tap anywhere to throw a snowball.</b> While dragging, tap with a second finger.",
    mouseFire: "Left-click or press Space to throw a snowball.",
    reloadHelp: "<b>Tap the snowflake to pack more snowballs.</b>",
    controls:
      "Tilt or drag to aim. Tap or press Space to throw. Tap the snowflake or press R to pack snowballs.",
    reload: "Pack snowballs",
    jammed: "Snowball dropped!",
    goldReward: "6 golden snowballs · One hit per kill · No drops",
    goldenRounds: (n) => "Golden snowballs left: " + n,
  },
  it: {
    fireHelp:
      "<b>Tocca ovunque per lanciare una palla di neve.</b> Mentre trascini, tocca con un altro dito.",
    mouseFire: "Clic sinistro o Spazio per lanciare una palla di neve.",
    reloadHelp: "<b>Tocca il fiocco per preparare altre palle di neve.</b>",
    controls:
      "Inclina o trascina per mirare. Tocca o premi Spazio per lanciare. Tocca il fiocco o premi R per preparare altre palle di neve.",
    reload: "Prepara palle di neve",
    jammed: "Palla di neve caduta!",
    goldReward: "6 palle di neve d’oro · Un colpo per nemico · Nessuna caduta",
    goldenRounds: (n) => "Palle di neve d’oro rimaste: " + n,
  },
};

const ordinary = { ...ui };
export function winterLabels(active) {
  document.documentElement.toggleAttribute("data-christmas", active);
  const labels = translated[document.documentElement.lang] ?? translated.en;
  for (const key of Object.keys(labels)) {
    ui[key] = active ? labels[key] : ordinary[key];
    for (const el of document.querySelectorAll('[data-copy="' + key + '"]'))
      el.innerHTML = ui[key];
  }
  const button = document.getElementById("reload");
  button.setAttribute("aria-label", ui.reload);
  button.title = ui.reload + " (R)";
}
