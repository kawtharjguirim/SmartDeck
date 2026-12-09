export type Lang = "en" | "fr" | "ar";
export type SlideType = "title" | "agenda" | "bullets" | "chart" | "twocol" | "process" | "stats" | "quote" | "closing";

export interface Slide {
  id: string;
  type: SlideType;
  title: string;
  kicker?: string;
  subtitle?: string;
  bullets?: string[];
  chart?: { labels: string[]; values: number[] };
  left?: { h: string; items: string[] };
  right?: { h: string; items: string[] };
  steps?: { t: string; d: string }[];
  stats?: { v: string; l: string }[];
  quote?: string;
  author?: string;
  notes?: string;
}

export interface Deck {
  id: string;
  title: string;
  template: string;
  lang: Lang;
  style: string;
  audience: string;
  objective: string;
  status: "Completed" | "Draft";
  slides: Slide[];
  exports: number;
  sourceFiles: string[];
  created: number;
  updated: number;
  author: string;
  favorite: boolean;
}

export interface DashboardStat {
  key: "presentations" | "slides" | "exports" | "drafts";
  label: string;
  value: number;
  trend: number;
  trendUp: boolean | null;
  spark: number[];
}

export interface DashboardInsight {
  id: string;
  icon: "chart" | "palette" | "file" | "download";
  title: string;
  text: string;
  href: string;
}

export type DashboardFilter = "all" | "recent" | "favorites" | "drafts";

export interface AiStatus {
  enabled: boolean;
  model: string;
  vision_model: string;
  embed_model: string;
  reachable: boolean;
  installed: boolean;
  vision_installed: boolean;
  embed_installed: boolean;
  models: string[];
}

export interface SourceFileResult {
  name: string;
  chars: number;
  error: string | null;
}

export type ActivityPeriod = "day" | "month" | "year";

export interface ActivityBucket {
  key: string;
  label: string;
  created: number;
  exported: number;
}

export interface ActivityData {
  period: ActivityPeriod;
  buckets: ActivityBucket[];
  totals: { created: number; exported: number };
}

export interface DashboardData {
  stats: DashboardStat[];
  recent: Deck[];
  counts: Record<DashboardFilter, number>;
  insights: DashboardInsight[];
}

export interface Template {
  id: string;
  name: string;
  cat: string;
  bg: string;
  solid: string;
  fg: string;
  mu: string;
  ac: string;
  ac2: string;
  font: "jakarta" | "inter" | "serif";
  deco: string;
  desc: string;
}

export interface Settings {
  defLang: Lang;
  defTpl: string;
  defSlides: number;
  n_email: boolean;
  n_weekly: boolean;
  n_updates: boolean;
  n_sound: boolean;
  customs: Record<string, Record<string, string>>;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: string;
  org: string;
  bio: string;
  avatar: string | null;
  provider: "email" | "google";
  googleConnected: boolean;
  googleEmail: string;
  settings: Settings;
  plan: "free" | "pro" | "team";
}

export interface AppNotification {
  id: string;
  text: string;
  icon: string;
  read: boolean;
  created: number;
}

export interface GenerateConfig {
  title: string;
  lang: Lang;
  template: string;
  slides: number;
  style: string;
  audience: string;
  objective: string;
  notes: boolean;
  charts: boolean;
  files: string[];
  text: string;
}
