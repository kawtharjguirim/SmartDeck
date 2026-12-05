"use client";

import { useEffect, useRef, useState } from "react";
import { LogOut, Monitor, Moon, Sun } from "lucide-react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useTheme } from "@/lib/theme";
import { useToast } from "@/lib/toast";
import type { Settings, Template, User } from "@/lib/types";
import GoogleModal, { GoogleIcon } from "@/components/GoogleModal";
import { Button, Card, Field, Select, Toggle, cx } from "@/components/ui";

const LANGS = [
  { value: "en", label: "English" },
  { value: "fr", label: "Français" },
  { value: "ar", label: "العربية" },
] as const;

export default function SettingsPage() {
  const { user, setUser, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const toast = useToast();
  const router = useRouter();
  const [templates, setTemplates] = useState<Template[]>([]);
  const [googleOpen, setGoogleOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    api<Template[]>("/templates").then(setTemplates).catch(() => undefined);
  }, []);

  if (!user) return null;
  const s = user.settings;

  const patch = async (changes: Partial<Settings>) => {
    const settings = await api<Settings>("/me/settings", { method: "PATCH", json: changes });
    setUser({ ...user, settings });
  };

  /** Pour le curseur : n'enregistre qu'une fois l'ajustement terminé (400 ms sans changement). */
  const patchDebounced = (changes: Partial<Settings>) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => patch(changes).catch(() => toast("Could not save", "error")), 400);
  };

  const connectGoogle = async (_name: string, email: string) => {
    const updated = await api<User>("/me/google/connect", { method: "POST", json: { email } });
    setUser(updated);
    setGoogleOpen(false);
    toast("Google account connected");
  };

  const disconnectGoogle = async () => {
    setUser(await api<User>("/me/google/disconnect", { method: "POST" }));
    toast("Google account disconnected");
  };

  const notifications: { key: "n_email" | "n_weekly" | "n_updates" | "n_sound"; label: string; text: string }[] = [
    { key: "n_email", label: "Email notifications", text: "When a presentation is generated or exported." },
    { key: "n_weekly", label: "Weekly digest", text: "A summary of your activity every Monday." },
    { key: "n_updates", label: "Product updates", text: "New templates and features." },
    { key: "n_sound", label: "Sound effects", text: "A short sound when generation finishes." },
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div>
        <p className="text-sm text-muted">Preferences</p>
        <h1 className="mt-1 text-3xl md:text-4xl">Settings</h1>
      </div>

      <Card className="space-y-4">
        <h2 className="text-lg">Appearance</h2>
        <div className="grid grid-cols-2 gap-3">
          {[
            { value: "light" as const, label: "Light", icon: Sun },
            { value: "dark" as const, label: "Dark", icon: Moon },
          ].map((opt) => (
            <button
              key={opt.value}
              onClick={() => setTheme(opt.value)}
              aria-pressed={theme === opt.value}
              className={cx(
                "flex items-center gap-3 rounded-xl border-2 p-4 text-left transition",
                theme === opt.value ? "border-primary bg-primary/5" : "border-border hover:border-primary/40",
              )}
            >
              <opt.icon className="h-5 w-5 text-accent" />
              <span className="font-semibold">{opt.label}</span>
            </button>
          ))}
        </div>
        <p className="flex items-center gap-2 text-xs text-muted"><Monitor className="h-3.5 w-3.5" /> Your choice is saved in this browser.</p>
      </Card>

      <Card className="grid gap-5 md:grid-cols-3">
        <h2 className="text-lg md:col-span-3">Defaults for new presentations</h2>
        <Field label="Language">
          <Select defaultValue={s.defLang} onChange={(e) => patch({ defLang: e.target.value as Settings["defLang"] })}>
            {LANGS.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
          </Select>
        </Field>
        <Field label="Template">
          <Select defaultValue={s.defTpl} onChange={(e) => patch({ defTpl: e.target.value })}>
            {templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </Select>
        </Field>
        <Field label={`Slides: ${s.defSlides}`}>
          <input
            type="range"
            min={5}
            max={30}
            defaultValue={s.defSlides}
            onChange={(e) => patchDebounced({ defSlides: Number(e.target.value) })}
            className="mt-3 w-full accent-[rgb(var(--primary))]"
            aria-label="Default number of slides"
          />
        </Field>
      </Card>

      <Card className="space-y-1">
        <h2 className="mb-3 text-lg">Notifications</h2>
        {notifications.map((n) => (
          <div key={n.key} className="flex items-center justify-between gap-4 border-b border-border py-4 last:border-0">
            <div>
              <p className="font-semibold">{n.label}</p>
              <p className="text-sm text-muted">{n.text}</p>
            </div>
            <Toggle label={n.label} checked={s[n.key]} onChange={(v) => patch({ [n.key]: v } as Partial<Settings>)} />
          </div>
        ))}
      </Card>

      <Card className="space-y-4">
        <h2 className="text-lg">Connected accounts</h2>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface-2"><GoogleIcon /></div>
            <div>
              <p className="font-semibold">Google</p>
              <p className="text-sm text-muted">{user.googleConnected ? user.googleEmail : "Not connected"}</p>
            </div>
          </div>
          {user.googleConnected ? (
            <Button variant="outline" size="sm" onClick={disconnectGoogle}>Disconnect</Button>
          ) : (
            <Button variant="outline" size="sm" onClick={() => setGoogleOpen(true)}>Connect Google</Button>
          )}
        </div>
      </Card>

      <Card className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="font-semibold">Sign out</p>
          <p className="text-sm text-muted">You will need to log in again on this device.</p>
        </div>
        <Button
          variant="outline"
          onClick={async () => {
            await logout();
            router.replace("/");
          }}
        >
          <LogOut className="h-4 w-4" /> Sign out
        </Button>
      </Card>

      <GoogleModal open={googleOpen} onClose={() => setGoogleOpen(false)} onPick={connectGoogle} />
    </div>
  );
}
