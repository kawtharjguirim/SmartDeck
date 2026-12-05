"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";
import { Camera, Trash2 } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/lib/toast";
import type { User } from "@/lib/types";
import { Button, Card, Field, Input, Textarea } from "@/components/ui";

const MAX_AVATAR_BYTES = 300_000;

export default function ProfilePage() {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({
    name: user?.name ?? "",
    email: user?.email ?? "",
    role: user?.role ?? "",
    org: user?.org ?? "",
    bio: user?.bio ?? "",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [pw, setPw] = useState({ current: "", next: "", confirm: "" });

  if (!user) return null;

  const onAvatar = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) return toast("Please choose an image file", "error");
    if (file.size > MAX_AVATAR_BYTES) return toast("Image must be under 300 KB", "error");
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        setUser(await api<User>("/me", { method: "PATCH", json: { avatar: reader.result as string } }));
        toast("Photo updated");
      } catch (err) {
        toast(err instanceof Error ? err.message : "Upload failed", "error");
      }
    };
    reader.readAsDataURL(file);
  };

  const removeAvatar = async () => {
    setUser(await api<User>("/me", { method: "PATCH", json: { avatar: "" } }));
    toast("Photo removed");
  };

  const saveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    if (form.name.trim().length < 2) return setError("Name must be at least 2 characters.");
    setSaving(true);
    try {
      const updated = await api<User>("/me", { method: "PATCH", json: form });
      setUser(updated);
      toast("Profile saved");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save profile.");
    } finally {
      setSaving(false);
    }
  };

  const changePassword = async (e: FormEvent) => {
    e.preventDefault();
    if (pw.next.length < 8) return toast("New password must be at least 8 characters", "error");
    if (pw.next !== pw.confirm) return toast("Passwords do not match", "error");
    try {
      await api("/me/password", { method: "POST", json: { current: pw.current, new: pw.next } });
      setPw({ current: "", next: "", confirm: "" });
      toast("Password updated");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not update password", "error");
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div>
        <p className="text-sm text-muted">Account</p>
        <h1 className="mt-1 text-3xl md:text-4xl">Profile</h1>
      </div>

      <Card className="flex flex-col items-center gap-5 sm:flex-row">
        <div className="relative">
          {user.avatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={user.avatar} alt="" className="h-24 w-24 rounded-full object-cover shadow-lift" />
          ) : (
            <div className="flex h-24 w-24 items-center justify-center rounded-full bg-brand text-3xl font-bold text-ink shadow-lift">
              {user.name.charAt(0).toUpperCase()}
            </div>
          )}
          <label className="absolute -bottom-1 -right-1 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-border bg-surface shadow-soft hover:text-accent">
            <Camera className="h-4 w-4" />
            <span className="sr-only">Upload photo</span>
            <input type="file" accept="image/*" className="hidden" onChange={onAvatar} />
          </label>
        </div>
        <div className="flex-1 text-center sm:text-left">
          <p className="font-display text-xl font-bold">{user.name}</p>
          <p className="text-sm text-muted">{user.email}</p>
          <p className="mt-1 text-xs text-muted">
            Signed in with {user.provider === "google" ? "Google" : "email"} · PNG or JPG under 300 KB
          </p>
          {user.avatar && (
            <button onClick={removeAvatar} className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-danger hover:underline">
              <Trash2 className="h-3.5 w-3.5" /> Remove photo
            </button>
          )}
        </div>
      </Card>

      <Card>
        <form onSubmit={saveProfile} className="grid gap-5 md:grid-cols-2">
          <Field label="Full name">
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={80} />
          </Field>
          <Field label="Email">
            <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </Field>
          <Field label="Role">
            <Input value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} placeholder="Product manager" maxLength={80} />
          </Field>
          <Field label="Organization">
            <Input value={form.org} onChange={(e) => setForm({ ...form, org: e.target.value })} placeholder="Company or school" maxLength={80} />
          </Field>
          <div className="md:col-span-2">
            <Field label="Bio" hint={`${form.bio.length}/400`}>
              <Textarea rows={3} value={form.bio} maxLength={400} onChange={(e) => setForm({ ...form, bio: e.target.value })} />
            </Field>
          </div>
          {error && <p role="alert" className="text-sm text-danger md:col-span-2">{error}</p>}
          <div className="md:col-span-2 flex justify-end">
            <Button type="submit" disabled={saving}>{saving ? "Saving…" : "Save profile"}</Button>
          </div>
        </form>
      </Card>

      <Card>
        <h2 className="mb-5 text-lg">Change password</h2>
        <form onSubmit={changePassword} className="grid gap-5 md:grid-cols-3">
          <Field label="Current password">
            <Input type="password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} autoComplete="current-password" />
          </Field>
          <Field label="New password">
            <Input type="password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} autoComplete="new-password" />
          </Field>
          <Field label="Confirm">
            <Input type="password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} autoComplete="new-password" />
          </Field>
          <div className="md:col-span-3 flex justify-end">
            <Button type="submit" variant="outline" disabled={!pw.current || !pw.next}>Update password</Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
