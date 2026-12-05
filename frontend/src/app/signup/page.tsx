"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { Lock, Mail, User } from "lucide-react";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/lib/toast";
import AuthShell from "@/components/AuthShell";
import GoogleModal, { GoogleIcon } from "@/components/GoogleModal";
import { Button, Field, Input } from "@/components/ui";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default function SignupPage() {
  const { user, loading, signup, googleLogin } = useAuth();
  const router = useRouter();
  const toast = useToast();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [terms, setTerms] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [googleOpen, setGoogleOpen] = useState(false);

  useEffect(() => {
    if (!loading && user) router.replace("/dashboard");
  }, [user, loading, router]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    if (name.trim().length < 2) return setError("Please enter your name.");
    if (!EMAIL.test(email.trim())) return setError("Please enter a valid email address.");
    if (password.length < 8) return setError("Password must be at least 8 characters.");
    if (!terms) return setError("Please accept the terms to continue.");
    setBusy(true);
    try {
      await signup(name.trim(), email.trim(), password);
      toast("Account created. Let’s make your first deck!");
      router.push("/dashboard");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="Create your account"
      subtitle="Start generating presentations in under a minute."
      footer={<>Already have an account? <Link href="/login" className="font-semibold text-accent hover:underline">Log in</Link></>}
    >
      <form onSubmit={submit} className="space-y-5" noValidate>
        <Field label="Full name">
          <div className="relative">
            <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ada Lovelace" autoComplete="name" className="pl-10" />
          </div>
        </Field>
        <Field label="Email">
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" autoComplete="email" className="pl-10" />
          </div>
        </Field>
        <Field label="Password" hint="At least 8 characters.">
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" autoComplete="new-password" className="pl-10" />
          </div>
        </Field>
        <label className="flex cursor-pointer items-start gap-2.5 text-sm text-muted">
          <input type="checkbox" checked={terms} onChange={(e) => setTerms(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[rgb(var(--primary))]" />
          <span>I agree to the <a href="#" className="font-semibold text-accent hover:underline">Terms of Service</a> and <a href="#" className="font-semibold text-accent hover:underline">Privacy Policy</a>.</span>
        </label>
        {error && <p role="alert" className="rounded-xl bg-danger/10 px-4 py-2.5 text-sm text-danger">{error}</p>}
        <Button type="submit" className="w-full" disabled={busy}>{busy ? "Creating account…" : "Create account"}</Button>
      </form>

      <div className="my-6 flex items-center gap-3 text-xs uppercase tracking-widest text-muted">
        <span className="h-px flex-1 bg-border" /> or <span className="h-px flex-1 bg-border" />
      </div>
      <Button variant="outline" className="w-full" onClick={() => setGoogleOpen(true)}>
        <GoogleIcon className="h-4 w-4" /> Sign up with Google
      </Button>

      <GoogleModal
        open={googleOpen}
        onClose={() => setGoogleOpen(false)}
        onPick={async (n, mail) => {
          await googleLogin(n, mail);
          setGoogleOpen(false);
          router.push("/dashboard");
        }}
      />
    </AuthShell>
  );
}
