export type SetupStep = "account" | "plan" | "store" | "shop" | "learn" | "house" | "menu" | "ai" | "suppliers" | "first" | "done";

/**
 * The walk-through, in the order the shop meets it: the account, the store, what it sells, and
 * the first invoice read together. "Reading documents" appears only on a copy that needs a key
 * of its own; a shop on a plan never sees it. How the shop lists, its menu and each supplier's
 * layout are learned from the first invoices and taught on Teach Snaben, so they are no longer
 * steps, though every old step can still be opened by its address.
 */
export const STEPS: Array<{ key: SetupStep; label: string }> = [
  { key: "account", label: "Your account" },
  { key: "store", label: "Your store" },
  { key: "shop", label: "What you sell" },
  { key: "ai", label: "Reading documents" },
  { key: "first", label: "First invoice" },
  { key: "done", label: "Ready" },
];

/** Which of the row's steps a page stands for; the deferred ones have no place on it. */
const STANDS_FOR: Partial<Record<SetupStep, SetupStep>> = { plan: "account", learn: "store", suppliers: "first" };

/**
 * Where you are in setup, as a row of numbered steps. It sits on its own white panel: the page
 * is pulled up over the header's wave, the way the sign-in card is, and the steps were being
 * drawn across the graphic. A deferred step (how you list, the menu) shows no row at all.
 */
export function Stepper({ current, needsKey = false }: { current: SetupStep; needsKey?: boolean }) {
  const steps = needsKey ? STEPS : STEPS.filter((s) => s.key !== "ai");
  const shown = STANDS_FOR[current] ?? current;
  const at = steps.findIndex((s) => s.key === shown);
  if (at < 0) return null;
  return (
    <ol className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-[var(--line)] bg-white px-4 py-3 text-[13px] shadow-[var(--shadow-sm)]" aria-label="Setup steps">
      {steps.map((s, i) => {
        const state = i < at ? "done" : i === at ? "now" : "later";
        return (
          <li key={s.key} className="flex items-center gap-2">
            <span
              className={
                state === "done"
                  ? "grid h-6 w-6 place-items-center rounded-full bg-[var(--meta)] text-[11px] font-bold text-white"
                  : state === "now"
                    ? "grid h-6 w-6 place-items-center rounded-full border-2 border-[var(--meta)] bg-white text-[11px] font-bold text-[var(--meta)]"
                    : "grid h-6 w-6 place-items-center rounded-full border border-[var(--line)] bg-white text-[11px] font-semibold text-[var(--ink-soft)]"
              }
              aria-hidden
            >
              {state === "done" ? "✓" : i + 1}
            </span>
            <span className={state === "now" ? "font-semibold text-[var(--ink)]" : "text-[var(--ink-soft)]"} aria-current={state === "now" ? "step" : undefined}>
              {s.label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
