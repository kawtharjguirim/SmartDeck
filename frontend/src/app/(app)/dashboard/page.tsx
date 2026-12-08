"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { ArrowRight, BarChart3, ChevronRight, Clock, LayoutGrid, Plus, Search, Sparkles, Upload, Zap } from "lucide-react";
import { api } from "@/lib/api";
import { useToast } from "@/lib/toast";
import { SAMPLE_TEMPLATE } from "@/lib/samples";
import type { Deck, DashboardData, DashboardFilter, Template } from "@/lib/types";
import { cx, EmptyState, Modal, Button } from "@/components/ui";
import StatCard from "@/components/dashboard/StatCard";
import RecentDeckTile from "@/components/dashboard/RecentDeckTile";
import InsightsPanel from "@/components/dashboard/InsightsPanel";
import ActivityChart from "@/components/dashboard/ActivityChart";

const FILTERS: { key: DashboardFilter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "recent", label: "Recent" },
  { key: "favorites", label: "Favorites" },
  { key: "drafts", label: "Drafts" },
];

const QUICK_START = [
  { href: "/create", title: "Generate with AI", text: "Create from a simple topic.", icon: Sparkles },
  { href: "/create", title: "Upload document", text: "Generate from PDF or Word.", icon: Upload },
  { href: "/templates", title: "Explore templates", text: "Start with a professional design.", icon: LayoutGrid },
  { href: "/create", title: "Create from data", text: "Turn data into visuals.", icon: BarChart3 },
];

function DashboardView() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const toast = useToast();

  const rawFilter = params.get("filter");
  const filter: DashboardFilter = FILTERS.some((f) => f.key === rawFilter) ? (rawFilter as DashboardFilter) : "all";
  const q = params.get("q") ?? "";

  const [data, setData] = useState<DashboardData | null>(null);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [reloadKey, setReloadKey] = useState(0);
  const [searchOpen, setSearchOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<Deck | null>(null);

  useEffect(() => {
    api<Template[]>("/templates").then(setTemplates).catch(() => undefined);
  }, []);

  useEffect(() => {
    let active = true;
    const qs = new URLSearchParams({ filter });
    if (q) qs.set("q", q);
    api<DashboardData>(`/dashboard?${qs.toString()}`)
      .then((d) => {
        if (active) setData(d);
      })
      .catch((e: Error) => {
        if (active) toast(e.message, "error");
      });
    return () => {
      active = false;
    };
  }, [filter, q, reloadKey, toast]);

  /** Met à jour filtre et recherche dans l'URL, ce qui recharge les données. */
  const go = (next: { filter?: DashboardFilter; q?: string }) => {
    const f = next.filter ?? filter;
    const term = next.q ?? q;
    const qs = new URLSearchParams();
    if (f !== "all") qs.set("filter", f);
    if (term) qs.set("q", term);
    const s = qs.toString();
    router.replace(s ? `${pathname}?${s}` : pathname, { scroll: false });
  };

  const tplOf = (id: string) => templates.find((t) => t.id === id) ?? SAMPLE_TEMPLATE;
  const reload = () => setReloadKey((k) => k + 1);

  const toggleFavorite = async (deck: Deck) => {
    const next = !deck.favorite;
    setData((d) => (d ? { ...d, recent: d.recent.map((x) => (x.id === deck.id ? { ...x, favorite: next } : x)) } : d));
    try {
      await api(`/decks/${deck.id}`, { method: "PATCH", json: { favorite: next } });
      reload();
    } catch (e) {
      toast((e as Error).message, "error");
      reload();
    }
  };

  const duplicate = async (deck: Deck) => {
    try {
      await api<Deck>(`/decks/${deck.id}/duplicate`, { method: "POST" });
      toast("Presentation duplicated");
      reload();
    } catch (e) {
      toast((e as Error).message, "error");
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    try {
      await api(`/decks/${pendingDelete.id}`, { method: "DELETE" });
      toast("Presentation deleted");
      setPendingDelete(null);
      reload();
    } catch (e) {
      toast((e as Error).message, "error");
    }
  };

  const noDecks = data !== null && data.counts.all === 0 && q === "" && filter === "all";

  return (
    <div className="space-y-10 overflow-x-clip">
      {/* Accueil */}
      <section className="relative grid items-center gap-10 lg:grid-cols-[1.05fr_1fr]">
        {/* Halos colorés du haut de page, rognés dans leur propre conteneur */}
        <div aria-hidden className="pointer-events-none absolute inset-x-0 -top-8 h-80 bg-[radial-gradient(ellipse_60%_70%_at_50%_0%,rgb(229_138_82/0.3),transparent)] md:hidden" />
        <div aria-hidden className="pointer-events-none absolute -inset-x-6 -top-8 bottom-0 hidden md:block">
          <span className="absolute -right-24 -top-28 h-[420px] w-[620px] rounded-full bg-gradient-to-br from-primary/40 via-rose/40 to-mauve/25 blur-3xl" />
          <span className="absolute -left-20 top-48 h-64 w-64 rounded-full bg-peach/35 blur-3xl" />
        </div>
        <div className="relative z-10">
          <span className="fade-up inline-flex items-center gap-2 rounded-full bg-primary/15 px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider text-accent">
            <Sparkles className="h-3.5 w-3.5" /> Your creative workspace
          </span>
          <h1 className="fade-up mt-5 font-serif text-5xl font-bold leading-[1.05] tracking-tight md:text-6xl" style={{ animationDelay: "80ms" }}>
            Turn ideas into <span className="text-primary">beautiful</span> presentations.
          </h1>
          <p className="fade-up mt-5 max-w-md text-lg text-muted" style={{ animationDelay: "160ms" }}>
            Let SmartDeck AI transform your concepts into professional and stunning slides.
          </p>
          <div className="fade-up mt-8 flex flex-wrap gap-3" style={{ animationDelay: "240ms" }}>
            <Link href="/create" className="lift group inline-flex h-12 items-center gap-2 rounded-full bg-brand px-6 font-semibold text-ink shadow-glow">
              <Sparkles className="h-4 w-4" /> Create with AI
              <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
            </Link>
            <Link href="/create" className="lift inline-flex h-12 items-center gap-2 rounded-full border border-border bg-surface px-6 font-semibold shadow-soft">
              <Upload className="h-4 w-4" /> Upload a document
            </Link>
          </div>
        </div>

        <div className="relative hidden h-[330px] lg:block" aria-hidden>
          <span className="halo left-10 top-4 h-64 w-64 bg-primary/45" />
          <span className="halo bottom-0 right-4 h-44 w-44 bg-rose/55" />
          <div className="absolute right-4 top-4 h-[200px] w-[320px] rotate-6 rounded-2xl bg-gradient-to-br from-[#F6D2B8] to-[#EFB2C1] opacity-80 shadow-lift" />
          <div className="absolute right-12 top-8 h-[200px] w-[320px] -rotate-3 rounded-2xl bg-gradient-to-br from-[#CFE0F5] to-[#E8DCF2] shadow-lift" />
          <div className="float absolute left-4 top-10 h-[230px] w-[360px] overflow-hidden rounded-2xl bg-surface shadow-lift">
            <div className="absolute inset-0 bg-gradient-to-br from-[#F4D5C2] via-[#F3C3B8] to-[#E9AFC0]" />
            <div className="absolute left-7 top-7 max-w-[60%]">
              <p className="font-serif text-2xl font-bold leading-tight text-ink">Innovation for a Better Tomorrow</p>
              <p className="mt-3 text-[11px] font-semibold tracking-wide text-ink/70">SmartDeck AI</p>
            </div>
            <div className="absolute bottom-0 right-8 flex items-end gap-1.5">
              {[70, 110, 90, 140, 100].map((h, i) => (
                <span key={i} className="w-7 rounded-t-md bg-ink/75" style={{ height: h }} />
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Indicateurs */}
      <section id="analytics" className="grid scroll-mt-24 grid-cols-2 gap-4 lg:grid-cols-4">
        {data
          ? data.stats.map((stat, i) => <StatCard key={stat.key} stat={stat} delay={i * 80} />)
          : [0, 1, 2, 3].map((i) => <div key={i} className="h-[120px] animate-pulse rounded-2xl bg-surface-2" />)}
      </section>

      {/* Accès rapide */}
      <section>
        <div className="mb-4 flex items-end justify-between gap-4">
          <div>
            <h2 className="flex items-center gap-2 text-xl font-bold">
              <Zap className="h-5 w-5 text-primary" /> Quick start
            </h2>
            <p className="mt-0.5 text-sm text-muted">Choose how you want to begin</p>
          </div>
          <Link href="/templates" className="text-sm font-semibold text-accent hover:underline">View all →</Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {QUICK_START.map((item, i) => (
            <Link
              key={item.title}
              href={item.href}
              className="lift fade-up group flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4 shadow-soft"
              style={{ animationDelay: `${i * 70}ms` }}
            >
              <div className="flex items-center justify-between">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-accent">
                  <item.icon className="h-5 w-5" />
                </span>
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-2 transition group-hover:bg-brand group-hover:text-ink">
                  <ChevronRight className="h-4 w-4" />
                </span>
              </div>
              <span className="min-w-0">
                <span className="block font-semibold">{item.title}</span>
                <span className="mt-0.5 block text-xs text-muted">{item.text}</span>
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Activité : jour, mois ou année */}
      <ActivityChart version={reloadKey} />

      {/* Présentations récentes et conseils */}
      <section id="recent" className="grid scroll-mt-24 gap-6 xl:grid-cols-3">
        <div className="min-w-0 xl:col-span-2">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 text-xl font-bold">
              <Clock className="h-5 w-5 text-primary" /> Recent presentations
            </h2>
            <div className="flex items-center gap-2">
              <div role="tablist" aria-label="Filter presentations" className="flex rounded-full border border-border bg-surface p-1 shadow-soft">
                {FILTERS.map((f) => {
                  const active = filter === f.key;
                  return (
                    <button
                      key={f.key}
                      role="tab"
                      aria-selected={active}
                      type="button"
                      onClick={() => go({ filter: f.key })}
                      className={cx(
                        "rounded-full px-3.5 py-1.5 text-sm font-semibold transition",
                        active ? "bg-primary/15 text-accent" : "text-muted hover:text-text",
                      )}
                    >
                      {f.label}
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                aria-label="Search presentations"
                aria-expanded={searchOpen}
                onClick={() => setSearchOpen((o) => !o)}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-surface text-muted shadow-soft transition hover:text-text"
              >
                <Search className="h-4 w-4" />
              </button>
            </div>
          </div>

          {searchOpen && (
            <input
              autoFocus
              type="search"
              value={q}
              onChange={(e) => go({ q: e.target.value })}
              placeholder="Search by title…"
              className="fade-up mb-4 h-10 w-full rounded-xl border border-border bg-surface px-4 text-sm focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/15"
            />
          )}

          {data === null && <p className="text-sm text-muted">Loading…</p>}

          {noDecks && (
            <EmptyState
              icon={<Plus className="h-6 w-6" />}
              title="No presentations yet"
              text="Upload a document or describe a topic, and SmartDeck AI will draft your first deck."
              action={<Link href="/create"><Button>Create a presentation</Button></Link>}
            />
          )}

          {data !== null && !noDecks && data.recent.length === 0 && (
            <p className="rounded-2xl border border-dashed border-border py-12 text-center text-sm text-muted">
              No presentations match this view.
            </p>
          )}

          <div className="grid gap-5 sm:grid-cols-2 min-[1400px]:grid-cols-3">
            {data?.recent.map((deck, i) => (
              <div key={deck.id} className="fade-up min-w-0" style={{ animationDelay: `${(i % 3) * 80}ms` }}>
                <RecentDeckTile
                  deck={deck}
                  tpl={tplOf(deck.template)}
                  onToggleFavorite={toggleFavorite}
                  onDuplicate={duplicate}
                  onDelete={setPendingDelete}
                />
              </div>
            ))}
          </div>
        </div>

        <div className="min-w-0">
          <InsightsPanel items={data?.insights ?? []} />
        </div>
      </section>

      <Modal open={pendingDelete !== null} onClose={() => setPendingDelete(null)} title="Delete presentation?">
        <p className="text-sm text-muted">
          “{pendingDelete?.title}” will be permanently removed. This cannot be undone.
        </p>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setPendingDelete(null)}>Cancel</Button>
          <Button variant="danger" onClick={confirmDelete}>Delete</Button>
        </div>
      </Modal>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={null}>
      <DashboardView />
    </Suspense>
  );
}
