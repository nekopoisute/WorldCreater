import {
  companionReactiveTraceSchema,
  type CompanionAssociativeChain,
  type CompanionAssociativeChainNode,
  type CompanionAtomEdge,
  type CompanionCharacterCognitiveState,
  type CompanionContextBlock,
  type CompanionKnowledgeAtom,
  type CompanionReactiveRetrievalHit,
  type CompanionReactiveTrace,
  type CompanionSceneState
} from "./schemas";
import { ReactiveMomentumPlanner } from "./reactive-momentum-planner";
import { ReactiveStoryDirector } from "./reactive-story-director";
import { UniversalAuditor } from "./reactive-universal-auditor";
import { normalizeText, uniqueTokens } from "./text";

type ChainMode = CompanionAssociativeChain["mode"];
type RetrievalBucket = "objective" | "subjective" | "scene" | "affordance";

type ReactiveNarrativeAnalysisInput = {
  query_text: string;
  query_tags?: string[];
  atoms: CompanionKnowledgeAtom[];
  edges: CompanionAtomEdge[];
  scene_state: CompanionSceneState;
  character_state?: CompanionCharacterCognitiveState;
  max_active_chains?: number;
  step_budget?: number;
  temperature?: number;
};

type ScoredCandidate = {
  atom: CompanionKnowledgeAtom;
  score: number;
  reasons: string[];
};

type RetrievalResult = {
  seed_hits: CompanionReactiveRetrievalHit[];
  objective_hits: CompanionReactiveRetrievalHit[];
  subjective_hits: CompanionReactiveRetrievalHit[];
  scene_hits: CompanionReactiveRetrievalHit[];
  affordance_hits: CompanionReactiveRetrievalHit[];
};

const universalAuditor = new UniversalAuditor();
const reactiveStoryDirector = new ReactiveStoryDirector();
const reactiveMomentumPlanner = new ReactiveMomentumPlanner();

export class ReactiveNarrativeEngine {
  analyze(input: ReactiveNarrativeAnalysisInput): CompanionReactiveTrace {
    const maxActiveChains = Math.max(3, input.max_active_chains ?? 4);
    const stepBudget = Math.max(2, input.step_budget ?? 3);
    const temperature = clamp01(input.temperature ?? 0.6);
    const queryTokens = uniqueTokens([input.query_text, ...(input.query_tags ?? [])].join(" "));
    const atomsById = new Map(input.atoms.map((atom) => [atom.id, atom] as const));

    const retrieval: RetrievalResult = {
      seed_hits: [],
      objective_hits: this.retrieveBucket("objective", input, queryTokens),
      subjective_hits: this.retrieveBucket("subjective", input, queryTokens),
      scene_hits: this.retrieveBucket("scene", input, queryTokens),
      affordance_hits: this.retrieveBucket("affordance", input, queryTokens)
    };

    retrieval.seed_hits = [
      ...retrieval.objective_hits.slice(0, 2),
      ...retrieval.subjective_hits.slice(0, 2),
      ...retrieval.scene_hits.slice(0, 1),
      ...retrieval.affordance_hits.slice(0, 2)
    ]
      .filter(
        (hit, index, list) => list.findIndex((entry) => entry.atom_id === hit.atom_id) === index
      )
      .slice(0, 6);

    const activeChains = this.buildChains({
      retrieval,
      atoms: input.atoms,
      edges: input.edges,
      atomsById,
      queryTokens,
      sceneState: input.scene_state,
      characterState: input.character_state,
      temperature,
      stepBudget
    }).slice(0, maxActiveChains);
    const selectedChains = [...activeChains]
      .sort((left, right) => right.cumulative_score - left.cumulative_score)
      .slice(0, Math.min(2, activeChains.length));
    const audit = this.audit({
      input,
      retrieval,
      chains: selectedChains,
      atomsById,
      queryTokens
    });
    const director = this.direct({
      input,
      retrieval,
      chains: selectedChains,
      audit,
      queryTokens
    });
    const momentum = this.planMomentum({
      input,
      retrieval,
      chains: selectedChains,
      audit,
      director
    });

    return companionReactiveTraceSchema.parse({
      graph_summary: buildGraphSummary(input.atoms, input.edges),
      scene_state: input.scene_state,
      character_state: input.character_state,
      retrieval: {
        query_text: input.query_text,
        ...retrieval
      },
      chains: {
        active_chains: activeChains,
        pruned_chain_ids: [],
        selected_chain_ids: selectedChains.map((chain) => chain.id)
      },
      audit,
      director,
      momentum
    });
  }

  buildPromptBlocks(trace: CompanionReactiveTrace): CompanionContextBlock[] {
    const selectedChains = trace.chains.active_chains.filter((chain) =>
      trace.chains.selected_chain_ids.includes(chain.id)
    );
    const selectedMomentum = trace.momentum.candidates.find(
      (candidate) => candidate.id === trace.momentum.chosen_candidate_id
    );

    return [
      {
        label: "Reactive audit",
        source: "reactive-substrate:audit",
        text: [
          `Outcome gate: ${trace.audit.outcome_gate}.`,
          `Judgment vector: ${Object.entries(trace.audit.judgment_vector)
            .map(([key, value]) => `${key} ${value.toFixed(2)}`)
            .join(", ")}.`,
          trace.audit.hard_constraints.length > 0
            ? `Hard constraints: ${trace.audit.hard_constraints.join(" | ")}.`
            : "",
          trace.audit.soft_pressures.length > 0
            ? `Soft pressures: ${trace.audit.soft_pressures.join(" | ")}.`
            : "",
          trace.audit.consequence_preview.length > 0
            ? `Likely consequences: ${trace.audit.consequence_preview.join(" | ")}.`
            : ""
        ]
          .filter(Boolean)
          .join(" ")
      },
      {
        label: "Association chains",
        source: "reactive-substrate:chains",
        text:
          selectedChains.length > 0
            ? selectedChains
                .map((chain) => `${chain.mode}: ${chain.nodes.map((node) => node.title).join(" -> ")}`)
                .join(" | ")
            : "No high-confidence associative chain was selected."
      },
      {
        label: "Story director",
        source: "reactive-substrate:director",
        text: [
          `Scene thesis: ${trace.director.scene_thesis}`,
          trace.director.active_forces.length > 0
            ? `Active forces: ${trace.director.active_forces.join(" | ")}.`
            : "",
          trace.director.latent_hooks.length > 0
            ? `Latent hooks: ${trace.director.latent_hooks.join(" | ")}.`
            : "",
          trace.director.chosen_reason.length > 0 ? trace.director.chosen_reason : ""
        ]
          .filter(Boolean)
          .join(" ")
      },
      {
        label: "Momentum planner",
        source: "reactive-substrate:momentum",
        text: selectedMomentum
          ? `Chosen next beat: ${selectedMomentum.type}. ${selectedMomentum.summary}. ${trace.momentum.chosen_reason}`
          : "No strong next beat was chosen; stay grounded and probe the scene for a concrete next move."
      }
    ];
  }

  private retrieveBucket(
    bucket: RetrievalBucket,
    input: ReactiveNarrativeAnalysisInput,
    queryTokens: string[]
  ): CompanionReactiveRetrievalHit[] {
    return input.atoms
      .filter((atom) => matchesBucket(atom, bucket))
      .map((atom) => scoreAtom(atom, queryTokens, bucket, input.scene_state, input.character_state))
      .filter((entry) => entry.score > 0)
      .sort((left, right) => right.score - left.score)
      .slice(0, 6)
      .map((entry) => ({
        atom_id: entry.atom.id,
        title: entry.atom.title,
        scope: entry.atom.scope,
        kind: entry.atom.kind,
        score: roundMetric(entry.score),
        reasons: entry.reasons
      }));
  }

  private buildChains(input: {
    retrieval: RetrievalResult;
    atoms: CompanionKnowledgeAtom[];
    edges: CompanionAtomEdge[];
    atomsById: Map<string, CompanionKnowledgeAtom>;
    queryTokens: string[];
    sceneState: CompanionSceneState;
    characterState?: CompanionCharacterCognitiveState;
    temperature: number;
    stepBudget: number;
  }): CompanionAssociativeChain[] {
    const seedByMode: Record<ChainMode, CompanionReactiveRetrievalHit | undefined> = {
      objective: input.retrieval.objective_hits[0],
      subjective: input.retrieval.subjective_hits[0] ?? input.retrieval.scene_hits[0],
      narrative: input.retrieval.affordance_hits[0] ?? input.retrieval.objective_hits[1],
      hybrid: input.retrieval.seed_hits[0]
    };
    const chains: CompanionAssociativeChain[] = [];

    for (const mode of Object.keys(seedByMode) as ChainMode[]) {
      const seedHit = seedByMode[mode];

      if (!seedHit) {
        continue;
      }

      const seedAtom = input.atomsById.get(seedHit.atom_id);

      if (!seedAtom) {
        continue;
      }

      const nodes: CompanionAssociativeChainNode[] = [
        {
          atom_id: seedAtom.id,
          title: seedAtom.title,
          scope: seedAtom.scope,
          kind: seedAtom.kind,
          source: "seed",
          local_score: roundMetric(seedHit.score),
          cumulative_score: roundMetric(seedHit.score),
          novelty: 0.5,
          scene_fit: scoreSceneFit(seedAtom, input.sceneState),
          character_fit: scoreCharacterFit(seedAtom, input.characterState),
          dramatic_value: scoreDramaticValue(seedAtom)
        }
      ];
      let cumulativeScore = seedHit.score;
      let currentAtom = seedAtom;

      for (let stepIndex = 0; stepIndex < input.stepBudget; stepIndex += 1) {
        const candidates = this.expandCandidates({
          currentAtom,
          mode,
          atoms: input.atoms,
          edges: input.edges,
          queryTokens: input.queryTokens,
          sceneState: input.sceneState,
          characterState: input.characterState,
          visitedAtomIds: new Set(nodes.map((node) => node.atom_id))
        });

        if (candidates.length === 0) {
          break;
        }

        const next = pickDeterministicCandidate(
          candidates,
          input.temperature,
          `${mode}:${currentAtom.id}:${stepIndex}`
        );

        cumulativeScore += next.score;
        currentAtom = next.atom;
        nodes.push({
          atom_id: next.atom.id,
          title: next.atom.title,
          scope: next.atom.scope,
          kind: next.atom.kind,
          source: inferChainSource(next.atom, mode),
          local_score: roundMetric(next.score),
          cumulative_score: roundMetric(cumulativeScore),
          novelty: scoreNovelty(next.atom, nodes, input.queryTokens),
          scene_fit: scoreSceneFit(next.atom, input.sceneState),
          character_fit: scoreCharacterFit(next.atom, input.characterState),
          dramatic_value: scoreDramaticValue(next.atom)
        });
      }

      chains.push({
        id: `chain-${mode}-${seedAtom.id}`,
        mode,
        nodes,
        alive: true,
        cumulative_score: roundMetric(cumulativeScore)
      });
    }

    return chains.sort((left, right) => right.cumulative_score - left.cumulative_score);
  }

  private expandCandidates(input: {
    currentAtom: CompanionKnowledgeAtom;
    mode: ChainMode;
    atoms: CompanionKnowledgeAtom[];
    edges: CompanionAtomEdge[];
    queryTokens: string[];
    sceneState: CompanionSceneState;
    characterState?: CompanionCharacterCognitiveState;
    visitedAtomIds: Set<string>;
  }): ScoredCandidate[] {
    const weightedNeighbors = new Map<string, number>();

    for (const edge of input.edges) {
      if (edge.from_atom_id === input.currentAtom.id) {
        weightedNeighbors.set(
          edge.to_atom_id,
          Math.max(edge.weight, weightedNeighbors.get(edge.to_atom_id) ?? 0)
        );
      } else if (!edge.directional && edge.to_atom_id === input.currentAtom.id) {
        weightedNeighbors.set(
          edge.from_atom_id,
          Math.max(edge.weight, weightedNeighbors.get(edge.from_atom_id) ?? 0)
        );
      }
    }

    return input.atoms
      .filter((atom) => atom.id !== input.currentAtom.id && !input.visitedAtomIds.has(atom.id))
      .map((atom) => {
        const semantic = scoreSemanticTransition(input.currentAtom, atom, input.queryTokens);
        const graphWeight = weightedNeighbors.get(atom.id) ?? 0;
        const affordance = scoreAffordanceTransition(input.currentAtom, atom, input.queryTokens);
        const sceneFit = scoreSceneFit(atom, input.sceneState);
        const characterFit = scoreCharacterFit(atom, input.characterState);
        const novelty = scoreNovelty(
          atom,
          [...input.visitedAtomIds].map((atomId) => ({ atom_id: atomId })),
          input.queryTokens
        );
        const dramaticValue = scoreDramaticValue(atom);
        const modeScore = scoreModeWeight(
          input.mode,
          semantic,
          graphWeight,
          affordance,
          sceneFit,
          characterFit,
          novelty,
          dramaticValue
        );
        const stochasticNoise = deterministicNoise(
          `${input.mode}:${input.currentAtom.id}:${atom.id}`
        );
        const score = clamp01(modeScore + stochasticNoise * 0.03);

        return {
          atom,
          score,
          reasons: buildTransitionReasons({
            semantic,
            graphWeight,
            affordance,
            sceneFit,
            characterFit,
            dramaticValue
          })
        };
      })
      .filter((entry) => entry.score > 0.18)
      .sort((left, right) => right.score - left.score)
      .slice(0, 8);
  }

  private audit(input: {
    input: ReactiveNarrativeAnalysisInput;
    retrieval: RetrievalResult;
    chains: CompanionAssociativeChain[];
    atomsById: Map<string, CompanionKnowledgeAtom>;
    queryTokens: string[];
  }): CompanionReactiveTrace["audit"] {
    return universalAuditor.evaluate({
      query_text: input.input.query_text,
      query_tokens: input.queryTokens,
      retrieval: input.retrieval,
      chains: input.chains,
      atomsById: input.atomsById,
      scene_state: input.input.scene_state,
      character_state: input.input.character_state
    });
  }

  private direct(input: {
    input: ReactiveNarrativeAnalysisInput;
    retrieval: RetrievalResult;
    chains: CompanionAssociativeChain[];
    audit: CompanionReactiveTrace["audit"];
    queryTokens: string[];
  }): CompanionReactiveTrace["director"] {
    return reactiveStoryDirector.direct({
      query_text: input.input.query_text,
      query_tokens: input.queryTokens,
      retrieval: input.retrieval,
      chains: input.chains,
      audit: input.audit,
      scene_state: input.input.scene_state
    });
  }

  private planMomentum(input: {
    input: ReactiveNarrativeAnalysisInput;
    retrieval: RetrievalResult;
    chains: CompanionAssociativeChain[];
    audit: CompanionReactiveTrace["audit"];
    director: CompanionReactiveTrace["director"];
  }): CompanionReactiveTrace["momentum"] {
    return reactiveMomentumPlanner.plan({
      query_text: input.input.query_text,
      retrieval: {
        objective_hits: input.retrieval.objective_hits,
        affordance_hits: input.retrieval.affordance_hits
      },
      chains: input.chains,
      audit: input.audit,
      director: input.director
    });
  }
}

function buildGraphSummary(atoms: CompanionKnowledgeAtom[], edges: CompanionAtomEdge[]) {
  const atomsByScope = atoms.reduce<Record<string, number>>((summary, atom) => {
    summary[atom.scope] = (summary[atom.scope] ?? 0) + 1;
    return summary;
  }, {});
  const atomsByKind = atoms.reduce<Record<string, number>>((summary, atom) => {
    summary[atom.kind] = (summary[atom.kind] ?? 0) + 1;
    return summary;
  }, {});

  return {
    atom_count: atoms.length,
    edge_count: edges.length,
    atoms_by_scope: atomsByScope,
    atoms_by_kind: atomsByKind
  };
}

function matchesBucket(atom: CompanionKnowledgeAtom, bucket: RetrievalBucket): boolean {
  if (bucket === "affordance") {
    return atom.scope === "narrative" || atom.kind === "affordance";
  }

  return atom.scope === bucket;
}

function scoreAtom(
  atom: CompanionKnowledgeAtom,
  queryTokens: string[],
  bucket: RetrievalBucket,
  sceneState: CompanionSceneState,
  characterState?: CompanionCharacterCognitiveState
): ScoredCandidate {
  const surfaceTokens = uniqueTokens(`${atom.title} ${atom.surface_text} ${atom.tags.join(" ")}`);
  const canonicalTokens = uniqueTokens(
    `${atom.canonical_text} ${atom.semantic_tags.join(" ")} ${atom.tags.join(" ")}`
  );
  const affordanceTokens = uniqueTokens(
    `${atom.affordance_text} ${atom.affordance_tags.join(" ")} ${atom.tags.join(" ")}`
  );
  const surfaceMatch = tokenOverlapRatio(queryTokens, surfaceTokens);
  const canonicalMatch = tokenOverlapRatio(queryTokens, canonicalTokens);
  const affordanceMatch = tokenOverlapRatio(queryTokens, affordanceTokens);
  const lexicalScore = directLexicalScore(queryTokens, atom);
  const typePrior = scoreTypePrior(atom, bucket);
  const sceneFit = scoreSceneFit(atom, sceneState);
  const characterFit = scoreCharacterFit(atom, characterState);
  const score = clamp01(
    canonicalMatch * 0.4 +
      surfaceMatch * 0.2 +
      affordanceMatch * 0.2 +
      lexicalScore * 0.1 +
      typePrior * 0.05 +
      sceneFit * 0.03 +
      characterFit * 0.02
  );
  const reasons = [
    surfaceMatch > 0 ? `surface:${surfaceMatch.toFixed(2)}` : "",
    canonicalMatch > 0 ? `canonical:${canonicalMatch.toFixed(2)}` : "",
    affordanceMatch > 0 ? `affordance:${affordanceMatch.toFixed(2)}` : "",
    lexicalScore > 0 ? `lexical:${lexicalScore.toFixed(2)}` : "",
    sceneFit > 0.4 ? `scene-fit:${sceneFit.toFixed(2)}` : "",
    characterFit > 0.55 ? `character-fit:${characterFit.toFixed(2)}` : ""
  ].filter(Boolean);

  return { atom, score, reasons };
}

function scoreTypePrior(atom: CompanionKnowledgeAtom, bucket: RetrievalBucket): number {
  if (bucket === "affordance") {
    return atom.kind === "affordance" || atom.scope === "narrative" ? 1 : 0.45;
  }

  return atom.scope === bucket ? 1 : 0.3;
}

function directLexicalScore(queryTokens: string[], atom: CompanionKnowledgeAtom): number {
  const title = normalizeText(atom.title).toLowerCase();
  const tagSet = new Set(
    [...atom.tags, ...atom.semantic_tags, ...atom.affordance_tags].map((tag) =>
      tag.toLowerCase()
    )
  );
  const hits = queryTokens.filter((token) => title.includes(token) || tagSet.has(token)).length;
  return clamp01(hits / Math.max(1, Math.min(4, queryTokens.length)));
}

function scoreSemanticTransition(
  fromAtom: CompanionKnowledgeAtom,
  toAtom: CompanionKnowledgeAtom,
  queryTokens: string[]
): number {
  const fromTokens = uniqueTokens(
    `${fromAtom.canonical_text} ${fromAtom.surface_text} ${fromAtom.tags.join(" ")}`
  );
  const toTokens = uniqueTokens(
    `${toAtom.canonical_text} ${toAtom.surface_text} ${toAtom.tags.join(" ")}`
  );
  return clamp01(
    tokenOverlapRatio(fromTokens, toTokens) * 0.65 + tokenOverlapRatio(queryTokens, toTokens) * 0.35
  );
}

function scoreAffordanceTransition(
  fromAtom: CompanionKnowledgeAtom,
  toAtom: CompanionKnowledgeAtom,
  queryTokens: string[]
): number {
  const fromTokens = uniqueTokens(
    `${fromAtom.affordance_text} ${fromAtom.affordance_tags.join(" ")} ${fromAtom.tags.join(" ")}`
  );
  const toTokens = uniqueTokens(
    `${toAtom.affordance_text} ${toAtom.affordance_tags.join(" ")} ${toAtom.tags.join(" ")}`
  );
  return clamp01(
    tokenOverlapRatio(fromTokens, toTokens) * 0.7 + tokenOverlapRatio(queryTokens, toTokens) * 0.3
  );
}

function scoreSceneFit(atom: CompanionKnowledgeAtom, sceneState: CompanionSceneState): number {
  if (
    sceneState.location_atom_ids.includes(atom.id) ||
    sceneState.visible_atom_ids.includes(atom.id) ||
    sceneState.active_goal_ids.includes(atom.id) ||
    sceneState.active_tension_ids.includes(atom.id)
  ) {
    return 1;
  }

  if (sceneState.participant_ids.includes(atom.id)) {
    return 0.9;
  }

  return atom.scope === "scene" ? 0.65 : 0.35;
}

function scoreCharacterFit(
  atom: CompanionKnowledgeAtom,
  characterState?: CompanionCharacterCognitiveState
): number {
  if (!characterState) {
    return 0.5;
  }

  if (characterState.known_atom_ids.includes(atom.id)) {
    return 1;
  }

  if (
    characterState.active_goal_ids.includes(atom.id) ||
    characterState.belief_atom_ids.includes(atom.id)
  ) {
    return 0.85;
  }

  if (characterState.active_fear_ids.includes(atom.id)) {
    return 0.75;
  }

  return atom.scope === "objective" ? 0.35 : 0.55;
}

function scoreDramaticValue(atom: CompanionKnowledgeAtom): number {
  if (atom.kind === "affordance" || atom.scope === "narrative") {
    return 0.95;
  }

  if (atom.kind === "event" || atom.kind === "tension" || atom.kind === "goal") {
    return 0.85;
  }

  if (atom.kind === "rule" || atom.kind === "fact") {
    return 0.6;
  }

  return 0.45;
}

function scoreNovelty(
  atom: CompanionKnowledgeAtom,
  existingNodes: Array<{ atom_id: string }>,
  queryTokens: string[]
): number {
  const visited = new Set(existingNodes.map((node) => node.atom_id));

  if (visited.has(atom.id)) {
    return 0.1;
  }

  return clamp01(0.6 + tokenOverlapRatio(queryTokens, uniqueTokens(atom.affordance_text)) * 0.25);
}

function scoreModeWeight(
  mode: ChainMode,
  semantic: number,
  graphWeight: number,
  affordance: number,
  sceneFit: number,
  characterFit: number,
  novelty: number,
  dramaticValue: number
): number {
  switch (mode) {
    case "objective":
      return (
        semantic * 0.3 +
        graphWeight * 0.24 +
        sceneFit * 0.18 +
        affordance * 0.1 +
        novelty * 0.08 +
        dramaticValue * 0.1
      );
    case "subjective":
      return (
        characterFit * 0.28 +
        semantic * 0.22 +
        sceneFit * 0.18 +
        graphWeight * 0.12 +
        novelty * 0.08 +
        dramaticValue * 0.12
      );
    case "narrative":
      return (
        affordance * 0.28 +
        dramaticValue * 0.24 +
        novelty * 0.15 +
        semantic * 0.14 +
        sceneFit * 0.1 +
        graphWeight * 0.09
      );
    case "hybrid":
    default:
      return (
        semantic * 0.2 +
        graphWeight * 0.16 +
        affordance * 0.18 +
        sceneFit * 0.14 +
        characterFit * 0.12 +
        novelty * 0.08 +
        dramaticValue * 0.12
      );
  }
}

function buildTransitionReasons(input: {
  semantic: number;
  graphWeight: number;
  affordance: number;
  sceneFit: number;
  characterFit: number;
  dramaticValue: number;
}): string[] {
  return [
    input.semantic > 0.2 ? `semantic:${input.semantic.toFixed(2)}` : "",
    input.graphWeight > 0 ? `graph:${input.graphWeight.toFixed(2)}` : "",
    input.affordance > 0.2 ? `affordance:${input.affordance.toFixed(2)}` : "",
    input.sceneFit > 0.45 ? `scene-fit:${input.sceneFit.toFixed(2)}` : "",
    input.characterFit > 0.55 ? `character-fit:${input.characterFit.toFixed(2)}` : "",
    input.dramaticValue > 0.7 ? `dramatic:${input.dramaticValue.toFixed(2)}` : ""
  ].filter(Boolean);
}

function inferChainSource(
  atom: CompanionKnowledgeAtom,
  mode: ChainMode
): CompanionAssociativeChainNode["source"] {
  if (atom.kind === "affordance" || atom.scope === "narrative") {
    return mode === "narrative" ? "narrative" : "affordance";
  }

  return mode === "objective" ? "graph" : "dense";
}

function pickDeterministicCandidate(
  candidates: ScoredCandidate[],
  temperature: number,
  seed: string
): ScoredCandidate {
  const span = Math.max(1, Math.min(candidates.length, 1 + Math.round(temperature * 4)));
  const shortlisted = candidates.slice(0, span);
  const index = Math.min(
    shortlisted.length - 1,
    Math.floor(deterministicNoise(seed) * shortlisted.length)
  );
  return shortlisted[index] ?? candidates[0];
}

function tokenOverlapRatio(left: string[], right: string[]): number {
  if (left.length === 0 || right.length === 0) {
    return 0;
  }

  const rightSet = new Set(right);
  const shared = left.filter((token) => rightSet.has(token)).length;
  return clamp01(shared / Math.max(1, Math.min(left.length, right.length)));
}

function deterministicNoise(seed: string): number {
  let hash = 0;

  for (let index = 0; index < seed.length; index += 1) {
    hash = (hash * 31 + seed.charCodeAt(index)) >>> 0;
  }

  return (hash % 1000) / 1000;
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

export type { ReactiveNarrativeAnalysisInput };
