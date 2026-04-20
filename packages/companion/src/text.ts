const TOKEN_PATTERN = /[\p{L}\p{N}][\p{L}\p{N}_-]{1,}/gu;

export function normalizeText(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

export function tokenize(value: string): string[] {
  const matches = normalizeText(value).toLowerCase().match(TOKEN_PATTERN);
  return matches ?? [];
}

export function uniqueTokens(value: string): string[] {
  return [...new Set(tokenize(value))];
}

export function slugifyFragment(value: string): string {
  return normalizeText(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
