import Link from "next/link";
import { ArrowRight, BarChart3, FileText, ListOrdered, Presentation } from "lucide-react";
import { Button } from "@/components/ui"; // module client : on n'appelle que les composants ici
import FaqSection from "@/components/FaqSection";
import FeatureGrid from "@/components/FeatureGrid";
import DemoVideo from "@/components/DemoVideo";
import Logo from "@/components/Logo";
import Pricing from "@/components/Pricing";
import SiteHeader from "@/components/SiteHeader";
import HeroSlides from "@/components/HeroSlides";
import TemplatesShowcase from "@/components/TemplatesShowcase";
import HowSteps from "@/components/HowSteps";

const TRUST = ["8 templates", "EN · FR · AR", "PPTX · PDF"];

const FLOW = [
  { icon: FileText, label: "Document" },
  { icon: BarChart3, label: "Analysis" },
  { icon: ListOrdered, label: "Outline" },
  { icon: Presentation, label: "Presentation" },
];

export default function LandingPage() {
  return (
    <div className="overflow-x-clip">
      <SiteHeader />

      {/* Héro : accroche courte et diapositives 3D animées */}
      <section className="relative isolate">
        <div className="blob -left-24 top-10 h-72 w-72 bg-primary/40" data-parallax="-0.08" />
        <div className="blob right-[-6rem] top-24 h-96 w-96 bg-rose/50" data-parallax="0.06" />
        <div className="blob left-1/3 top-80 h-64 w-64 bg-lime/40" data-parallax="-0.04" />

        <div className="container-app grid items-center gap-14 pb-20 pt-16 lg:grid-cols-[1fr_1.1fr] lg:pt-24">
          <div>
            <h1 className="rv display-xl" style={{ ["--d" as string]: "80ms" }}>
              Stop formatting slides. <span className="grad-text">Start presenting.</span>
            </h1>
            <p className="rv mt-6 max-w-lg text-lg text-muted" style={{ ["--d" as string]: "160ms" }}>
              Paste your notes. Get an editable deck, ready to present.
            </p>
            <div className="rv mt-8 flex flex-wrap gap-3" style={{ ["--d" as string]: "240ms" }}>
              <Link href="/signup"><Button size="lg">Create your presentation <ArrowRight className="h-4 w-4" /></Button></Link>
              <a href="#tour"><Button variant="outline" size="lg">Watch the tour</Button></a>
            </div>
            <ul className="rv mt-8 flex flex-wrap gap-2" style={{ ["--d" as string]: "320ms" }}>
              {TRUST.map((t) => (
                <li key={t} className="rounded-full border border-border bg-surface px-3 py-1 text-xs font-semibold text-muted">
                  {t}
                </li>
              ))}
            </ul>
          </div>

          <div className="relative mx-auto w-full max-w-2xl">
            <div className="rv" style={{ ["--d" as string]: "160ms" }}>
              <HeroSlides />
            </div>
            <ol className="rv mt-10 flex items-center justify-center gap-2" aria-label="From document to presentation" style={{ ["--d" as string]: "300ms" }}>
              {FLOW.map((f, i) => (
                <li key={f.label} className="flex items-center gap-2">
                  <span
                    className="float flex h-10 w-10 items-center justify-center rounded-xl bg-brand text-ink shadow-soft"
                    style={{ animationDelay: `${i * 0.5}s` }}
                    title={f.label}
                  >
                    <f.icon className="h-5 w-5" aria-hidden />
                    <span className="sr-only">{f.label}</span>
                  </span>
                  {i < FLOW.length - 1 && <span className="h-px w-6 bg-border" aria-hidden />}
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* Visite du produit : capsule vidéo réelle */}
      <section id="tour" className="container-app scroll-mt-24 py-20">
        <div className="rv mx-auto max-w-2xl text-center">
          <p className="eyebrow">Product tour</p>
          <h2 className="section-title mt-2">Watch a deck come together</h2>
          <p className="mt-4 text-muted">
            A 30-second recording of the real app with sample data, without audio: from a topic to an editable deck, ready to present.
          </p>
        </div>
        <div className="rv mx-auto mt-12 max-w-4xl">
          <DemoVideo />
        </div>
      </section>

      {/* Fonctionnalités : cartes interactives en bento */}
      <section id="features" className="container-app scroll-mt-24 py-20">
        <div className="rv text-center">
          <p className="eyebrow">Features</p>
          <h2 className="section-title mt-2">Everything from draft to <span className="grad-text">delivery</span></h2>
        </div>
        <div className="mt-12">
          <FeatureGrid />
        </div>
      </section>

      {/* Comment ça marche : quatre étapes animées */}
      <section id="how" className="container-app scroll-mt-24 py-20">
        <div className="rv text-center">
          <p className="eyebrow">How it works</p>
          <h2 className="section-title mt-2">From brief to presenter in four steps</h2>
        </div>
        <HowSteps />
      </section>

      {/* Modèles avec aperçu */}
      <section id="templates" className="container-app scroll-mt-24 py-20">
        <div className="rv mb-10 text-center">
          <p className="eyebrow">Templates</p>
          <h2 className="section-title mt-2">Start from a look you love</h2>
        </div>
        <TemplatesShowcase />
      </section>

      <Pricing />

      {/* FAQ */}
      <section id="faq" className="container-app scroll-mt-24 py-20">
        <div className="rv text-center">
          <p className="eyebrow">FAQ</p>
          <h2 className="section-title mt-2">Questions, answered plainly</h2>
        </div>
        <div className="rv mt-12">
          <FaqSection />
        </div>
      </section>

      {/* Appel final */}
      <section className="px-5 py-20">
        <div className="rv tilt mx-auto max-w-5xl overflow-hidden rounded-3xl bg-brand p-10 text-center text-ink shadow-lift md:p-16">
          <h2 className="section-title text-ink">Your next presentation starts here.</h2>
          <p className="mx-auto mt-4 max-w-xl text-ink/85">Create a free account and draft your first deck in minutes.</p>
          <Link href="/signup" className="mt-8 inline-block">
            <Button variant="outline" size="lg" className="border-white/40 bg-white text-text hover:bg-white/90">
              Get started free <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      </section>

      <footer className="border-t border-border py-10">
        <div className="container-app flex flex-col items-center justify-between gap-4 text-sm text-muted md:flex-row">
          <Logo />
          <p>© {new Date().getFullYear()} SmartDeck AI. All rights reserved.</p>
          <div className="flex flex-wrap justify-center gap-5">
            <a href="#how" className="hover:text-text">How it works</a>
            <a href="#pricing" className="hover:text-text">Pricing</a>
            <a href="#faq" className="hover:text-text">FAQ</a>
            <Link href="/login" className="hover:text-text">Log in</Link>
            <Link href="/signup" className="hover:text-text">Sign up</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
