import { getAiConfig } from "@/lib/ai/config";
import { currentInputHash, getLastDoneAnalysis, getLatestAnalysis, type AnalysisRow, type Scope } from "@/lib/ai/analyses";
import { AnalysisPanel, type PanelAnalysis } from "./analysis-panel";

const toPanel = (a: AnalysisRow): PanelAnalysis => ({
  status: a.status,
  content: a.content,
  error: a.error,
  model: a.model,
  cost: a.cost,
  updatedAt: a.updated_at,
});

/** Server part of the AI analysis card: loads the stored analysis and whether it is still current. */
export async function AnalysisSection({ scope, projectId, otherId, title }: { scope: Scope; projectId: number; otherId?: number; title: string }) {
  const [cfg, latest, lastDone, hash] = await Promise.all([
    getAiConfig(),
    getLatestAnalysis(scope, projectId, otherId ?? null),
    getLastDoneAnalysis(scope, projectId, otherId ?? null),
    currentInputHash(scope, projectId, otherId ?? null),
  ]);
  // the analysis whose text is shown: the latest one if it succeeded, otherwise the last successful one
  const shown = latest?.status === "done" ? latest : lastDone;
  return (
    <AnalysisPanel
      scope={scope}
      projectId={projectId}
      otherId={otherId}
      title={title}
      configured={Boolean(cfg.apiKey)}
      outdated={Boolean(shown && hash && shown.input_hash !== hash)}
      analysis={latest ? toPanel(latest) : null}
      previous={latest?.status !== "done" && lastDone ? toPanel(lastDone) : null}
    />
  );
}
