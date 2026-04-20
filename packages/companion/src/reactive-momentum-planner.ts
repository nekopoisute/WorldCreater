import type {
  CompanionAssociativeChain,
  CompanionMomentumCandidate,
  CompanionReactiveAuditDebug,
  CompanionReactiveDirectorDebug,
  CompanionReactiveMomentumDebug,
  CompanionReactiveRetrievalHit
} from "./schemas";
import {
  queryHasOffer,
  queryHasQuestion,
  textHasPlaceHook
} from "./reactive-language-signals";
import { uniqueTokens } from "./text";

type ReactiveMomentumPlannerInput = {
  query_text: string;
  retrieval: {
    objective_hits: CompanionReactiveRetrievalHit[];
    affordance_hits: CompanionReactiveRetrievalHit[];
  };
  chains: CompanionAssociativeChain[];
  audit: CompanionReactiveAuditDebug;
  director: CompanionReactiveDirectorDebug;
};

export class ReactiveMomentumPlanner {
  plan(input: ReactiveMomentumPlannerInput): CompanionReactiveMomentumDebug {
    const candidates: CompanionMomentumCandidate[] = [];
    const primaryChain = input.chains[0];
    const chainAtomIds = primaryChain?.nodes.map((node) => node.atom_id) ?? [];
    const chainTitles = primaryChain?.nodes.map((node) => node.title.toLowerCase()).join(" ") ?? "";
    const queryTokens = uniqueTokens(input.query_text);
    const objectiveTop = input.retrieval.objective_hits[0];
    const affordanceTop = input.retrieval.affordance_hits[0];
    const chosenDirectorBeat = input.director.candidate_beats.find(
      (beat) => beat.id === input.director.chosen_beat_id
    );

    if (queryHasQuestion(queryTokens, input.query_text)) {
      candidates.push({
        id: "momentum-probe",
        type: "probe",
        summary: "Push the scene forward by demanding one more concrete detail, motive, or proof instead of stopping at a flat answer.",
        based_on_atoms: chainAtomIds,
        based_on_chains: primaryChain ? [primaryChain.id] : [],
        narrative_push: 0.72,
        plausibility: clamp01(input.audit.judgment_vector.knowledge_confidence * 0.6 + 0.25),
        risk: roundMetric(input.audit.judgment_vector.risk * 0.5)
      });
    }

    if (queryHasOffer(queryTokens, input.query_text)) {
      candidates.push({
        id: "momentum-counteroffer",
        type: "counteroffer",
        summary: "Advance the exchange through a counteroffer, a condition, or a harder bargaining line.",
        based_on_atoms: objectiveTop ? [objectiveTop.atom_id] : chainAtomIds,
        based_on_chains: primaryChain ? [primaryChain.id] : [],
        narrative_push: 0.76,
        plausibility: clamp01(0.5 + input.audit.judgment_vector.willingness * 0.3),
        risk: roundMetric(input.audit.judgment_vector.social_pressure * 0.45)
      });
    }

    if (textHasPlaceHook(chainTitles)) {
      candidates.push({
        id: "momentum-expedition",
        type: chainTitles.includes("treasure") || chainTitles.includes("\u5b9d\u85cf") ? "treasure-hook" : "expedition",
        summary: "Turn the scene toward a place-based lead, a route, or a concrete expedition hook that can launch the next sequence.",
        based_on_atoms: chainAtomIds,
        based_on_chains: primaryChain ? [primaryChain.id] : [],
        narrative_push: 0.82,
        plausibility: clamp01(input.audit.judgment_vector.narrative_push * 0.7 + 0.15),
        risk: roundMetric(input.audit.judgment_vector.risk * 0.65)
      });
    }

    if (input.audit.outcome_gate !== "pass" && input.audit.judgment_vector.social_pressure >= 0.55) {
      candidates.push({
        id: "momentum-threat",
        type: input.audit.judgment_vector.risk >= 0.7 ? "withdraw" : "threat",
        summary: "Let the tension change the scene state through a warning, an ultimatum, or a visible pullback instead of repeating the same refusal.",
        based_on_atoms: chainAtomIds,
        based_on_chains: primaryChain ? [primaryChain.id] : [],
        narrative_push: 0.68,
        plausibility: clamp01(0.45 + input.audit.judgment_vector.social_pressure * 0.35),
        risk: roundMetric(clamp01(input.audit.judgment_vector.risk * 0.8 + 0.1))
      });
    }

    if (chosenDirectorBeat?.type === "cooldown") {
      candidates.push({
        id: "momentum-recovery",
        type: "withdraw",
        summary: "Let the current beat cool down into recovery, distance, or a pause that still changes the scene state.",
        based_on_atoms: chosenDirectorBeat.grounded_in_atoms,
        based_on_chains: primaryChain ? [primaryChain.id] : [],
        narrative_push: 0.58,
        plausibility: clamp01(chosenDirectorBeat.groundedness * 0.85),
        risk: 0.22
      });
    }

    if (candidates.length === 0) {
      candidates.push({
        id: "momentum-question",
        type: "question",
        summary: "Advance the scene by narrowing the issue into one concrete next question the other side must answer.",
        based_on_atoms: affordanceTop ? [affordanceTop.atom_id] : [],
        based_on_chains: primaryChain ? [primaryChain.id] : [],
        narrative_push: 0.6,
        plausibility: 0.58,
        risk: roundMetric(input.audit.judgment_vector.risk * 0.35)
      });
    }

    const chosen = [...candidates].sort((left, right) => {
      const leftScore = left.narrative_push * 0.45 + left.plausibility * 0.4 - left.risk * 0.15;
      const rightScore = right.narrative_push * 0.45 + right.plausibility * 0.4 - right.risk * 0.15;
      return rightScore - leftScore;
    })[0];

    return {
      candidates,
      chosen_candidate_id: chosen?.id,
      chosen_reason: chosen
        ? `Chosen because it best balances plausibility ${chosen.plausibility.toFixed(2)}, narrative push ${chosen.narrative_push.toFixed(2)}, and risk ${chosen.risk.toFixed(2)}.`
        : ""
    };
  }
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

export type { ReactiveMomentumPlannerInput };
