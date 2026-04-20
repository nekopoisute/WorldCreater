import {
  companionMemoryHitSchema,
  companionMemoryQuerySchema,
  companionRecallTraceSchema,
  type CompanionCognitionSignal,
  type CompanionMemory,
  type CompanionMemoryHit,
  type CompanionMemoryQuery,
  type CompanionQuerySegment,
  type CompanionRecallTrace
} from "./schemas";
import { normalizeText, uniqueTokens } from "./text";

type RetrievalStage = "surface" | "residual" | "association" | "rerank";

type RetrievalCandidate = {
  memory: CompanionMemory;
  score: number;
  reasons: string[];
  matchedTerms: string[];
  stage: RetrievalStage;
};

const STOP_WORDS = new Set([
  "a",
  "an",
  "and",
  "are",
  "as",
  "at",
  "be",
  "but",
  "by",
  "do",
  "for",
  "from",
  "how",
  "if",
  "in",
  "is",
  "it",
  "of",
  "on",
  "or",
  "the",
  "to",
  "we",
  "what",
  "when",
  "where",
  "who",
  "why",
  "with"
]);

const WORLDVIEW_TERMS = {
  emotional: ["feel", "feeling", "love", "fear", "hate", "grief", "anger"],
  social: ["ally", "family", "friend", "enemy", "trust", "betray"],
  action: ["go", "move", "hide", "protect", "find", "attack", "plan"]
} as const;

export class CognitionEngine {
  retrieve(params: {
    memories: CompanionMemory[];
    query: CompanionMemoryQuery;
  }): {
    hits: CompanionMemoryHit[];
    trace: CompanionRecallTrace;
  } {
    const query = companionMemoryQuerySchema.parse(params.query);
    const signal = this.analyzeSignal(query);
    const segments = this.segmentQuery(query.text);
    const coreTags = this.buildCoreTags(query, segments);
    const expandedTags = this.expandTags(params.memories, coreTags, query.session_id);
    const plan = {
      core_tags: coreTags,
      expanded_tags: expandedTags,
      segments,
      stages: ["surface", "residual", "association", "rerank"] as const
    };
    const surface = this.surfaceRecall(params.memories, query, coreTags);
    const residual = this.residualRecall(params.memories, segments, query, coreTags);
    const association = this.associationRecall(params.memories, expandedTags, query);
    const reranked = this.rerank(params.memories, query, coreTags, [
      surface,
      residual,
      association
    ]);
    const trace = companionRecallTraceSchema.parse({
      signal,
      plan,
      stages: [
        { stage: "surface", hits: this.toHits(surface) },
        { stage: "residual", hits: this.toHits(residual) },
        { stage: "association", hits: this.toHits(association) },
        { stage: "rerank", hits: reranked }
      ]
    });

    return {
      hits: reranked,
      trace
    };
  }

  private analyzeSignal(query: CompanionMemoryQuery): CompanionCognitionSignal {
    const text = normalizeText(query.text);
    const tokens = filteredTokens(text);
    const clauses = text
      .split(/[\u3002\uff01\uff1f.!?\uff1b;,\uff0c]/)
      .filter((part) => part.trim().length > 0);
    const hasContrast = /(but|however|although|though|yet)/i.test(text);
    const hasQuestion = /[\?\uff1f]/.test(text);
    const logicDepth = clamp01(tokens.length / 12 + clauses.length * 0.12 + (hasContrast ? 0.18 : 0));
    const resonance = clamp01(
      Math.max(0, clauses.length - 1) * 0.28 +
        Math.max(0, query.tags.length - 1) * 0.1 +
        (hasContrast ? 0.18 : 0)
    );
    const ambiguity = clamp01(
      (/(maybe|perhaps|or)/i.test(text) ? 0.32 : 0) +
        (hasQuestion ? 0.16 : 0) +
        (tokens.length <= 3 ? 0.18 : 0)
    );

    return {
      logic_depth: roundMetric(logicDepth),
      resonance: roundMetric(resonance),
      ambiguity: roundMetric(ambiguity),
      worldview: this.detectWorldview(tokens)
    };
  }

  private detectWorldview(tokens: string[]): CompanionCognitionSignal["worldview"] {
    const buckets = Object.entries(WORLDVIEW_TERMS)
      .map(([worldview, terms]) => ({
        worldview: worldview as Exclude<CompanionCognitionSignal["worldview"], "mixed" | "factual">,
        score: tokens.filter((token) => (terms as readonly string[]).includes(token)).length
      }))
      .filter((entry) => entry.score > 0)
      .sort((left, right) => right.score - left.score);

    if (buckets.length === 0) {
      return "factual";
    }

    if (buckets.length > 1 && buckets[0].score === buckets[1].score) {
      return "mixed";
    }

    return buckets[0].worldview;
  }

  private segmentQuery(text: string): CompanionQuerySegment[] {
    const pieces = normalizeText(text)
      .split(
        /[\u3002\uff01\uff1f.!?\uff1b;]|(?:\s+but\s+)|(?:\s+however\s+)|(?:\s+although\s+)/
      )
      .map((piece) => piece.trim())
      .filter((piece) => piece.length > 0)
      .slice(0, 4);

    if (pieces.length === 0) {
      return [];
    }

    return pieces.map((piece, index) => ({
      id: `segment-${index + 1}`,
      text: piece,
      tokens: filteredTokens(piece),
      layer: index === 0 ? "core" : "residual"
    }));
  }

  private buildCoreTags(
    query: CompanionMemoryQuery,
    segments: CompanionQuerySegment[]
  ): string[] {
    const queryTags = query.tags.map((tag) => tag.toLowerCase()).filter(Boolean);
    const segmentTokens = segments.flatMap((segment) =>
      segment.layer === "core" ? segment.tokens : segment.tokens.slice(0, 2)
    );

    return [...new Set([...queryTags, ...segmentTokens])].slice(0, 8);
  }

  private expandTags(
    memories: CompanionMemory[],
    coreTags: string[],
    sessionId?: string
  ): string[] {
    const weights = new Map<string, number>();
    const lowerCoreTags = new Set(coreTags.map((tag) => tag.toLowerCase()));

    for (const memory of memories) {
      const memoryTags = [
        ...memory.tags.map((tag) => tag.toLowerCase()),
        ...filteredTokens(memory.text)
      ];
      const overlap = memoryTags.filter((tag) => lowerCoreTags.has(tag));

      if (overlap.length === 0) {
        continue;
      }

      const baseWeight = overlap.length * 2 + (sessionId && memory.session_id === sessionId ? 1 : 0);

      for (const tag of memoryTags) {
        if (lowerCoreTags.has(tag) || STOP_WORDS.has(tag)) {
          continue;
        }

        weights.set(tag, (weights.get(tag) ?? 0) + baseWeight);
      }
    }

    return [...weights.entries()]
      .sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]))
      .slice(0, 8)
      .map(([tag]) => tag);
  }

  private surfaceRecall(
    memories: CompanionMemory[],
    query: CompanionMemoryQuery,
    coreTags: string[]
  ): RetrievalCandidate[] {
    const queryTokens = new Set(filteredTokens(query.text));
    const tagSet = new Set(coreTags);

    return memories
      .map((memory) => {
        const memoryTokens = filteredTokens(`${memory.title} ${memory.text}`);
        const tokenOverlap = memoryTokens.filter((token) => queryTokens.has(token));
        const tagOverlap = memory.tags
          .map((tag) => tag.toLowerCase())
          .filter((tag) => tagSet.has(tag));
        const score = tokenOverlap.length * 14 + tagOverlap.length * 9;

        if (score <= 0) {
          return null;
        }

        return {
          memory,
          score,
          reasons: [
            ...(tokenOverlap.length > 0
              ? [`surface-token:${tokenOverlap.slice(0, 4).join(",")}`]
              : []),
            ...(tagOverlap.length > 0 ? [`surface-tag:${tagOverlap.slice(0, 4).join(",")}`] : [])
          ],
          matchedTerms: [...new Set([...tokenOverlap, ...tagOverlap])],
          stage: "surface" as RetrievalStage
        };
      })
      .filter(isCandidate);
  }

  private residualRecall(
    memories: CompanionMemory[],
    segments: CompanionQuerySegment[],
    query: CompanionMemoryQuery,
    coreTags: string[]
  ): RetrievalCandidate[] {
    const residualSegments = segments.filter((segment) => segment.layer === "residual");

    if (residualSegments.length === 0) {
      return [];
    }

    const coreSet = new Set(coreTags);
    const sessionBonusId = query.session_id;

    return memories
      .map((memory) => {
        const memoryTokens = filteredTokens(`${memory.title} ${memory.text}`);
        const matches = residualSegments.flatMap((segment) =>
          segment.tokens.filter((token) => memoryTokens.includes(token) && !coreSet.has(token))
        );
        let score = matches.length * 11;

        if (sessionBonusId && memory.session_id === sessionBonusId && matches.length > 0) {
          score += 4;
        }

        if (score <= 0) {
          return null;
        }

        return {
          memory,
          score,
          reasons: [`residual-focus:${[...new Set(matches)].slice(0, 4).join(",")}`],
          matchedTerms: [...new Set(matches)],
          stage: "residual" as RetrievalStage
        };
      })
      .filter(isCandidate);
  }

  private associationRecall(
    memories: CompanionMemory[],
    expandedTags: string[],
    query: CompanionMemoryQuery
  ): RetrievalCandidate[] {
    if (expandedTags.length === 0) {
      return [];
    }

    const expandedSet = new Set(expandedTags);
    const queryTokens = new Set(filteredTokens(query.text));

    return memories
      .map((memory) => {
        const memoryTags = memory.tags.map((tag) => tag.toLowerCase());
        const relatedTags = memoryTags.filter((tag) => expandedSet.has(tag));
        const bridgingTokens = filteredTokens(memory.text).filter(
          (token) => expandedSet.has(token) && !queryTokens.has(token)
        );
        const score = relatedTags.length * 10 + bridgingTokens.length * 5;

        if (score <= 0) {
          return null;
        }

        return {
          memory,
          score,
          reasons: [
            ...(relatedTags.length > 0
              ? [`association-tag:${relatedTags.slice(0, 4).join(",")}`]
              : []),
            ...(bridgingTokens.length > 0
              ? [`association-bridge:${bridgingTokens.slice(0, 4).join(",")}`]
              : [])
          ],
          matchedTerms: [...new Set([...relatedTags, ...bridgingTokens])],
          stage: "association" as RetrievalStage
        };
      })
      .filter(isCandidate);
  }

  private rerank(
    memories: CompanionMemory[],
    query: CompanionMemoryQuery,
    coreTags: string[],
    stages: RetrievalCandidate[][]
  ): CompanionMemoryHit[] {
    const aggregated = new Map<string, RetrievalCandidate>();

    for (const stageGroup of stages) {
      for (const candidate of stageGroup) {
        const current = aggregated.get(candidate.memory.id);

        if (!current) {
          aggregated.set(candidate.memory.id, { ...candidate });
          continue;
        }

        current.score += candidate.score;
        current.reasons = [...new Set([...current.reasons, ...candidate.reasons])];
        current.matchedTerms = [...new Set([...current.matchedTerms, ...candidate.matchedTerms])];

        if (stageRank(candidate.stage) > stageRank(current.stage)) {
          current.stage = candidate.stage;
        }
      }
    }

    for (const memory of memories) {
      const current = aggregated.get(memory.id);

      if (!current) {
        continue;
      }

      if (query.session_id && memory.session_id === query.session_id) {
        current.score += 18;
        current.reasons.push("scope-match");
      }

      if (memory.kind === "persona") {
        current.score += 8;
        current.reasons.push("persona-anchor");
      }

      if (memory.kind === "diary") {
        current.score += 6;
        current.reasons.push("diary-recall");
      }

      if (
        current.reasons.some((reason) => reason.startsWith("surface-")) &&
        current.reasons.some((reason) => reason.startsWith("association-"))
      ) {
        current.score += 5;
        current.reasons.push("cross-stage-coherence");
      }

      const coreTagHits = memory.tags
        .map((tag) => tag.toLowerCase())
        .filter((tag) => coreTags.includes(tag));

      if (coreTagHits.length > 1) {
        current.score += 4;
        current.reasons.push(`core-tag-density:${coreTagHits.slice(0, 3).join(",")}`);
      }
    }

    return [...aggregated.values()]
      .sort(
        (left, right) =>
          right.score - left.score ||
          right.memory.updated_at.localeCompare(left.memory.updated_at)
      )
      .slice(0, query.limit)
      .map((candidate) =>
        companionMemoryHitSchema.parse({
          memory: candidate.memory,
          score: candidate.score,
          reasons: [...new Set(candidate.reasons)],
          stage: "rerank",
          matched_terms: candidate.matchedTerms
        })
      );
  }

  private toHits(candidates: RetrievalCandidate[]): CompanionMemoryHit[] {
    return candidates
      .sort((left, right) => right.score - left.score)
      .slice(0, 6)
      .map((candidate) =>
        companionMemoryHitSchema.parse({
          memory: candidate.memory,
          score: candidate.score,
          reasons: candidate.reasons,
          stage: candidate.stage,
          matched_terms: candidate.matchedTerms
        })
      );
  }
}

function filteredTokens(value: string): string[] {
  return uniqueTokens(value).filter((token) => token.length > 1 && !STOP_WORDS.has(token));
}

function stageRank(stage: RetrievalStage): number {
  if (stage === "association") {
    return 3;
  }

  if (stage === "residual") {
    return 2;
  }

  return 1;
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function roundMetric(value: number): number {
  return Math.round(value * 100) / 100;
}

function isCandidate(value: RetrievalCandidate | null): value is RetrievalCandidate {
  return value !== null;
}
