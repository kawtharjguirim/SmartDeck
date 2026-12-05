import Link from "next/link";
import type { ReactNode } from "react";
import { Layers, Globe2, Download } from "lucide-react";
import Logo from "./Logo";

/** Mise en page commune aux pages d'authentification. */
export default function AuthShell({ title, subtitle, children, footer }: { title: string; subtitle: string; children: ReactNode; footer: ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <aside className="relative hidden overflow-hidden bg-brand p-12 text-ink lg:flex lg:flex-col lg:justify-between">
        <div className="blob -left-10 top-10 h-72 w-72 bg-white/30" />
        <div className="blob bottom-0 right-0 h-80 w-80 bg-lime/40" />
        <Link href="/" className="relative w-fit">
          <Logo className="text-ink" />
        </Link>
        <div className="relative max-w-md">
          <h2 className="text-4xl leading-tight text-ink">Presentations that write themselves, then wait for your touch.</h2>
          <ul className="mt-8 space-y-4 text-ink/85">
            <li className="flex items-center gap-3"><Layers className="h-5 w-5" /> Eight templates, from corporate to aurora</li>
            <li className="flex items-center gap-3"><Globe2 className="h-5 w-5" /> Content in French, English and Arabic</li>
            <li className="flex items-center gap-3"><Download className="h-5 w-5" /> Export to PowerPoint or PDF</li>
          </ul>
        </div>
        <p className="relative text-sm text-ink/70">SmartDeck AI</p>
      </aside>
      <main className="flex items-center justify-center p-6 md:p-12">
        <div className="w-full max-w-md">
          <Link href="/" className="mb-8 inline-block lg:hidden"><Logo /></Link>
          <h1 className="text-3xl">{title}</h1>
          <p className="mt-2 text-muted">{subtitle}</p>
          <div className="mt-8">{children}</div>
          <div className="mt-8 text-center text-sm text-muted">{footer}</div>
        </div>
      </main>
    </div>
  );
}
