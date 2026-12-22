"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useReducedMotion } from "./Motion";

/**
 * The parts of the front door that move with the reader: a video behind the hero, things that
 * drift at a different speed from the page, a line that draws itself as you scroll, a slider you
 * drag, and a demo that types. Everything here stops for a viewer who asked for less motion, and
 * nothing runs while it is off screen.
 */

const QUERY = "(prefers-reduced-motion: reduce)";
const still = () => typeof window !== "undefined" && window.matchMedia(QUERY).matches;

/** Runs `fn` while the element is on screen; the cleanup it returns runs when it leaves. */
function useOnScreen<T extends HTMLElement>(ref: React.RefObject<T | null>, fn: () => void | (() => void), threshold = 0.2) {
  const fnRef = useRef(fn);
  useEffect(() => { fnRef.current = fn; });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let stop: void | (() => void);
    const io = new IntersectionObserver((entries) => {
      const on = entries.some((e) => e.isIntersecting);
      if (on && !stop) stop = fnRef.current() || (() => {});
      if (!on && stop) { stop(); stop = undefined; }
    }, { threshold });
    io.observe(el);
    return () => { io.disconnect(); if (stop) stop(); };
  }, [ref, threshold]);
}

/** A quiet video behind the hero. Loads only on screen, never for a viewer who asked for calm. */
export function HeroVideo({ src, poster }: { src: string; poster?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const calm = useReducedMotion();
  useOnScreen(ref, () => {
    const v = ref.current;
    if (!v) return;
    v.play().catch(() => {});
    return () => v.pause();
  }, 0.05);
  if (calm) return null;
  return (
    <div className="hero-video" aria-hidden>
      <video ref={ref} src={src} poster={poster} muted loop playsInline preload="metadata" />
      <span className="veil" />
    </div>
  );
}

/** Moves a little slower or faster than the page, so the hero has depth. `speed` 0 is pinned to the page. */
export function Parallax({ children, speed = 0.12, className = "" }: { children: ReactNode; speed?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useOnScreen(ref, () => {
    const el = ref.current;
    if (!el || still()) return;
    let raf = 0;
    const tick = () => {
      const r = el.getBoundingClientRect();
      const mid = r.top + r.height / 2 - window.innerHeight / 2;
      el.style.transform = `translate3d(0, ${(-mid * speed).toFixed(1)}px, 0)`;
      raf = 0;
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(tick); };
    tick();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => { window.removeEventListener("scroll", onScroll); window.removeEventListener("resize", onScroll); cancelAnimationFrame(raf); el.style.transform = ""; };
  }, 0);
  return <div ref={ref} className={`parallax ${className}`.trim()}>{children}</div>;
}

/** A heading whose words arrive one after another the first time it is seen. */
export function Words({ text, className = "" }: { text: string; className?: string }) {
  return (
    <span className={`words ${className}`.trim()}>
      {text.split(" ").map((w, i) => (
        <span key={i} className="w" style={{ transitionDelay: `${i * 60}ms` }}>{w}&nbsp;</span>
      ))}
    </span>
  );
}

/**
 * The journey, drawn as you scroll: the pile on your desk, through Snaben, into your online shop.
 * The line fills with the page; little sheets travel along it while it is on screen; each stop
 * opens a one-line explanation when you point at it or tap it.
 */
const STOPS = [
  { id: "pile", title: "The pile on your desk", text: "Invoices, order forms and photos, however your suppliers send them.", icon: "📄" },
  { id: "read", title: "Snaben reads it", text: "Every line becomes a product, matched to what you already sell, priced and tagged your way.", icon: "✨" },
  { id: "check", title: "You check it", text: "One table, every change listed. Fix anything in a click. Nothing moves until you say so.", icon: "👀" },
  { id: "shop", title: "Your online shop", text: "Download the Shopify file and import it. Done.", icon: "🛍️" },
];
export function Pipeline() {
  const ref = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(0);
  const [open, setOpen] = useState(1);
  const [live, setLive] = useState(false);
  useOnScreen(ref, () => {
    const el = ref.current;
    if (!el) return;
    setLive(true);
    if (still()) { setProgress(1); return () => setLive(false); }
    let raf = 0;
    const tick = () => {
      const r = el.getBoundingClientRect();
      const span = window.innerHeight * 0.9;
      const p = Math.min(1, Math.max(0, (window.innerHeight * 0.85 - r.top) / span));
      setProgress(p);
      raf = 0;
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(tick); };
    tick();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { window.removeEventListener("scroll", onScroll); cancelAnimationFrame(raf); setLive(false); };
  }, 0.05);
  const reached = Math.min(STOPS.length - 1, Math.floor(progress * STOPS.length));
  return (
    <div ref={ref} className={`pipe ${live ? "live" : ""}`} style={{ "--p": progress } as React.CSSProperties}>
      <div className="pipe-line" aria-hidden>
        <svg viewBox="0 0 1000 60" preserveAspectRatio="none">
          <path className="rail" d="M20 30 C 200 30, 240 30, 340 30 S 580 30, 660 30 S 900 30, 980 30" />
          <path className="ink" d="M20 30 C 200 30, 240 30, 340 30 S 580 30, 660 30 S 900 30, 980 30" pathLength={1} />
        </svg>
        <span className="sheet s1" /><span className="sheet s2" /><span className="sheet s3" />
      </div>
      <ol className="pipe-stops">
        {STOPS.map((s, i) => (
          <li key={s.id} className={`${i <= reached ? "lit" : ""} ${open === i ? "open" : ""}`} onMouseEnter={() => setOpen(i)} onFocus={() => setOpen(i)} onClick={() => setOpen(i)} tabIndex={0}>
            <span className="dot" aria-hidden><span>{s.icon}</span></span>
            <b>{s.title}</b>
            <p>{s.text}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}

/**
 * Before and after: a photographed order form on the left, the clean table Snaben makes of it on
 * the right, and a handle you drag between them. Works with a mouse, a finger or the arrow keys.
 */
export function Compare() {
  const ref = useRef<HTMLDivElement>(null);
  const [x, setX] = useState(46);
  const [held, setHeld] = useState(false);
  const [nudged, setNudged] = useState(false);
  const setFromEvent = (clientX: number) => {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    setX(Math.min(96, Math.max(4, ((clientX - r.left) / r.width) * 100)));
  };
  useOnScreen(ref, () => {
    // Nudge the handle once so a reader knows it moves.
    if (still() || nudged) return;
    const t = setTimeout(() => { setX(60); setTimeout(() => { setX(46); setNudged(true); }, 700); }, 900);
    return () => clearTimeout(t);
  }, 0.5);
  return (
    <div
      ref={ref}
      className={`compare ${held ? "held" : ""}`}
      style={{ "--x": `${x}%` } as React.CSSProperties}
      onPointerDown={(e) => { setHeld(true); setNudged(true); (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); setFromEvent(e.clientX); }}
      onPointerMove={(e) => { if (held) setFromEvent(e.clientX); }}
      onPointerUp={() => setHeld(false)}
      onPointerCancel={() => setHeld(false)}
    >
      <div className="after" aria-label="The table Snaben made">
        <div className="tbl">
          <div className="tr th"><span>Product</span><span>Colour</span><span>Qty</span><span>Cost</span></div>
          <div className="tr"><span>Merino Crew Sweater</span><span>Charcoal</span><span>6</span><span>$58.00</span></div>
          <div className="tr"><span>Trail Runner 2</span><span>Slate</span><span>4</span><span>$74.00</span></div>
          <div className="tr"><span>Daypack 22L</span><span>Navy</span><span>5</span><span>$52.00</span></div>
          <div className="tr note"><span>Note from the margin: 20% off this order</span></div>
        </div>
        <span className="tag">After: a table you can check</span>
      </div>
      <div className="before" aria-label="The photographed order form">
        <div className="paper">
          <i /><i /><i /><i /><i />
          <span className="pen a">×6</span>
          <span className="pen b">-20%</span>
          <span className="pen c">navy!</span>
          <span className="coffee" />
        </div>
        <span className="tag">Before: the rep&rsquo;s order form</span>
      </div>
      <div className="handle" role="slider" aria-label="Drag to compare before and after" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(x)} tabIndex={0}
        onKeyDown={(e) => { if (e.key === "ArrowLeft") setX((v) => Math.max(4, v - 4)); if (e.key === "ArrowRight") setX((v) => Math.min(96, v + 4)); }}>
        <span className="grip" aria-hidden>⇔</span>
      </div>
    </div>
  );
}

/**
 * Say it in plain words: a sentence types itself, Snaben answers, and the prices in the little
 * table change with a flash on each cell that moved. Loops through three everyday changes while
 * it is on screen.
 */
const SCRIPT: Array<{ say: string; reply: string; cells: Record<string, string> }> = [
  { say: "Put all Northwind knitwear on sale, 20% off", reply: "3 products, 11 variants. Prices shown, nothing sent yet.", cells: { sweater: "$111", beanie: "$39", vest: "$95" } },
  { say: "Add the Fellside delivery that arrived today", reply: "Matched 7 lines by barcode. Stock goes up on each.", cells: { sweaterQ: "14", beanieQ: "22", vestQ: "9" } },
  { say: "Clear last winter's stock at cost", reply: "4 products from 2025. Marked as clearance.", cells: { sweater: "$58", beanie: "$18", vest: "$44" } },
];
const BASE: Record<string, string> = { sweater: "$139", beanie: "$49", vest: "$119", sweaterQ: "8", beanieQ: "15", vestQ: "4" };
export function PlainWords() {
  const ref = useRef<HTMLDivElement>(null);
  const [typed, setTyped] = useState("");
  const [reply, setReply] = useState("");
  const [cells, setCells] = useState<Record<string, string>>(BASE);
  const [hot, setHot] = useState<string[]>([]);
  useOnScreen(ref, () => {
    if (still()) { const s = SCRIPT[0]; setTyped(s.say); setReply(s.reply); setCells({ ...BASE, ...s.cells }); return; }
    let alive = true;
    const timers: number[] = [];
    const wait = (ms: number) => new Promise<void>((r) => { timers.push(window.setTimeout(r, ms)); });
    (async () => {
      let i = 0;
      while (alive) {
        const s = SCRIPT[i % SCRIPT.length];
        setCells(BASE); setHot([]); setReply(""); setTyped("");
        for (let k = 1; k <= s.say.length && alive; k++) { setTyped(s.say.slice(0, k)); await wait(28 + Math.random() * 30); }
        await wait(500);
        if (!alive) break;
        setReply(s.reply);
        await wait(400);
        setCells({ ...BASE, ...s.cells }); setHot(Object.keys(s.cells));
        await wait(3400);
        i++;
      }
    })();
    return () => { alive = false; timers.forEach(clearTimeout); };
  }, 0.4);
  const row = (name: string, type: string, p: string, q: string) => (
    <div className="tr">
      <span>{name}</span><span className="soft">{type}</span>
      <span className={hot.includes(q) ? "hot" : ""}>{cells[q]}</span>
      <span className={hot.includes(p) ? "hot" : ""}>{cells[p]}</span>
    </div>
  );
  return (
    <div ref={ref} className="plain">
      <div className="say">
        <span className="lbl">You type</span>
        <div className="box"><span>{typed}</span><i className="caret" /></div>
        <div className={`ans ${reply ? "on" : ""}`}><b>Snaben:</b> {reply}</div>
      </div>
      <div className="tbl">
        <div className="tr th"><span>Product</span><span>Type</span><span>Stock</span><span>Price</span></div>
        {row("Merino Crew Sweater", "Knitwear", "sweater", "sweaterQ")}
        {row("Cashmere Beanie", "Knitwear", "beanie", "beanieQ")}
        {row("Wool Blend Vest", "Knitwear", "vest", "vestQ")}
        <div className="foot"><span>Every changed cell is shown first.</span><span className="dl">↓ Download the file</span></div>
      </div>
    </div>
  );
}

/** Two bars that fill when seen: the same order by hand and through Snaben. */
export function Hours({ hand, snaben }: { hand: number; snaben: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);
  useOnScreen(ref, () => { setOn(true); }, 0.4);
  return (
    <div ref={ref} className={`hours ${on || still() ? "in" : ""}`}>
      <div className="h-row"><span className="h-l">By hand</span><span className="h-bar"><i style={{ "--w": "100%" } as React.CSSProperties} /></span><b>{hand} hours</b></div>
      <div className="h-row with"><span className="h-l">With Snaben</span><span className="h-bar"><i style={{ "--w": `${(snaben / hand) * 100}%` } as React.CSSProperties} /></span><b>{snaben} hours</b></div>
    </div>
  );
}
