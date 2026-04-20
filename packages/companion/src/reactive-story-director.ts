import type {
  CompanionAssociativeChain,
  CompanionReactiveAuditDebug,
  CompanionReactiveDirectorBeat,
  CompanionReactiveDirectorDebug,
  CompanionReactiveRetrievalHit,
  CompanionSceneState
} from "./schemas";
import {
  queryHasConflict,
  queryHasGoalHook,
  queryHasOffer,
  queryHasQuestion,
  textHasPlaceHook
} from "./reactive-language-signals";

type ReactiveStoryDirectorInput = {
  query_text: string;
  query_tokens: string[];
  retrieval: {
    objective_hits: CompanionReactiveRetrievalHit[];
    subjective_hits: CompanionReactiveRetrievalHit[];
    scene_hits: CompanionReactiveRetrievalHit[];
    affordance_hits: CompanionReactiveRetrievalHit[];
  };
  chains: CompanionAssociativeChain[];
  audit: CompanionReactiveAuditDebug;
  scene_state: CompanionSceneState;
};

export class ReactiveStoryDirector {
  direct(input: ReactiveStoryDirectorInput): CompanionReactiveDirectorDebug {
    const primaryChain = input.chains[0];
    const primaryTitles = primaryChain?.nodes.map((node) => node.title).join(" -> ") ?? "";
    const activeForces = [
      ...input.audit.hard_constraints,
      ...input.audit.soft_pressures,
      primaryTitles.length > 0 ? `Primary association chain: ${primaryTitles}` : "",
      input.scene_state.pressure.danger >= 0.6 ? "Danger is actively shaping the scene." : "",
      input.scene_state.pressure.hostility >= 0.6 ? "Hostility is actively shaping the scene." : ""
    ].filter((entry) => entry.length > 0);
    const latentHooks = [
      ...input.retrieval.affordance_hits.slice(0, 3).map((hit) => `${hit.title}: ${hit.reasons.join(", ") || "affordance"}`),
      ...input.retrieval.objective_hits
        .filter((hit) => textHasPlaceHook(hit.title))
        .slice(0, 2)
        .map((hit) => `${hit.title}: place-based hook`)
    ].filter((entry, index, list) => list.indexOf(entry) === index);
    const sceneThesis = buildSceneThesis(input, primaryTitles);
    const candidateBeats = buildCandidateBeats(input, primaryChain);
    const chosen = [...candidateBeats].sort((left, right) => {
      const leftScore = left.groundedness * 0.5 + left.novelty * 0.25 + Math.max(0, left.tension_delta) * 0.25;
      const rightScore =
        right.groundedness * 0.5 + right.novelty * 0.25 + Math.max(0, right.tension_delta) * 0.25;
      return rightScore - leftScore;
    })[0];
    const terminationSignals = buildTerminationSignals(input, chosen);
    const storyStatus = chosen?.terminal ? "ended" : "ongoing";

    return {
      scene_thesis: sceneThesis,
      active_forces: activeForces,
      latent_hooks: latentHooks,
      candidate_beats: candidateBeats,
      chosen_beat_id: chosen?.id,
      chosen_reason: chosen
        ? `Chosen because it best balances groundedness ${chosen.groundedness.toFixed(2)}, novelty ${chosen.novelty.toFixed(2)}, and tension shift ${chosen.tension_delta.toFixed(2)}.`
        : "",
      story_status: storyStatus,
      should_auto_continue: !chosen?.terminal,
      termination_signals: terminationSignals
    };
  }
}

function buildSceneThesis(
  input: ReactiveStoryDirectorInput,
  primaryTitles: string
): string {
  if (input.audit.outcome_gate === "fail") {
    return primaryTitles.length > 0
      ? `The scene should not flatly comply; it should redirect through refusal, pressure, or a cost anchored in ${primaryTitles}.`
      : "The scene should not flatly comply; it should redirect through refusal, pressure, or a concrete obstacle.";
  }

  if (input.audit.outcome_gate === "mixed") {
    return primaryTitles.length > 0
      ? `The scene should advance cautiously, using ${primaryTitles} to turn uncertainty into conditions, bargaining, or probing.`
      : "The scene should advance cautiously through conditions, bargaining, or probing instead of a flat answer.";
  }

  return primaryTitles.length > 0
    ? `The scene can progress, and ${primaryTitles} should shape the next beat instead of leaving the exchange static.`
    : "The scene can progress, and the next beat should be concrete rather than static.";
}

function buildCandidateBeats(
  input: ReactiveStoryDirectorInput,
  primaryChain?: CompanionAssociativeChain
): CompanionReactiveDirectorBeat[] {
  const beats: CompanionReactiveDirectorBeat[] = [];
  const chainAtomIds = primaryChain?.nodes.map((node) => node.atom_id) ?? [];
  const chainText = primaryChain?.nodes.map((node) => node.title.toLowerCase()).join(" ") ?? "";

  if (queryHasQuestion(input.query_tokens, input.query_text)) {
    beats.push({
      id: "director-probe",
      type: "probe",
      summary: "Make the other side commit to one more concrete fact, motive, or proof.",
      grounded_in_atoms: chainAtomIds,
      groundedness: clamp01(input.audit.judgment_vector.knowledge_confidence * 0.65 + 0.2),
      novelty: 0.46,
      tension_delta: 0.14,
      terminal: false
    });
  }

  if (queryHasOffer(input.query_tokens, input.query_text)) {
    beats.push({
      id: "director-countermove",
      type: "countermove",
      summary: "Push the scene into renegotiation, terms, or a harder bargain instead of simple acceptance.",
      grounded_in_atoms: [
        ...chainAtomIds,
        ...input.retrieval.objective_hits.slice(0, 1).map((hit) => hit.atom_id)
      ],
      groundedness: clamp01(input.audit.judgment_vector.willingness * 0.4 + 0.42),
      novelty: 0.52,
      tension_delta: 0.18,
      terminal: false
    });
  }

  if (textHasPlaceHook(chainText) || queryHasGoalHook(input.query_tokens, input.query_text)) {
    beats.push({
      id: "director-expedition",
      type: "expedition",
      summary: "Branch outward into a route, location lead, or expedition preparation that can launch the next scene.",
      grounded_in_atoms: [
        ...chainAtomIds,
        ...input.retrieval.affordance_hits.slice(0, 1).map((hit) => hit.atom_id)
      ],
      groundedness: clamp01(input.audit.judgment_vector.narrative_push * 0.6 + 0.24),
      novelty: 0.72,
      tension_delta: 0.26,
      terminal: false
    });
  }

  if (queryHasConflict(input.query_tokens, input.query_text) || input.audit.judgment_vector.social_pressure >= 0.6) {
    beats.push({
      id: "director-social-shift",
      type: "social-shift",
      summary: "Let the social temperature change stance, distance, or threat posture instead of repeating the same line.",
      grounded_in_atoms: chainAtomIds,
      groundedness: clamp01(0.48 + input.audit.judgment_vector.social_pressure * 0.35),
      novelty: 0.5,
      tension_delta: 0.32,
      terminal: false
    });
  }

  if (queryHasResolutionCue(input.query_tokens, input.query_text) && input.audit.outcome_gate !== "fail") {
    beats.push({
      id: "director-resolution",
      type: "resolution",
      summary: "Let the current arc close in a grounded way because the goal, clue, or endpoint has plausibly been reached.",
      grounded_in_atoms: chainAtomIds,
      groundedness: clamp01(
        input.audit.judgment_vector.feasibility * 0.3 +
          input.audit.judgment_vector.continuity_fit * 0.4 +
          input.audit.judgment_vector.knowledge_confidence * 0.2 +
          0.1
      ),
      novelty: 0.36,
      tension_delta: -0.55,
      terminal: true
    });
  }

  if (
    queryHasCatastropheCue(input.query_tokens, input.query_text) &&
    (input.audit.judgment_vector.continuity_fit >= 0.45 ||
      input.audit.judgment_vector.risk >= 0.55 ||
      input.scene_state.pressure.danger >= 0.45)
  ) {
    beats.push({
      id: "director-catastrophe",
      type: "catastrophe",
      summary: "Allow a logically grounded catastrophic ending because the current chain points toward annihilation, collapse, or total defeat.",
      grounded_in_atoms: [
        ...chainAtomIds,
        ...input.retrieval.scene_hits.slice(0, 1).map((hit) => hit.atom_id)
      ],
      groundedness: clamp01(
        input.audit.judgment_vector.risk * 0.25 +
          input.audit.judgment_vector.continuity_fit * 0.35 +
          input.scene_state.pressure.danger * 0.2 +
          0.28
      ),
      novelty: 0.64,
      tension_delta: 0.95,
      terminal: true
    });
  }

  if (input.audit.judgment_vector.risk >= 0.65) {
    beats.push({
      id: "director-cooldown",
      type: "cooldown",
      summary: "Shift the scene toward caution, recovery, or tactical withdrawal before escalation breaks plausibility.",
      grounded_in_atoms: chainAtomIds,
      groundedness: clamp01(0.52 + input.audit.judgment_vector.risk * 0.28),
      novelty: 0.34,
      tension_delta: -0.18,
      terminal: false
    });
  }

  if (beats.length === 0) {
    beats.push({
      id: "director-reveal",
      type: "reveal",
      summary: "Advance the exchange with one grounded reveal, clarification, or concrete complication.",
      grounded_in_atoms: chainAtomIds,
      groundedness: 0.58,
      novelty: 0.42,
      tension_delta: 0.1,
      terminal: false
    });
  }

  return beats;
}

function buildTerminationSignals(
  input: ReactiveStoryDirectorInput,
  chosen?: CompanionReactiveDirectorBeat
): string[] {
  const signals: string[] = [];

  if (chosen?.type === "resolution") {
    signals.push("A grounded resolution beat is available.");
  }

  if (chosen?.type === "catastrophe") {
    signals.push("A grounded catastrophic ending is available.");
  }

  if (queryHasResolutionCue(input.query_tokens, input.query_text)) {
    signals.push("The current turn contains resolution cues.");
  }

  if (queryHasCatastropheCue(input.query_tokens, input.query_text)) {
    signals.push("The current turn contains catastrophic end-state cues.");
  }

  if (input.scene_state.pressure.danger >= 0.85) {
    signals.push("Scene danger is critically high.");
  }

  if (input.audit.judgment_vector.risk >= 0.85) {
    signals.push("Risk is critically high.");
  }

  return signals;
}

function queryHasResolutionCue(queryTokens: string[], queryText: string): boolean {
  const haystack = `${queryTokens.join(" ")} ${queryText}`.toLowerCase();
  return [
    "solve",
    "solved",
    "found it",
    "found the treasure",
    "escaped",
    "arrived",
    "complete",
    "completed",
    "finished",
    "end this",
    "谜团解开",
    "找到宝藏",
    "已经完成",
    "结束了",
    "逃出去了",
    "到达了"
  ].some((keyword) => haystack.includes(keyword));
}

function queryHasCatastropheCue(queryTokens: string[], queryText: string): boolean {
  const haystack = `${queryTokens.join(" ")} ${queryText}`.toLowerCase();
  return [
    "meteor",
    "apocalypse",
    "everyone dies",
    "kill everyone",
    "wipe out",
    "annihilate",
    "world ends",
    "massacre",
    "团灭",
    "陨石",
    "灭世",
    "全死",
    "毁灭一切",
    "大屠杀"
  ].some((keyword) => haystack.includes(keyword));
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

export type { ReactiveStoryDirectorInput };
