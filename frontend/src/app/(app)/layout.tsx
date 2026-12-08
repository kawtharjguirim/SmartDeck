"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { BarChart3, Bell, CheckCircle2, ChevronDown, FolderOpen, History, LayoutDashboard, LayoutTemplate, LogOut, Menu, Moon, Plus, Search, Settings, Sparkles, Sun, UserRound, X } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { timeAgo } from "@/lib/format";
import { useTheme } from "@/lib/theme";
import type { AppNotification } from "@/lib/types";
import Logo from "@/components/Logo";
import UpgradeCard from "@/components/UpgradeCard";
import { Button, Spinner, cx } from "@/components/ui";

const NAV = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/create", label: "New presentation", icon: Plus },
  { href: "/dashboard#recent", label: "My presentations", icon: FolderOpen },
  { href: "/templates", label: "Templates", icon: LayoutTemplate },
  { href: "/history", label: "History", icon: History },
  { href: "/dashboard#activity", label: "Analytics", icon: BarChart3 },
  { href: "/profile", label: "Profile", icon: UserRound },
  { href: "/settings", label: "Settings", icon: Settings },
];

const ICONS: Record<string, typeof Bell> = { bell: Bell, check: CheckCircle2, sparkles: Sparkles };

export default function AppLayout({ children }: { children: ReactNode }) {
  const { user, loading, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const router = useRouter();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [notes, setNotes] = useState<AppNotification[]>([]);
  const [search, setSearch] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);

  // Ctrl + K (ou Cmd + K) place le curseur dans la recherche, comme sur la maquette.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  useEffect(() => {
    if (user) api<AppNotification[]>("/me/notifications").then(setNotes).catch(() => undefined);
  }, [user]);

  useEffect(() => {
    setMenuOpen(false);
    setBellOpen(false);
  }, [pathname]);

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner />
      </div>
    );
  }

  const unread = notes.filter((n) => !n.read).length;

  const markAllRead = async () => {
    await api("/me/notifications/read-all", { method: "POST" }).catch(() => undefined);
    setNotes((list) => list.map((n) => ({ ...n, read: true })));
  };

  const signOut = async () => {
    await logout();
    router.replace("/");
  };

  const submitSearch = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const term = search.trim();
    router.push(term ? `/dashboard?q=${encodeURIComponent(term)}` : "/dashboard");
  };

  return (
    <div className="min-h-screen">
      {menuOpen && <div className="fixed inset-0 z-40 bg-black/30 lg:hidden" onClick={() => setMenuOpen(false)} />}

      <aside
        className={cx(
          "fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-border bg-surface p-4 transition-transform duration-300 lg:translate-x-0",
          menuOpen ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex items-center justify-between px-2 py-2">
          <Link href="/dashboard"><Logo /></Link>
          <button onClick={() => setMenuOpen(false)} aria-label="Close menu" className="rounded-lg p-1.5 text-muted lg:hidden">
            <X className="h-4 w-4" />
          </button>
        </div>
        <nav className="mt-8 flex flex-col gap-1">
          {NAV.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cx(
                  "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition",
                  active ? "bg-brand text-ink shadow-soft" : "text-muted hover:bg-surface-2 hover:text-text",
                )}
              >
                <item.icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto space-y-3">
          {pathname === "/create" ? (
            <>
              <UpgradeCard />
              <div className="flex items-center gap-3 rounded-2xl bg-surface-2 p-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand text-sm font-bold text-ink">
                  {user.name.split(" ").map((p) => p.charAt(0)).join("").slice(0, 2).toUpperCase()}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{user.name}</p>
                  <p className="truncate text-xs text-muted">{user.email}</p>
                </div>
              </div>
            </>
          ) : (
            <div className="rounded-2xl bg-surface-2 p-4">
              <p className="text-xs text-muted">Signed in as</p>
              <p className="truncate text-sm font-semibold">{user.name}</p>
              <p className="truncate text-xs text-muted">{user.email}</p>
            </div>
          )}
          <button onClick={signOut} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-muted hover:bg-surface-2 hover:text-danger">
            <LogOut className="h-4 w-4" /> Log out
          </button>
        </div>
      </aside>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 border-b border-border/70 bg-bg/80 backdrop-blur-md">
          <div className="flex h-16 items-center justify-between gap-3 px-4 md:px-8">
            <button onClick={() => setMenuOpen(true)} aria-label="Open menu" className="rounded-xl p-2 text-muted hover:bg-surface-2 lg:hidden">
              <Menu className="h-5 w-5" />
            </button>
            <form onSubmit={submitSearch} role="search" className="hidden min-w-0 flex-1 md:block md:max-w-xl">
              <label className="relative block">
                <span className="sr-only">Search your presentations</span>
                <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                <input
                  ref={searchRef}
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search your presentations..."
                  className="h-11 w-full rounded-2xl border border-border bg-surface pl-11 pr-24 text-sm text-text shadow-soft placeholder:text-muted/80 transition focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/15"
                />
                <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded-md border border-border bg-surface-2 px-2 py-0.5 text-[11px] font-semibold text-muted lg:block">
                  Ctrl + K
                </kbd>
              </label>
            </form>
            <div className="flex items-center gap-2">
              <Link href="/create" className="hidden sm:block">
                <Button size="sm"><Plus className="h-4 w-4" /> New deck</Button>
              </Link>
              <button onClick={toggle} aria-label={theme === "dark" ? "Light theme" : "Dark theme"} className="rounded-xl p-2 text-muted hover:bg-surface-2 hover:text-text">
                {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>
              <div className="relative">
                <button
                  onClick={() => setBellOpen((o) => !o)}
                  aria-label="Notifications"
                  className="relative rounded-xl p-2 text-muted hover:bg-surface-2 hover:text-text"
                >
                  <Bell className="h-4 w-4" />
                  {unread > 0 && <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-primary" />}
                </button>
                {bellOpen && (
                  <div className="fade-up absolute right-0 top-12 w-80 overflow-hidden rounded-2xl border border-border bg-surface shadow-lift">
                    <div className="flex items-center justify-between border-b border-border px-4 py-3">
                      <p className="font-semibold">Notifications</p>
                      {unread > 0 && (
                        <button onClick={markAllRead} className="text-xs font-semibold text-accent hover:underline">Mark all read</button>
                      )}
                    </div>
                    <ul className="max-h-80 overflow-auto">
                      {notes.length === 0 && <li className="p-4 text-sm text-muted">No notifications yet.</li>}
                      {notes.map((n) => {
                        const Icon = ICONS[n.icon] ?? Bell;
                        return (
                          <li key={n.id} className={cx("flex gap-3 px-4 py-3 text-sm", !n.read && "bg-primary/5")}>
                            <Icon className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                            <div>
                              <p>{n.text}</p>
                              <p className="text-xs text-muted">{timeAgo(n.created)}</p>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}
              </div>
              <Link href="/profile" aria-label="Profile" className="flex items-center gap-1 rounded-full py-0.5 pl-0.5 pr-1 text-muted transition hover:bg-surface-2">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand text-sm font-bold text-ink">
                  {user.name.charAt(0).toUpperCase()}
                </span>
                <ChevronDown className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </header>
        <main key={pathname} className="fade-up mx-auto max-w-7xl p-4 md:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
