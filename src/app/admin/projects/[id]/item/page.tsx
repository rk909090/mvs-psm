import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ListChecks } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getProject, getProjectResults } from "@/lib/data";
import { ITEMS, SCALES, SCALE_OF_ITEM, appropriateSide } from "@/lib/mvs/engine";
import { EmptyState, PageSkeleton } from "@/components/ui";
import { ItemAnalysis, type ItemRow } from "@/components/item-analysis";

async function Content({ params }: { params: Promise<{ id: string }> }) {
  await requireUser();
  const { id } = await params;
  const project = await getProject(Number(id));
  if (!project) notFound();
  const { levels } = await getProjectResults(project.id);
  const active = levels.filter((l) => l.stats);
  if (!active.length) return <EmptyState icon={<ListChecks className="size-6" />} title="Belum ada data untuk dianalisis" />;
  const name = (k: string) => SCALES.find((s) => s.key === k)!.name;
  const items: ItemRow[] = ITEMS.map((it, i) => ({
    no: it.no,
    id: it.id,
    en: it.en,
    scales: (SCALE_OF_ITEM[it.no] ?? []).map(name),
    side: appropriateSide(it.no),
    levels: active.map((l) => {
      const st = l.stats!.items[i];
      return { level: l.id, name: l.name, agree: st.agree, neutral: st.neutral, disagree: st.disagree, app: st.app, n: st.answered };
    }),
  }));
  return <ItemAnalysis items={items} />;
}

export default function ItemPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Content params={params} />
    </Suspense>
  );
}
