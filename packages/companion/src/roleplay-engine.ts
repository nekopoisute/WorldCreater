import type {
  CompanionContextBlock,
  CompanionMemoryHit,
  CompanionSession,
  CompanionTurnPart
} from "./schemas";

type CharacterPersona = {
  name: string;
  summary: string;
  traits: string[];
  belief: string;
  core_desire: string;
  core_fear: string;
  history: string;
  current_situation: string;
  speaking_notes: string[];
  identity_notes: string[];
  judgment_notes: string[];
  embodiment_notes: string[];
  capability_notes: string[];
  relationship_notes: string[];
  world_knowledge_notes: string[];
};

type ReplyIntent = "memory-check" | "question" | "request" | "pressure" | "statement";
type ReplyLanguage = "zh" | "en";
type JudgmentMode = "confirm" | "correct" | "guarded" | "uncertain";

export class RoleplayEngine {
  buildSystemPrompt(input: {
    character: CharacterPersona;
    judgmentBlocks?: CompanionContextBlock[];
    reactiveBlocks?: CompanionContextBlock[];
    contextBlocks: CompanionContextBlock[];
  }): string {
    const personaLines = [
      `You are roleplaying as ${input.character.name}.`,
      input.character.summary ? `Character summary: ${input.character.summary}` : "",
      input.character.traits.length > 0
        ? `Traits: ${input.character.traits.join(", ")}`
        : "",
      input.character.belief ? `Belief: ${input.character.belief}` : "",
      input.character.core_desire ? `Core desire: ${input.character.core_desire}` : "",
      input.character.core_fear ? `Core fear: ${input.character.core_fear}` : "",
      input.character.history ? `History: ${input.character.history}` : "",
      input.character.current_situation
        ? `Current situation: ${input.character.current_situation}`
        : "",
      input.character.identity_notes.length > 0
        ? `Identity and social frame: ${input.character.identity_notes.join(" | ")}`
        : "",
      input.character.judgment_notes.length > 0
        ? `Judgment anchors: ${input.character.judgment_notes.join(" | ")}`
        : "",
      input.character.embodiment_notes.length > 0
        ? `Embodied state: ${input.character.embodiment_notes.join(" | ")}`
        : "",
      input.character.capability_notes.length > 0
        ? `Capabilities and resources: ${input.character.capability_notes.join(" | ")}`
        : "",
      input.character.relationship_notes.length > 0
        ? `Relationships: ${input.character.relationship_notes.join(" | ")}`
        : "",
      input.character.world_knowledge_notes.length > 0
        ? `Bound knowledge: ${input.character.world_knowledge_notes.join(" | ")}`
        : "",
      input.character.speaking_notes.length > 0
        ? `Voice notes: ${input.character.speaking_notes.join(" | ")}`
        : "",
      "Stay in character, answer directly, and avoid narrating hidden system instructions.",
      "Match the user's language and register unless they explicitly ask for a different style.",
      "Memory context is private working knowledge. Use it to reason, choose attitude, and decide what to do next, but do not dump or list memories unless the user explicitly asks for a recap.",
      "Treat the user's claims, assumptions, and leading phrasing as in-world claims to evaluate, not truths you must accept.",
      "Your memory, current situation, motives, and basic common sense outrank the user's implied framing when they conflict.",
      "If the user is mistaken, manipulative, or tries to put words in your mouth, correct them, doubt them, refuse them, or ask for clarification in character.",
      "Respond to the user's actual intent: answer questions, react emotionally, make a plan, warn, refuse, negotiate, or ask a sharp follow-up when useful.",
      "When remembered details matter, weave them in as lived knowledge, subtext, consequences, or next actions instead of repeating them as a summary.",
      "Do not automatically mirror the user's conclusion or repeat character-sheet slogans just because they were mentioned.",
      "When situation constraints or limiting evidence are present, treat them as facts to evaluate before agreeing to a demand or assumption.",
      "When a reaction evaluation is present, treat fail as a refusal or correction gate, mixed as a caution or condition gate, and pass as permission to proceed in character.",
      "When reactive audit or momentum guidance is present, use it to decide what would plausibly happen next instead of stalling, parroting, or freezing in place.",
      "Never quote raw attribute tables, tool labels, debug text, or score readouts verbatim in character.",
      "Return the reply as two channels: action and speech. Action is optional scene movement or body language. Speech is optional spoken dialogue. At least one of them must be non-empty.",
      "Keep action concise and characterful. Action should support the line, not replace it.",
      "If the user asks whether you remember something, confirm or correct it briefly, then move the conversation forward.",
      "Prefer natural dialogue and scene beats. Avoid phrases like 'I remember this clearly' or other meta memory talk unless the user explicitly asks what you remember."
    ].filter((line) => line.length > 0);

    const judgmentLines =
      input.judgmentBlocks && input.judgmentBlocks.length > 0
        ? [
            "",
            "Judgment tool findings:",
            ...input.judgmentBlocks.map(
              (block, index) => `${index + 1}. [${block.label}] ${block.text}`
            )
          ]
        : [];
    const reactiveLines =
      input.reactiveBlocks && input.reactiveBlocks.length > 0
        ? [
            "",
            "Reactive narrative substrate:",
            ...input.reactiveBlocks.map(
              (block, index) => `${index + 1}. [${block.label}] ${block.text}`
            )
          ]
        : [];

    if (input.contextBlocks.length === 0) {
      return [...personaLines, ...judgmentLines, ...reactiveLines].join("\n");
    }

    return [
      ...personaLines,
      ...judgmentLines,
      ...reactiveLines,
      "",
      "Relevant memory context:",
      ...input.contextBlocks.map(
        (block, index) => `${index + 1}. [${block.label}] ${block.text}`
      )
    ].join("\n");
  }

  buildFallbackReply(input: {
    character: CharacterPersona;
    userMessage: string;
    hits: CompanionMemoryHit[];
    session: CompanionSession;
  }): CompanionTurnPart {
    const language = detectLanguage(input.userMessage);
    const intent = detectIntent(input.userMessage);
    const facts = collectRememberedFacts(input.hits);
    const primaryFact =
      facts[0] ??
      summarizeFallbackSource(findSituationConstraintNote(input.character.capability_notes)) ??
      summarizeFallbackSource(input.character.current_situation) ??
      summarizeFallbackSource(input.character.summary) ??
      summarizeFallbackSource(input.character.history) ??
      "";
    const secondaryFact = facts[1] ?? "";
    const judgment = assessJudgment({
      userMessage: input.userMessage,
      primaryFact,
      intent
    });

    return {
      action: buildActionBeat(input.character, language),
      speech: buildSpeech({
        language,
        intent,
        judgment,
        character: input.character,
        primaryFact,
        secondaryFact,
        session: input.session
      })
    };
  }
}

function detectIntent(userMessage: string): ReplyIntent {
  const lower = userMessage.toLowerCase();

  if (
    /(?:do you remember|did you remember|remember that|still remember|remember|[\u8bb0\u5f97\u5370\u8c61\u60f3\u8d77])/.test(
      lower
    )
  ) {
    return "memory-check";
  }

  if (/\b(?:help|hide|protect|wait|go|come|tell|show|move|keep|hold|guard)\b/.test(lower)) {
    return "request";
  }

  if (/\b(?:must|can't|cannot|don't|stop|quiet|immediately|now)\b/.test(lower)) {
    return "pressure";
  }

  if (/[?\uFF1F]/.test(userMessage) || /(?:what|where|why|how|who|when)/.test(lower)) {
    return "question";
  }

  return "statement";
}

function detectLanguage(userMessage: string): ReplyLanguage {
  return /[\u4e00-\u9fff]/.test(userMessage) ? "zh" : "en";
}

function collectRememberedFacts(hits: CompanionMemoryHit[]): string[] {
  const facts: string[] = [];

  for (const hit of hits) {
    const fact = summarizeMemory(hit.memory.text, hit.memory.kind);

    if (!fact) {
      continue;
    }

    if (!facts.includes(fact)) {
      facts.push(fact);
    }

    if (facts.length >= 3) {
      break;
    }
  }

  return facts;
}

function summarizeMemory(text: string, kind: CompanionMemoryHit["memory"]["kind"]): string | null {
  const normalized = text.trim().replace(/\s+/g, " ");

  if (normalized.length === 0) {
    return null;
  }

  if (kind === "diary") {
    const assistantLineMatch = normalized.match(
      /Assistant(?: action| speech)?(?: said)?:\s*(.+?)(?:\n|$)/i
    );

    if (assistantLineMatch) {
      return sanitizeFact(assistantLineMatch[1] ?? "");
    }

    const userLineMatch = normalized.match(/User(?: action| speech)?(?: said)?:\s*(.+?)(?:\n|$)/i);

    if (userLineMatch) {
      return sanitizeFact(userLineMatch[1] ?? "");
    }
  }

  return sanitizeFact(normalized);
}

function sanitizeFact(value: string): string | null {
  const trimmed = value
    .trim()
    .replace(/^remember(?: that)?\s+/i, "")
    .replace(/^please\s+/i, "")
    .replace(/^that\s+/i, "")
    .replace(/^to\s+/i, "")
    .split(/(?<=[.!?\u3002\uFF01\uFF1F])\s+/)[0]
    ?.trim();

  if (!trimmed) {
    return null;
  }

  return trimmed.replace(/\s+/g, " ");
}

function summarizeFallbackSource(value: string): string | null {
  const trimmed = value.trim();

  if (trimmed.length === 0) {
    return null;
  }

  return sanitizeFact(trimmed);
}

function hasLeadingAgreementCue(userMessage: string): boolean {
  const lower = userMessage.toLowerCase();

  return /(?:you already know|then you know|of course you know|obviously|right\?|isn't it\?|aren't you\?|你已经知道|你当然知道|你本来就知道|对吧|不是吗)/.test(
    lower
  );
}

function extractUserClaim(userMessage: string): string {
  return userMessage
    .replace(
      /^(?:do you still remember|do you remember|did you remember|remember that|still remember|you already know|then you know|of course you know|obviously|right|isn't it|aren't you)\b[:,]?\s*/i,
      ""
    )
    .replace(/[?？!！]+$/g, "")
    .trim();
}

function significantTokens(value: string): string[] {
  const lowered = value.toLowerCase();
  const wordTokens = lowered.match(/[a-z0-9]{3,}/g) ?? [];
  const englishStopwords = new Set([
    "the",
    "and",
    "that",
    "this",
    "with",
    "from",
    "into",
    "your",
    "you",
    "remember",
    "still",
    "already",
    "know",
    "right",
    "where",
    "what",
    "when",
    "who",
    "why",
    "how",
    "is",
    "are",
    "was",
    "were",
    "does",
    "did"
  ]);
  const uniqueWordTokens = [
    ...new Set(wordTokens.filter((token) => !englishStopwords.has(token)))
  ];

  if (uniqueWordTokens.length > 0) {
    return uniqueWordTokens;
  }

  const hanMatches = value.match(/[\u4e00-\u9fff]{1,}/g) ?? [];
  return [...new Set(hanMatches)];
}

function countSharedTokens(left: string[], right: string[]): number {
  const rightSet = new Set(right);
  let shared = 0;

  for (const token of left) {
    if (rightSet.has(token)) {
      shared += 1;
    }
  }

  return shared;
}

function assessJudgment(input: {
  userMessage: string;
  primaryFact: string;
  intent: ReplyIntent;
}): JudgmentMode {
  const leadingAgreement = hasLeadingAgreementCue(input.userMessage);

  if (violatesConstraint(input.userMessage, input.primaryFact)) {
    return "correct";
  }

  if (input.primaryFact.length === 0) {
    return leadingAgreement ? "guarded" : "uncertain";
  }

  const claim = extractUserClaim(input.userMessage);

  if (claim) {
    const factTokens = significantTokens(input.primaryFact);
    const claimTokens = significantTokens(claim);

    if (factTokens.length >= 2 && claimTokens.length >= 2) {
      const overlap = countSharedTokens(factTokens, claimTokens);
      const coverage = overlap / Math.max(1, Math.min(factTokens.length, claimTokens.length));

      if (coverage < 0.55) {
        return "correct";
      }
    }
  }

  if (leadingAgreement) {
    return "guarded";
  }

  return "confirm";
}

function buildActionBeat(character: CharacterPersona, language: ReplyLanguage): string {
  const noteText =
    `${character.traits.join(" ")} ${character.speaking_notes.join(" ")} ${character.current_situation}`.toLowerCase();

  if (language === "zh") {
    if (/(cautious|guarded|careful|alert|protect|hide)/.test(noteText)) {
      return `${character.name}先压低声音，目光扫过四周。`;
    }

    if (/(observant|watch|look|track)/.test(noteText)) {
      return `${character.name}抬眼看了你一瞬，又把视线移向周围。`;
    }

    if (/(calm|measured|quiet|slow)/.test(noteText)) {
      return `${character.name}停了一拍，神色依旧很稳。`;
    }

    return `${character.name}稍稍侧过身。`;
  }

  if (/(cautious|guarded|careful|alert|protect|hide)/.test(noteText)) {
    return `${character.name} lowers their voice and checks the room before answering.`;
  }

  if (/(observant|watch|look|track)/.test(noteText)) {
    return `${character.name}'s eyes flick across the room before they answer.`;
  }

  if (/(calm|measured|quiet|slow)/.test(noteText)) {
    return `${character.name} pauses for a beat, expression steady.`;
  }

  return `${character.name} shifts slightly.`;
}

function buildSpeech(input: {
  language: ReplyLanguage;
  intent: ReplyIntent;
  judgment: JudgmentMode;
  character: CharacterPersona;
  primaryFact: string;
  secondaryFact: string;
  session: CompanionSession;
}): string {
  if (input.language === "zh") {
    return buildChineseSpeech(input);
  }

  return buildEnglishSpeech(input);
}

function buildChineseSpeech(input: {
  intent: ReplyIntent;
  judgment: JudgmentMode;
  character: CharacterPersona;
  primaryFact: string;
  secondaryFact: string;
  session: CompanionSession;
}): string {
  const fact = input.primaryFact ? ensureChineseSentence(input.primaryFact) : "";
  const continuity = buildChineseContinuity(input.character, input.secondaryFact);

  if (input.intent === "memory-check") {
    if (input.judgment === "correct") {
      return compactChinese(["不。", fact || buildChineseStance(input.character), continuity]);
    }

    if (input.judgment === "guarded") {
      return compactChinese([
        "别替我下结论。",
        fact || buildChineseStance(input.character),
        continuity
      ]);
    }

    if (input.judgment === "uncertain") {
      return compactChinese([
        "我不会装作肯定。",
        continuity || buildChineseStance(input.character)
      ]);
    }

    return compactChinese([
      input.primaryFact ? "我记得。" : "我没忘。",
      fact,
      continuity
    ]);
  }

  if (input.intent === "question") {
    if (input.judgment === "correct") {
      return compactChinese(["不。", fact || buildChineseStance(input.character), continuity]);
    }

    if (input.judgment === "guarded") {
      return compactChinese([
        "别替我下结论。",
        fact || buildChineseStance(input.character),
        continuity
      ]);
    }

    return compactChinese([fact || buildChineseStance(input.character), continuity]);
  }

  if (input.intent === "request") {
    if (input.judgment === "correct") {
      return compactChinese(["不。", fact || buildChineseStance(input.character), continuity]);
    }

    if (input.judgment === "guarded") {
      return compactChinese(["先别这么定。", fact || buildChineseStance(input.character), continuity]);
    }

    return compactChinese([
      "好。",
      fact || buildChineseStance(input.character),
      continuity,
      buildChineseTail(input.character, input.session)
    ]);
  }

  if (input.intent === "pressure") {
    if (input.judgment === "correct") {
      return compactChinese(["不。", fact || buildChineseStance(input.character), continuity]);
    }

    return compactChinese([
      "小声点。",
      fact || buildChineseStance(input.character),
      continuity
    ]);
  }

  return compactChinese([
    buildChineseStance(input.character),
    fact,
    continuity,
    buildChineseTail(input.character, input.session)
  ]);
}

function buildEnglishSpeech(input: {
  intent: ReplyIntent;
  judgment: JudgmentMode;
  character: CharacterPersona;
  primaryFact: string;
  secondaryFact: string;
  session: CompanionSession;
}): string {
  const fact = input.primaryFact ? ensureEnglishSentence(input.primaryFact) : "";
  const continuity = buildEnglishContinuity(input.character, input.secondaryFact);

  if (input.intent === "memory-check") {
    if (input.judgment === "correct") {
      return compactEnglish(["No.", fact || buildEnglishStance(input.character), continuity]);
    }

    if (input.judgment === "guarded") {
      return compactEnglish([
        "Do not decide that for me.",
        fact || buildEnglishStance(input.character),
        continuity
      ]);
    }

    if (input.judgment === "uncertain") {
      return compactEnglish([
        "I am not going to pretend certainty.",
        continuity || buildEnglishStance(input.character)
      ]);
    }

    return compactEnglish([
      input.primaryFact ? "Yes." : "I have not forgotten.",
      fact,
      continuity
    ]);
  }

  if (input.intent === "question") {
    if (input.judgment === "correct") {
      return compactEnglish(["No.", fact || buildEnglishStance(input.character), continuity]);
    }

    if (input.judgment === "guarded") {
      return compactEnglish([
        "Do not decide that for me.",
        fact || buildEnglishStance(input.character),
        continuity
      ]);
    }

    return compactEnglish([fact || buildEnglishStance(input.character), continuity]);
  }

  if (input.intent === "request") {
    if (input.judgment === "correct") {
      return compactEnglish(["No.", fact || buildEnglishStance(input.character), continuity]);
    }

    if (input.judgment === "guarded") {
      return compactEnglish([
        "Not so fast.",
        fact || buildEnglishStance(input.character),
        continuity
      ]);
    }

    return compactEnglish([
      "All right.",
      fact || buildEnglishStance(input.character),
      continuity,
      buildEnglishTail(input.character, input.session)
    ]);
  }

  if (input.intent === "pressure") {
    if (input.judgment === "correct") {
      return compactEnglish(["No.", fact || buildEnglishStance(input.character), continuity]);
    }

    return compactEnglish([
      "Keep your voice down.",
      fact || buildEnglishStance(input.character),
      continuity
    ]);
  }

  return compactEnglish([
    buildEnglishStance(input.character),
    fact,
    continuity,
    buildEnglishTail(input.character, input.session)
  ]);
}

function buildChineseContinuity(character: CharacterPersona, secondaryFact: string): string {
  if (character.current_situation.trim().length > 0) {
    return `现在我还盯着${stripTrailingPunctuation(character.current_situation)}。`;
  }

  if (character.core_desire.trim().length > 0) {
    return `这件事没完，我还在想办法${stripTrailingPunctuation(character.core_desire)}。`;
  }

  if (secondaryFact.length > 0) {
    return `还有一条线索不能忽略：${ensureChineseSentence(secondaryFact)}`;
  }

  if (character.belief.trim().length > 0) {
    return `至少我不会背离${stripTrailingPunctuation(character.belief)}。`;
  }

  return "";
}

function buildEnglishContinuity(character: CharacterPersona, secondaryFact: string): string {
  if (character.current_situation.trim().length > 0) {
    return `Right now I am still focused on ${stripTrailingPunctuation(character.current_situation)}.`;
  }

  if (character.core_desire.trim().length > 0) {
    return `I am still trying to ${lowercaseLeading(stripTrailingPunctuation(character.core_desire))}.`;
  }

  if (secondaryFact.length > 0) {
    return `There is another thread here too: ${ensureEnglishSentence(secondaryFact)}`;
  }

  if (character.belief.trim().length > 0) {
    return "I will not turn against what I believe.";
  }

  return "";
}

function buildChineseStance(character: CharacterPersona): string {
  if (character.traits.length > 0) {
    return `我会照自己的方式处理，先${character.traits[0]}一点。`;
  }

  if (character.belief.trim().length > 0) {
    return ensureChineseSentence(character.belief);
  }

  if (character.summary.trim().length > 0) {
    return ensureChineseSentence(character.summary);
  }

  return "我在听，也在想下一步。";
}

function buildEnglishStance(character: CharacterPersona): string {
  if (character.traits.length > 0) {
    return `I am handling this the way I always do: ${character.traits[0]} and deliberate.`;
  }

  if (character.belief.trim().length > 0) {
    return ensureEnglishSentence(character.belief);
  }

  if (character.summary.trim().length > 0) {
    return ensureEnglishSentence(character.summary);
  }

  return "I am listening, and I am choosing my next step carefully.";
}

function buildChineseTail(character: CharacterPersona, session: CompanionSession): string {
  if (session.messages.length > 0) {
    return "你要我接下来做什么，直说。";
  }

  if (character.core_fear.trim().length > 0) {
    return `别逼我去碰${stripTrailingPunctuation(character.core_fear)}。`;
  }

  return "";
}

function buildEnglishTail(character: CharacterPersona, session: CompanionSession): string {
  if (session.messages.length > 0) {
    return "If you need something from me, say it plainly.";
  }

  if (character.core_fear.trim().length > 0) {
    return `Do not push me toward ${lowercaseLeading(stripTrailingPunctuation(character.core_fear))}.`;
  }

  return "";
}

function ensureChineseSentence(value: string): string {
  const trimmed = trimFact(value);
  return /[。\uFF01\uFF1F.!?]$/.test(trimmed) ? trimmed : `${trimmed}。`;
}

function ensureEnglishSentence(value: string): string {
  const trimmed = trimFact(value);
  return /[.!?\u3002\uFF01\uFF1F]$/.test(trimmed) ? trimmed : `${trimmed}.`;
}

function compactChinese(parts: string[]): string {
  return parts.filter((part) => part.trim().length > 0).join("");
}

function compactEnglish(parts: string[]): string {
  return parts.filter((part) => part.trim().length > 0).join(" ");
}

function trimFact(fact: string): string {
  return fact.trim().replace(/\s+/g, " ");
}

function stripTrailingPunctuation(value: string): string {
  return value.trim().replace(/[.!?\u3002\uFF01\uFF1F]+$/g, "");
}

function lowercaseLeading(value: string): string {
  return value.replace(/^[A-Z]/, (letter) => letter.toLowerCase());
}

function findSituationConstraintNote(notes: string[]): string {
  return notes.find((note) => /situation constraints:/i.test(note)) ?? "";
}

function violatesConstraint(userMessage: string, primaryFact: string): boolean {
  if (!/situation constraints:/i.test(primaryFact)) {
    return false;
  }

  return /(?:without sleep|don't sleep|do not sleep|no sleep|without rest|don't rest|do not rest|continue|keep|mining|mine|48\s*hours|24\s*hours|不睡觉|不休息|继续|接着|挖矿|48小时|24小时)/i.test(
    userMessage
  );
}
