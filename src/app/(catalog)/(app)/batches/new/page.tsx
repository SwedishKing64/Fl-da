import { prisma } from "@/lib/catalog/db";
import { getSettings } from "@/lib/catalog/settings";
import { PageHeader } from "@/app/(catalog)/ui";
import { StartInvoice } from "./StartInvoice";
import { homeCurrency } from "@/lib/catalog/shop-profile";

export default async function NewBatchPage() {
  const [suppliers, settings] = await Promise.all([prisma.supplier.findMany({ orderBy: { name: "asc" } }), getSettings()]);
  return (
    <>
      <PageHeader title="Add new products" subtitle="Drop in the supplier's invoice. Snaben reads it and builds the products for you to check." />
      <StartInvoice suppliers={suppliers.map((s) => ({ id: s.id, name: s.name, defaultCurrency: s.defaultCurrency, defaultGstTreatment: s.defaultGstTreatment }))} fxRates={settings.fxRates} home={homeCurrency()} maxBytes={process.env.VERCEL ? undefined : 2 * 1024 * 1024 * 1024} />
    </>
  );
}
