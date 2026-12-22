"use client";

import Image from "next/image";
import { useState } from "react";

/**
 * The product as it is, not as drawn: real screens from a copy of Snaben with a sample supplier's
 * order (Northwind order 1182: seven products, twelve variants) read into it, captured from the
 * app as it stands at 1440×910 and 1.25× (docs/HANDOVER.md says how). One at a time, picked from
 * the list beside it, inside a window frame.
 */
const SCREENS = [
  { id: "review", title: "The review table", text: "Every product, size and colour in one table: barcode, stock, cost, price and profit, with the totals for the whole order at the bottom. Nothing goes to Shopify until you have looked at it here.", src: "/shots/table.jpg", width: 1800, height: 1433 },
  { id: "first", title: "A new supplier's first invoice", text: "The first invoice from a supplier gets a closer look: the five things that most often go wrong are listed above the table, and what you fix is remembered for that supplier.", src: "/shots/first-invoice.jpg", width: 1800, height: 1138 },
  { id: "suppliers", title: "Setup: your suppliers", text: "One example from each supplier, read on the spot. Each column is shown next to what Snaben took it for. You fix anything in the wrong place and the layout is remembered for that supplier.", src: "/shots/suppliers-setup.jpg", width: 1800, height: 1138 },
  { id: "learn", title: "Setup: your catalogue", text: "Your Shopify product list, read on your own computer, teaches Snaben your categories, your menus and how you spell your tags. Only what was learned is kept.", src: "/shots/catalogue-setup.jpg", width: 1800, height: 1138 },
  { id: "home", title: "Home", text: "The three jobs, and a checklist that walks a new shop through setup and disappears when it is done.", src: "/shots/home-screen.jpg", width: 1800, height: 1138 },
  { id: "bulk", title: "Prices and stock", text: "Load your Shopify product list, say the change in plain words or add a delivery, and check every change before you download the file.", src: "/shots/prices-stock.jpg", width: 1800, height: 1138 },
  { id: "tidy", title: "Tidy a document", text: "A photo or a scan of an order, pen marks and all, read into a table you can check and save as a file the other jobs can use.", src: "/shots/tidy-photo.jpg", width: 1800, height: 1138 },
  { id: "batches", title: "New products", text: "Each import is one supplier order that becomes one Shopify file: who built it, when, and how many products and units.", src: "/shots/new-products.jpg", width: 1800, height: 1138 },
];

export function Screens() {
  const [current, setCurrent] = useState(0);
  const s = SCREENS[current];
  return (
    <div className="screens">
      <div className="screens-list" role="tablist" aria-label="Screens">
        {SCREENS.map((sc, i) => (
          <button key={sc.id} type="button" role="tab" aria-selected={i === current} className={i === current ? "on" : ""} onClick={() => setCurrent(i)}>
            <span className="t">{sc.title}</span>
            <span className="x">{sc.text}</span>
          </button>
        ))}
      </div>
      <div className="screens-frame" role="tabpanel">
        <div className="chrome"><i /><i /><i /><span className="url">Snaben · {s.title}</span></div>
        <div className="shot" style={{ aspectRatio: `${s.width} / ${s.height}` }}>
          {SCREENS.map((sc, i) => (
            <Image key={sc.id} src={sc.src} alt={`${sc.title}: ${sc.text}`} width={sc.width} height={sc.height} sizes="(min-width: 860px) 760px, 100vw" priority={i === 0} className={i === current ? "on" : ""} />
          ))}
        </div>
      </div>
    </div>
  );
}
