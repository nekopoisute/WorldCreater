type ReviewStatus = "draft" | "needs-review" | "conflicted" | "stable";

export function calculateDimensionReview(input: {
  sections: Array<{ body: string; pinned?: boolean }>;
  evidence: Array<{ group_id: "direct" | "indirect" | "exception" }>;
  summary: string;
}): { status: ReviewStatus; progress: number; issue_count: number } {
  // Summary: 10%
  const hasSummary = input.summary.trim().length > 0;
  const summaryScore = hasSummary ? 10 : 0;

  // Sections: 60% — pinned sections count double
  const allSections = input.sections;
  if (allSections.length === 0) {
    const evidenceScore = calculateEvidenceProgress(input.evidence);
    const progress = Math.round(summaryScore + evidenceScore);
    return { status: "draft", progress, issue_count: 0 };
  }

  const filledSections = allSections.filter((s) => s.body.trim().length > 0);
  const totalWeight = allSections.reduce((sum, s) => sum + (s.pinned ? 2 : 1), 0);
  const filledWeight = filledSections.reduce((sum, s) => sum + (s.pinned ? 2 : 1), 0);
  const sectionScore = (filledWeight / totalWeight) * 60;

  // Evidence: 30%
  const evidenceScore = calculateEvidenceProgress(input.evidence);

  const progress = Math.max(0, Math.min(100, Math.round(summaryScore + sectionScore + evidenceScore)));

  const isStable = progress >= 85;

  return {
    status: isStable ? "stable" : progress >= 50 ? "needs-review" : "draft",
    progress,
    issue_count: 0
  };
}

function calculateEvidenceProgress(
  evidence: Array<{ group_id: "direct" | "indirect" | "exception" }>
): number {
  if (evidence.length === 0) return 0;

  const groups = new Set(evidence.map((e) => e.group_id));
  if (groups.has("direct") && groups.has("exception")) return 30;
  if (groups.has("direct")) return 20;
  if (groups.has("indirect") && groups.has("exception")) return 18;
  return 12;
}
