import { requireUser } from "@/lib/catalog/auth";
import { aiAvailable } from "@/lib/catalog/anthropic";
import { PageHeader } from "@/app/(catalog)/ui";
import { TidyPanel } from "./TidyPanel";

/** Reading a page of paperwork is one long request; it takes the page's limit. */
export const maxDuration = 300;

export default async function TidyPage() {
  await requireUser();
  return (
    <>
      <PageHeader
        title="Tidy a document"
        subtitle="Photograph a handwritten order or invoice. Snaben reads it into a table you can check and save."
      />
      <TidyPanel aiEnabled={aiAvailable()} />
    </>
  );
}
