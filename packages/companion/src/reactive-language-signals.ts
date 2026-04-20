const OFFER_TOKENS = [
  "hire",
  "coin",
  "coins",
  "gold",
  "pay",
  "reward",
  "price",
  "\u96c7\u4f63",
  "\u94dc\u5e01",
  "\u91d1\u5e01",
  "\u62a5\u916c",
  "\u4ef7\u94b1"
];

const CONFLICT_TOKENS = [
  "fight",
  "kill",
  "hit",
  "attack",
  "threat",
  "duel",
  "strike",
  "\u6253",
  "\u6740",
  "\u6597\u6bb4",
  "\u653b\u51fb",
  "\u5a01\u80c1"
];

const INSULT_TOKENS = [
  "coward",
  "weak",
  "useless",
  "liar",
  "trash",
  "\u5e9f\u7269",
  "\u6ca1\u672c\u4e8b",
  "\u5783\u573e",
  "\u9a97\u5b50"
];

const QUESTION_TOKENS = [
  "what",
  "where",
  "why",
  "how",
  "who",
  "when",
  "question",
  "\u5417",
  "\u4ec0\u4e48",
  "\u54ea\u91cc",
  "\u4e3a\u4f55",
  "\u600e\u4e48"
];

const GOAL_TOKENS = [
  "dragon",
  "treasure",
  "mountain",
  "journey",
  "find",
  "seek",
  "\u8d22\u5bcc",
  "\u5b9d\u85cf",
  "\u5c71\u8109",
  "\u51fa\u53d1",
  "\u5bfb\u627e",
  "\u5de8\u9f99"
];

export function queryHasOffer(queryTokens: string[], rawText = ""): boolean {
  return (
    queryTokens.some((token) => OFFER_TOKENS.includes(token)) ||
    /(?:\u96c7\u4f63|\u51fa\u4ef7|\u62a5\u916c|\u4ef7\u94b1|\u94dc\u5e01|\u91d1\u5e01)/.test(rawText)
  );
}

export function queryHasConflict(queryTokens: string[], rawText = ""): boolean {
  return (
    queryTokens.some((token) => CONFLICT_TOKENS.includes(token)) ||
    /(?:\u6253|\u6740|\u6597\u6bb4|\u653b\u51fb|\u5a01\u80c1)/.test(rawText)
  );
}

export function queryHasInsult(queryTokens: string[], rawText = ""): boolean {
  return (
    queryTokens.some((token) => INSULT_TOKENS.includes(token)) ||
    /(?:\u5e9f\u7269|\u6ca1\u672c\u4e8b|\u5783\u573e|\u9a97\u5b50)/.test(rawText)
  );
}

export function queryHasQuestion(queryTokens: string[], rawText = ""): boolean {
  return /[?\uff1f]/.test(rawText) || queryTokens.some((token) => QUESTION_TOKENS.includes(token));
}

export function queryHasGoalHook(queryTokens: string[], rawText = ""): boolean {
  return (
    queryTokens.some((token) => GOAL_TOKENS.includes(token)) ||
    /(?:\u8d22\u5bcc|\u5b9d\u85cf|\u5c71\u8109|\u51fa\u53d1|\u5bfb\u627e|\u5de8\u9f99)/.test(rawText)
  );
}

export function textHasPlaceHook(text: string): boolean {
  return /(?:mountain|range|road|journey|dragon|treasure|ruin|expedition|\u5c71\u8109|\u5de8\u9f99|\u5b9d\u85cf|\u9057\u8ff9|\u8fdc\u5f81)/i.test(
    text
  );
}
