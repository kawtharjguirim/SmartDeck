import type { Slide, Template } from "./types";

/** Modèle et slides d'exemple pour les visuels de la page d'accueil (aucune donnée utilisateur). */
export const SAMPLE_TEMPLATE: Template = {
  id: "sunset",
  name: "Sunset Studio",
  cat: "Creative",
  bg: "linear-gradient(135deg,#E88A4E 0%,#DC8DB5 100%)",
  solid: "E88A4E",
  fg: "#2B1F2E",
  mu: "#5A2E3F",
  ac: "#2B1F2E",
  ac2: "#FCFCFC",
  font: "jakarta",
  deco: "blobs",
  desc: "Bold, warm and energetic.",
};

export const SAMPLE_CHART_SLIDE: Slide = {
  id: "sample-chart",
  type: "chart",
  title: "Steady growth",
  chart: { labels: ["2022", "2023", "2024", "2025", "2026"], values: [34, 41, 52, 63, 78] },
  bullets: ["Growth across every period", "Strongest acceleration in the latest year"],
};

/** Diapositives du carrousel 3D de la hero (exemples uniquement). */
export const HERO_SLIDES: Slide[] = [
  { id: "h1", type: "title", title: "Q3 Growth Strategy", kicker: "Board review", subtitle: "Where we grow next" },
  SAMPLE_CHART_SLIDE,
  { id: "h3", type: "bullets", title: "Our focus", bullets: ["Enter two new markets", "Hire sales engineers", "Launch offline editing"] },
  { id: "h4", type: "stats", title: "Key numbers", stats: [{ v: "4.2M", l: "Revenue" }, { v: "+18%", l: "Growth" }, { v: "2.1%", l: "Churn" }] },
  { id: "h5", type: "closing", title: "Thank you", subtitle: "Questions welcome" },
];
