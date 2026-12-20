import { prisma } from "@/lib/catalog/db";
import { Alert } from "@/app/(catalog)/ui";

/**
 * While a shop is on its very first batch, the batch pages say what the tutorial promised: that
 * what is fixed here is kept. Gone from the second batch on.
 */
export async function FirstInvoiceNote({ stage, batchName = "" }: { stage: "upload" | "review"; batchName?: string }) {
  const batches = await prisma.importBatch.count().catch(() => 2);
  if (batches !== 1) return null;
  // The sample from setup: a made-up supplier's invoice, already in, nothing to drop.
  if (/^Setup: sample invoice/.test(batchName)) {
    return (
      <Alert tone="info" className="mb-4">
        <div className="font-semibold">The sample invoice</div>
        <div className="text-[13.5px]">
          {stage === "upload"
            ? "A made-up supplier's invoice is already in and read. Press Review & price to see the products Snaben built from it: names, sizes and colours, prices and product types. Nothing here goes to your store unless you send it; delete the batch when you are done with it."
            : "These products came from the sample. Change anything to see how fixing works: rename an option or change a product type, and Snaben keeps it for next time. Your own first invoice starts from Home."}
        </div>
      </Alert>
    );
  }
  return (
    <Alert tone="info" className="mb-4">
      <div className="font-semibold">Your first invoice, together</div>
      <div className="text-[13.5px]">
        {stage === "upload"
          ? "Drop in the supplier's invoice or order form, then build. Snaben reads every line and shows you what it made of each."
          : "Check each product: its name, sizes and colours, price and product type. Every fix you make is kept: rename an option or change a product type, and the next invoice from this supplier is built that way on its own."}
      </div>
    </Alert>
  );
}
