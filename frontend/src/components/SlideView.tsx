import type { CSSProperties, ReactNode } from "react";
import type { Slide, Template } from "@/lib/types";

/**
 * Rendu d'une slide. Les tailles sont exprimées en cqw (fraction de la largeur du conteneur),
 * donc la slide reste proportionnelle en vignette, en éditeur ou en plein écran.
 */
interface Props {
  slide: Slide;
  tpl: Template;
  deckTitle?: string;
  index?: number;
  total?: number;
}

const hex = (c: string) => (c.startsWith("#") ? c : `#${c}`);

function fontOf(tpl: Template): string {
  if (tpl.font === "serif") return "Georgia, serif";
  if (tpl.font === "inter") return "Inter, system-ui, sans-serif";
  return "'Plus Jakarta Sans', Inter, sans-serif";
}

function Decor({ tpl }: { tpl: Template }) {
  if (tpl.deco === "blobs")
    return (
      <>
        <span className="absolute -right-[10%] -top-[20%] h-[70%] w-[55%] rounded-full opacity-40 blur-2xl" style={{ background: tpl.ac }} />
        <span className="absolute -bottom-[25%] -left-[10%] h-[60%] w-[45%] rounded-full opacity-30 blur-2xl" style={{ background: tpl.ac2 }} />
      </>
    );
  if (tpl.deco === "corner")
    return <span className="absolute right-0 top-0 h-[28%] w-[22%]" style={{ background: tpl.ac, clipPath: "polygon(100% 0, 0 0, 100% 100%)" }} />;
  if (tpl.deco === "frame")
    return <span className="absolute inset-[3%] border" style={{ borderColor: tpl.ac, opacity: 0.5 }} />;
  if (tpl.deco === "dots")
    return (
      <span
        className="absolute inset-0 opacity-[0.12]"
        style={{ backgroundImage: `radial-gradient(${tpl.ac} 1.2px, transparent 1.4px)`, backgroundSize: "5% 7%" }}
      />
    );
  if (tpl.deco === "stripe")
    return (
      <span className="absolute inset-x-0 top-0 h-[1.4%]" style={{ background: `linear-gradient(90deg, ${tpl.ac}, ${tpl.ac2})` }} />
    );
  if (tpl.deco === "grid")
    return (
      <span
        className="absolute inset-0 opacity-[0.08]"
        style={{
          backgroundImage: `linear-gradient(${tpl.fg} 1px, transparent 1px), linear-gradient(90deg, ${tpl.fg} 1px, transparent 1px)`,
          backgroundSize: "6% 6%",
        }}
      />
    );
  return <span className="absolute left-0 top-0 h-full w-[1.2%]" style={{ background: tpl.ac }} />;
}

function Accent({ tpl, margin }: { tpl: Template; margin: string }) {
  return <div style={{ width: "7cqw", height: "0.5cqw", background: tpl.ac, borderRadius: "1cqw", margin }} />;
}

function Bullets({ items, tpl, size = "2.3cqw" }: { items: string[]; tpl: Template; size?: string }) {
  return (
    <ul style={{ display: "flex", flexDirection: "column", gap: "1.6cqw" }}>
      {items.map((item, i) => (
        <li key={i} style={{ display: "flex", gap: "1.6cqw", fontSize: size, lineHeight: 1.45 }}>
          <span style={{ marginTop: "0.9cqw", width: "0.9cqw", height: "0.9cqw", flexShrink: 0, borderRadius: "50%", background: tpl.ac }} />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

function Chart({ slide, tpl }: { slide: Slide; tpl: Template }) {
  const values = slide.chart?.values ?? [];
  const labels = slide.chart?.labels ?? [];
  const max = Math.max(1, ...values);
  return (
    <div style={{ display: "flex", flex: 1, gap: "4cqw", minHeight: 0 }}>
      <div style={{ flex: 1.6, minWidth: 0 }}>
        <div style={{ height: "31cqw", display: "flex", alignItems: "flex-end", gap: "2cqw", borderBottom: `1px solid ${tpl.mu}55` }}>
          {values.map((v, i) => (
            <div key={i} style={{ flex: 1, height: "100%", display: "flex", flexDirection: "column", justifyContent: "flex-end", alignItems: "center", gap: "1cqw" }}>
              <span style={{ fontSize: "1.6cqw", color: tpl.mu }}>{v}</span>
              <div
                className="bar-grow"
                style={{
                  width: "100%",
                  height: `${(v / max) * 70}%`,
                  borderRadius: "1cqw 1cqw 0 0",
                  background: `linear-gradient(180deg, ${tpl.ac}, ${tpl.ac2})`,
                  animationDelay: `${i * 90}ms`,
                }}
              />
              <span style={{ fontSize: "1.5cqw", color: tpl.mu }}>{labels[i]}</span>
            </div>
          ))}
        </div>
      </div>
      <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", justifyContent: "center" }}>
        <Bullets items={slide.bullets ?? []} tpl={tpl} size="2cqw" />
      </div>
    </div>
  );
}

function Header({ slide, tpl }: { slide: Slide; tpl: Template }) {
  return (
    <>
      <h2 style={{ fontSize: "4.2cqw", fontWeight: 800, lineHeight: 1.15 }}>{slide.title}</h2>
      <Accent tpl={tpl} margin="2cqw 0 3.5cqw" />
    </>
  );
}

function Body({ slide, tpl }: { slide: Slide; tpl: Template }): ReactNode {
  switch (slide.type) {
    case "agenda":
      return (
        <div style={{ flex: 1, display: "grid", gridTemplateColumns: "1fr 1fr", alignContent: "center", columnGap: "5cqw", rowGap: "3cqw" }}>
          {(slide.bullets ?? []).map((b, i) => (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: "2cqw" }}>
              <span style={{ fontSize: "2.6cqw", fontWeight: 800, color: tpl.ac }}>{String(i + 1).padStart(2, "0")}</span>
              <span style={{ fontSize: "2.2cqw", fontWeight: 600 }}>{b}</span>
            </div>
          ))}
        </div>
      );
    case "chart":
      return <Chart slide={slide} tpl={tpl} />;
    case "twocol":
      return (
        <div style={{ flex: 1, display: "grid", gridTemplateColumns: "1fr 1fr", gap: "3cqw", minHeight: 0 }}>
          {[slide.left, slide.right].map(
            (col, i) =>
              col && (
                <div key={i} style={{ borderRadius: "2cqw", padding: "3cqw", border: `1px solid ${tpl.ac}66`, background: `${tpl.ac}14` }}>
                  <h3 style={{ fontSize: "2.6cqw", fontWeight: 800, color: tpl.ac, marginBottom: "2cqw" }}>{col.h}</h3>
                  <Bullets items={col.items} tpl={tpl} size="2cqw" />
                </div>
              ),
          )}
        </div>
      );
    case "process":
      return (
        <div style={{ flex: 1, display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "1.5cqw" }}>
          {(slide.steps ?? []).map((st, i) => (
            <div key={i} style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" }}>
              <div style={{ width: "5.5cqw", height: "5.5cqw", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "2cqw", fontWeight: 700, background: tpl.ac, color: hex(tpl.solid) }}>
                {i + 1}
              </div>
              <h4 style={{ marginTop: "2cqw", fontSize: "2.1cqw", fontWeight: 700 }}>{st.t}</h4>
              <p style={{ marginTop: "1cqw", fontSize: "1.7cqw", color: tpl.mu, lineHeight: 1.4 }}>{st.d}</p>
            </div>
          ))}
        </div>
      );
    case "stats":
      return (
        <div style={{ flex: 1, display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "3cqw", alignItems: "center" }}>
          {(slide.stats ?? []).map((st, i) => (
            <div key={i} style={{ display: "flex", flexDirection: "column", justifyContent: "center", borderRadius: "2cqw", padding: "3cqw", border: `1px solid ${tpl.ac}66`, background: `${tpl.ac}14` }}>
              <span style={{ fontSize: "5.6cqw", fontWeight: 800, color: tpl.ac }}>{st.v}</span>
              <span style={{ fontSize: "1.9cqw", color: tpl.mu, marginTop: "1cqw" }}>{st.l}</span>
            </div>
          ))}
        </div>
      );
    default:
      return (
        <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center" }}>
          <Bullets items={slide.bullets ?? []} tpl={tpl} size="2.6cqw" />
        </div>
      );
  }
}

export default function SlideView({ slide, tpl, deckTitle = "", index, total }: Props) {
  const cover = slide.type === "title" || slide.type === "closing";

  let content: ReactNode;
  if (slide.type === "title") {
    content = (
      <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center" }}>
        {slide.kicker && (
          <p style={{ fontSize: "1.7cqw", fontWeight: 700, letterSpacing: "0.2cqw", textTransform: "uppercase", color: tpl.ac }}>{slide.kicker}</p>
        )}
        <h1 style={{ marginTop: "2cqw", fontSize: "6.8cqw", fontWeight: 800, lineHeight: 1.08, maxWidth: "85%" }}>{slide.title}</h1>
        <Accent tpl={tpl} margin="3.5cqw 0" />
        {slide.subtitle && <p style={{ fontSize: "2.4cqw", color: tpl.mu }}>{slide.subtitle}</p>}
      </div>
    );
  } else if (slide.type === "closing") {
    content = (
      <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center" }}>
        <h1 style={{ fontSize: "7cqw", fontWeight: 800 }}>{slide.title}</h1>
        <div style={{ width: "8cqw", height: "0.6cqw", background: tpl.ac, borderRadius: "1cqw", margin: "3cqw 0" }} />
        <p style={{ fontSize: "2.4cqw", color: tpl.mu }}>{slide.subtitle}</p>
      </div>
    );
  } else if (slide.type === "quote") {
    content = (
      <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center" }}>
        <p style={{ fontSize: "1.8cqw", fontWeight: 700, letterSpacing: "0.2cqw", textTransform: "uppercase", color: tpl.ac }}>{slide.title}</p>
        <p style={{ marginTop: "3cqw", maxWidth: "80%", fontSize: "4cqw", fontWeight: 700, fontStyle: "italic", lineHeight: 1.3 }}>“{slide.quote}”</p>
        <p style={{ marginTop: "3cqw", fontSize: "2cqw", color: tpl.mu }}>— {slide.author}</p>
      </div>
    );
  } else {
    content = (
      <>
        <Header slide={slide} tpl={tpl} />
        <Body slide={slide} tpl={tpl} />
      </>
    );
  }

  const root: CSSProperties = {
    background: tpl.bg,
    color: tpl.fg,
    fontFamily: fontOf(tpl),
    containerType: "inline-size",
  };

  return (
    <div className="relative h-full w-full overflow-hidden" dir="auto" style={root}>
      <Decor tpl={tpl} />
      <div className="relative flex h-full flex-col" style={{ padding: "5.5cqw 6cqw 7cqw" }}>
        {content}
      </div>
      {!cover && (
        <div className="absolute inset-x-[6cqw] bottom-[2.4cqw] flex justify-between" style={{ fontSize: "1.5cqw", color: tpl.mu }}>
          <span className="truncate">{deckTitle}</span>
          {index !== undefined && total ? <span>{index + 1} / {total}</span> : null}
        </div>
      )}
    </div>
  );
}
