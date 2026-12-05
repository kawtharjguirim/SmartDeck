"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { AlertTriangle, ArrowRight, CheckCircle2, Eye, EyeOff, Loader2, Lock, Mail, Sparkles } from "lucide-react";
import { api, ApiError, API_URL } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/lib/toast";
import AuthShell from "@/components/AuthShell";
import GoogleModal, { GoogleIcon } from "@/components/GoogleModal";
import { Button, Field, Input, cx } from "@/components/ui";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Messages des retours d'erreur de Google (paramètre ?error= renvoyé par le backend). */
const GOOGLE_ERRORS: Record<string, string> = {
  google_demo_only: "Google sign-in is in demo mode on this server. Use the demo picker or your email.",
  google_cancelled: "Google sign-in was cancelled. You can try again or use your email.",
  google_expired: "This Google sign-in link has expired. Please try again.",
  google_invalid: "This sign-in did not start in this browser. Please start again from this page.",
  google_failed: "Google sign-in failed. Please try again.",
};

export default function LoginPage() {
  const { user, loading, login, googleLogin, exchangeGoogleTicket } = useAuth();
  const router = useRouter();
  const toast = useToast();

  const [email, setEmail] = useState("");
  const [emailTouched, setEmailTouched] = useState(false);
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [capsOn, setCapsOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");
  const [errorKey, setErrorKey] = useState(0); // change à chaque erreur : rejoue la secousse
  const [forgotMessage, setForgotMessage] = useState("");
  const [googleEnabled, setGoogleEnabled] = useState<boolean | null>(null);
  const [redirecting, setRedirecting] = useState(false);
  const [googleOpen, setGoogleOpen] = useState(false);
  const handledReturn = useRef(false);

  const emailValid = EMAIL.test(email.trim());
  const emailInvalid = emailTouched && email.trim() !== "" && !emailValid;

  useEffect(() => {
    if (!loading && user) router.replace("/dashboard");
  }, [user, loading, router]);

  // Savoir si la connexion Google réelle est configurée sur le serveur.
  useEffect(() => {
    api<{ enabled: boolean }>("/auth/google/config")
      .then((r) => setGoogleEnabled(r.enabled))
      .catch(() => setGoogleEnabled(false));
  }, []);

  // Retour de Google : ticket à échanger, ou erreur à afficher. Exécuté une seule fois.
  useEffect(() => {
    if (handledReturn.current) return;
    handledReturn.current = true;
    const params = new URLSearchParams(window.location.search);
    const reason = params.get("error");
    const ticket = params.get("google_ticket");
    if (!reason && !ticket) return;
    window.history.replaceState(null, "", "/login");
    if (reason) {
      setError(GOOGLE_ERRORS[reason] ?? "Sign-in failed. Please try again.");
      setErrorKey((k) => k + 1);
    }
    if (ticket) {
      setBusy(true);
      exchangeGoogleTicket(ticket)
        .then(() => {
          setSuccess(true);
          toast("Signed in with Google");
          router.replace("/dashboard");
        })
        .catch((err: unknown) => {
          setError(err instanceof Error ? err.message : "Sign-in failed. Please try again.");
          setErrorKey((k) => k + 1);
          setBusy(false);
        });
    }
  }, [exchangeGoogleTicket, router, toast]);

  const fail = (message: string) => {
    setError(message);
    setErrorKey((k) => k + 1);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError("");
    setEmailTouched(true);
    if (!emailValid) return fail("Enter a valid email address.");
    if (!password) return fail("Enter your password.");
    setBusy(true);
    try {
      await login(email.trim(), password, remember);
      setSuccess(true);
      toast("Welcome back!");
      router.push("/dashboard");
    } catch (err) {
      fail(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
      setBusy(false);
    }
  };

  const forgot = async () => {
    setForgotMessage("");
    if (!emailValid) {
      setEmailTouched(true);
      return fail("Enter your email address first.");
    }
    try {
      const res = await api<{ message: string }>("/auth/forgot", { method: "POST", json: { email: email.trim() } });
      setForgotMessage(res.message);
    } catch (err) {
      fail(err instanceof Error ? err.message : "Request failed.");
    }
  };

  const continueWithGoogle = () => {
    if (googleEnabled) {
      // Vrai flux : redirection vers Google, puis retour sur /login avec un ticket.
      setRedirecting(true);
      window.location.href = `${API_URL}/auth/google/start`;
      return;
    }
    setGoogleOpen(true);
  };

  const fillDemo = () => {
    setEmail("demo@smartdeck.ai");
    setPassword("password123");
    setEmailTouched(true);
    setError("");
    toast("Demo account filled in");
  };

  const trackCaps = (e: KeyboardEvent<HTMLInputElement>) => setCapsOn(e.getModifierState("CapsLock"));

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Log in to continue to your presentations."
      footer={<>New to SmartDeck AI? <Link href="/signup" className="font-semibold text-accent hover:underline">Create an account</Link></>}
    >
      <form onSubmit={submit} className="space-y-5" noValidate>
        <Field label="Email">
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onBlur={() => setEmailTouched(true)}
              placeholder="you@company.com"
              autoComplete="email"
              aria-invalid={emailInvalid || undefined}
              aria-describedby="login-email-hint"
              className={cx("pl-10 pr-10", emailInvalid && "ring-4 ring-danger/20")}
            />
            {emailValid && (
              <CheckCircle2 role="img" aria-label="Valid email" className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-success" />
            )}
          </div>
          <span id="login-email-hint" className={cx("mt-1.5 block text-xs", emailInvalid ? "text-danger" : "sr-only")}>
            Enter an address like name@company.com.
          </span>
        </Field>

        <Field label="Password">
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
            <Input
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={trackCaps}
              onKeyUp={trackCaps}
              onBlur={() => setCapsOn(false)}
              placeholder="••••••••"
              autoComplete="current-password"
              className="pl-10 pr-10"
            />
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted transition hover:text-text"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {capsOn && (
            <span role="status" className="mt-1.5 flex items-center gap-1.5 text-xs text-muted">
              <AlertTriangle className="h-3.5 w-3.5 text-warn" aria-hidden /> Caps Lock is on
            </span>
          )}
        </Field>

        <div className="flex items-center justify-between text-sm">
          <label className="flex cursor-pointer items-center gap-2 text-muted">
            <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="h-4 w-4 accent-[rgb(var(--primary))]" />
            Remember me
          </label>
          <button type="button" onClick={forgot} className="font-semibold text-accent hover:underline">Forgot password?</button>
        </div>

        {forgotMessage && (
          <p role="status" className="rounded-xl bg-surface-2 px-4 py-2.5 text-sm text-muted">{forgotMessage}</p>
        )}
        {error && (
          <p key={errorKey} role="alert" className="shake rounded-xl bg-danger/10 px-4 py-2.5 text-sm text-danger">
            {error}
          </p>
        )}

        <Button type="submit" className="w-full" disabled={busy}>
          {success ? (
            <><CheckCircle2 className="h-4 w-4" aria-hidden /> Welcome back</>
          ) : busy ? (
            <><Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Logging in…</>
          ) : (
            <>Log in <ArrowRight className="h-4 w-4" aria-hidden /></>
          )}
        </Button>
      </form>

      <div className="my-6 flex items-center gap-3 text-xs uppercase tracking-widest text-muted">
        <span className="h-px flex-1 bg-border" /> or <span className="h-px flex-1 bg-border" />
      </div>

      <Button variant="outline" className="w-full" onClick={continueWithGoogle} disabled={googleEnabled === null || redirecting}>
        {redirecting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <GoogleIcon className="h-4 w-4" />}
        {redirecting ? "Opening Google…" : "Continue with Google"}
        {googleEnabled === false && !redirecting && (
          <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-muted">Demo</span>
        )}
      </Button>
      <p className="mt-3 text-center text-xs text-muted">
        {googleEnabled === false
          ? "Demo mode: Google sign-in is not configured on this server."
          : "You will choose your Google account on Google’s secure page."}
      </p>

      <button type="button" onClick={fillDemo} className="mx-auto mt-5 flex items-center gap-1.5 text-xs font-semibold text-muted transition hover:text-text">
        <Sparkles className="h-3.5 w-3.5" aria-hidden /> Fill in the demo account
      </button>

      <GoogleModal
        open={googleOpen}
        onClose={() => setGoogleOpen(false)}
        onPick={async (name, mail) => {
          await googleLogin(name, mail);
          setGoogleOpen(false);
          toast("Signed in with Google");
          router.push("/dashboard");
        }}
      />
    </AuthShell>
  );
}
