import type {
  CompanionAssociativeChain,
  CompanionCharacterCognitiveState,
  CompanionKnowledgeAtom,
  CompanionReactiveAuditDebug,
  CompanionReactiveRetrievalHit,
  CompanionSceneState
} from "./schemas";
import {
  queryHasConflict,
  queryHasGoalHook,
  queryHasInsult,
  queryHasOffer
} from "./reactive-language-signals";

type UniversalAuditorInput = {
  query_text: string;
  query_tokens: string[];
  retrieval: {
    objective_hits: CompanionReactiveRetrievalHit[];
    subjective_hits: CompanionReactiveRetrievalHit[];
    scene_hits: CompanionReactiveRetrievalHit[];
    affordance_hits: CompanionReactiveRetrievalHit[];
  };
  chains: CompanionAssociativeChain[];
  atomsById: Map<string, CompanionKnowledgeAtom>;
  scene_state: CompanionSceneState;
  character_state?: CompanionCharacterCognitiveState;
};

export class UniversalAuditor {
  evaluate(input: UniversalAuditorInput): CompanionReactiveAuditDebug {
    const objectiveText = joinedCanonicalText(input.retrieval.objective_hits, input.atomsById);
    const subjectiveText = joinedCanonicalText(input.retrieval.subjective_hits, input.atomsById);
    const feasibility = clamp01(
      0.34 +
        averageScores(input.retrieval.objective_hits) * 0.38 +
        (containsAny(objectiveText, [
          "forbidden",
          "illegal",
          "impossible",
          "\u7981\u4ee4",
          "\u8fdd\u6cd5",
          "\u4e0d\u53ef\u80fd"
        ])
          ? -0.28
          : 0) +
        (containsAny(objectiveText, [
          "danger",
          "deadly",
          "fatal",
          "\u5371\u9669",
          "\u81f4\u547d"
        ])
          ? -0.12
          : 0)
    );
    const willingness = clamp01(
      0.28 +
        averageScores(input.retrieval.subjective_hits) * 0.26 +
        (input.character_state?.aggression ?? 0.5) * 0.15 +
        (1 - (input.character_state?.caution ?? 0.5)) * 0.1 +
        (queryHasOffer(input.query_tokens, input.query_text) ? 0.05 : 0) -
        (containsAny(subjectiveText, [
          "fear",
          "weakness",
          "afraid",
          "\u6050\u60e7",
          "\u5f31\u70b9",
          "\u5bb3\u6015"
        ])
          ? 0.15
          : 0)
    );
    const knowledgeConfidence = clamp01(0.32 + averageScores(input.retrieval.subjective_hits) * 0.48);
    const risk = clamp01(
      input.scene_state.pressure.danger * 0.35 +
        input.scene_state.pressure.hostility * 0.3 +
        (queryHasConflict(input.query_tokens, input.query_text) ? 0.22 : 0) +
        (queryHasGoalHook(input.query_tokens, input.query_text) ? 0.08 : 0) +
        (containsAny(objectiveText, ["dragon", "war", "\u5de8\u9f99", "\u6218\u4e89"]) ? 0.15 : 0)
    );
    const socialPressure = clamp01(
      input.scene_state.pressure.hostility * 0.42 +
        input.scene_state.participant_ids.length * 0.08 +
        (queryHasInsult(input.query_tokens, input.query_text) ? 0.2 : 0)
    );
    const continuityFit = clamp01(
      0.34 +
        averageScores(input.retrieval.scene_hits) * 0.36 +
        (input.scene_state.recent_event_ids.length > 0 ? 0.1 : 0) -
        input.scene_state.pressure.uncertainty * 0.18
    );
    const narrativePush = clamp01(
      0.3 +
        averageScores(input.retrieval.affordance_hits) * 0.34 +
        averageChainScores(input.chains) * 0.16 +
        (queryHasGoalHook(input.query_tokens, input.query_text) ? 0.12 : 0)
    );
    const hardConstraints: string[] = [];
    const softPressures: string[] = [];
    const consequencePreview: string[] = [];
    const opposedChecks: CompanionReactiveAuditDebug["opposed_checks"] = [];

    if (containsAny(objectiveText, ["forbidden", "illegal", "\u7981\u4ee4", "\u8fdd\u6cd5"])) {
      hardConstraints.push("Retrieved objective knowledge says the requested move is forbidden.");
    }

    if (risk >= 0.7) {
      softPressures.push("The scene is risky enough that a direct yes would feel reckless.");
      consequencePreview.push("Immediate danger, escalation, or collateral fallout may follow.");
    }

    if (socialPressure >= 0.6) {
      softPressures.push("The social temperature is high enough to shape pride, face, or hostility.");
    }

    if (queryHasConflict(input.query_tokens, input.query_text)) {
      opposedChecks.push({
        actor: input.character_state?.character_id ?? "current-character",
        target: input.scene_state.participant_ids[0] ?? "other-party",
        axis: "conflict-escalation",
        actor_score_hint: roundMetric(clamp01(feasibility * 0.6 + willingness * 0.4)),
        target_score_hint: roundMetric(clamp01(risk * 0.45 + socialPressure * 0.45 + 0.1))
      });
    }

    if (queryHasOffer(input.query_tokens, input.query_text)) {
      consequencePreview.push("Negotiation or a counteroffer can credibly move the scene.");
    }

    return {
      candidate: input.query_text,
      judgment_vector: {
        feasibility: roundMetric(feasibility),
        willingness: roundMetric(willingness),
        knowledge_confidence: roundMetric(knowledgeConfidence),
        risk: roundMetric(risk),
        social_pressure: roundMetric(socialPressure),
        continuity_fit: roundMetric(continuityFit),
        narrative_push: roundMetric(narrativePush)
      },
      hard_constraints: hardConstraints,
      soft_pressures: softPressures,
      consequence_preview: consequencePreview,
      opposed_checks: opposedChecks,
      outcome_gate: determineOutcomeGate({
        feasibility,
        willingness,
        knowledge_confidence: knowledgeConfidence,
        risk,
        social_pressure: socialPressure,
        continuity_fit: continuityFit,
        narrative_push: narrativePush,
        hard_constraints: hardConstraints
      })
    };
  }
}

function joinedCanonicalText(
  hits: CompanionReactiveRetrievalHit[],
  atomsById: Map<string, CompanionKnowledgeAtom>
): string {
  return hits
    .map((hit) => atomsById.get(hit.atom_id)?.canonical_text ?? "")
    .join(" ")
    .toLowerCase();
}

function containsAny(text: string, candidates: string[]): boolean {
  return candidates.some((candidate) => text.includes(candidate.toLowerCase()));
}

function averageScores(hits: CompanionReactiveRetrievalHit[]): number {
  if (hits.length === 0) {
    return 0;
  }

  return hits.reduce((total, hit) => total + hit.score, 0) / hits.length;
}

function averageChainScores(chains: CompanionAssociativeChain[]): number {
  if (chains.length === 0) {
    return 0;
  }

  return clamp01(chains.reduce((total, chain) => total + chain.cumulative_score, 0) / chains.length);
}

function determineOutcomeGate(input: {
  feasibility: number;
  willingness: number;
  knowledge_confidence: number;
  risk: number;
  social_pressure: number;
  continuity_fit: number;
  narrative_push: number;
  hard_constraints: string[];
}): "pass" | "mixed" | "fail" {
  if (input.hard_constraints.length > 0) {
    return "fail";
  }

  const utility =
    input.feasibility * 0.22 +
    input.willingness * 0.18 +
    input.knowledge_confidence * 0.12 +
    input.continuity_fit * 0.16 +
    input.narrative_push * 0.12 -
    input.risk * 0.14 -
    input.social_pressure * 0.06;

  if (utility < 0.28) {
    return "fail";
  }

  if (utility < 0.58) {
    return "mixed";
  }

  return "pass";
}

function clamp01(value: number): number {
  if (value < 0) {
    return 0;
  }

  if (value > 1) {
    return 1;
  }

  return value;
}

function roundMetric(value: number): number {
  return Math.round(clamp01(value) * 100) / 100;
}

export type { UniversalAuditorInput };
