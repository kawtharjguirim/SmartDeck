"use client";

import { useRouter } from "next/navigation";
import TemplatesShowcase from "@/components/TemplatesShowcase";

export default function TemplatesPage() {
  const router = useRouter();
  return (
    <div className="space-y-8">
      <div>
        <p className="text-sm text-muted">Gallery</p>
        <h1 className="mt-1 text-3xl md:text-4xl">Templates</h1>
        <p className="mt-2 max-w-2xl text-muted">Pick a look, then generate a deck that uses it.</p>
      </div>
      <TemplatesShowcase onPick={(t) => router.push(`/create?template=${t.id}`)} />
    </div>
  );
}
