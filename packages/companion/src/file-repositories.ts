import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import {
  companionDebugTraceSchema,
  companionDialogueSummarySchema,
  companionMemorySchema,
  companionSessionSchema,
  type CompanionDebugTrace,
  type CompanionDialogueSummary,
  type CompanionMemory,
  type CompanionSession
} from "./schemas";

type DialogueListOptions = {
  limit?: number;
  query?: string;
};

function isMissingFileError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "ENOENT"
  );
}

async function readJsonFile<T>(filePath: string): Promise<T | null> {
  try {
    const raw = await readFile(filePath, "utf-8");
    return JSON.parse(raw) as T;
  } catch (error) {
    if (isMissingFileError(error)) {
      return null;
    }

    throw error;
  }
}

async function writeJsonFile(filePath: string, value: unknown): Promise<void> {
  await mkdir(dirname(filePath), { recursive: true });
  await writeFile(filePath, JSON.stringify(value, null, 2));
}

export class FileCompanionRepository {
  constructor(private readonly rootDir: string) {}

  async loadMemories(): Promise<CompanionMemory[]> {
    const payload = await readJsonFile<unknown[]>(join(this.rootDir, "memories.json"));
    return Array.isArray(payload)
      ? payload.map((entry) => companionMemorySchema.parse(entry))
      : [];
  }

  async saveMemories(memories: CompanionMemory[]): Promise<void> {
    await writeJsonFile(join(this.rootDir, "memories.json"), memories);
  }

  async loadSession(sessionId: string): Promise<CompanionSession | null> {
    const payload = await readJsonFile<unknown>(join(this.rootDir, "sessions", `${sessionId}.json`));
    if (!payload) {
      return null;
    }

    const session = companionSessionSchema.parse(payload);
    await this.upsertDialogueSummary(buildDialogueSummary(session));
    return session;
  }

  async listSessions(options: DialogueListOptions = {}): Promise<CompanionDialogueSummary[]> {
    const query = options.query?.trim().toLowerCase() ?? "";
    const limit =
      typeof options.limit === "number" && Number.isFinite(options.limit)
        ? Math.max(1, Math.floor(options.limit))
        : undefined;
    const summaries = await this.ensureDialogueIndex();

    const filteredSummaries =
      query.length === 0
        ? summaries
        : summaries.filter((summary) => matchesDialogueSummary(summary, query));

    return typeof limit === "number" ? filteredSummaries.slice(0, limit) : filteredSummaries;
  }

  async saveSession(session: CompanionSession): Promise<void> {
    const parsedSession = companionSessionSchema.parse(session);
    await writeJsonFile(join(this.rootDir, "sessions", `${parsedSession.id}.json`), parsedSession);
    await this.upsertDialogueSummary(buildDialogueSummary(parsedSession));
  }

  async deleteSession(sessionId: string): Promise<void> {
    await Promise.all([
      rm(join(this.rootDir, "sessions", `${sessionId}.json`), { force: true }),
      rm(join(this.rootDir, "debug", sessionId), { recursive: true, force: true })
    ]);

    await this.removeDialogueSummary(sessionId);

    const memories = await this.loadMemories();
    const nextMemories = memories.filter((memory) => memory.session_id !== sessionId);

    if (nextMemories.length !== memories.length) {
      await this.saveMemories(nextMemories);
    }
  }

  async saveDebugTrace(sessionId: string, timestamp: string, trace: CompanionDebugTrace): Promise<void> {
    await writeJsonFile(
      join(this.rootDir, "debug", sessionId, `${timestamp.replace(/[:.]/g, "-")}.json`),
      companionDebugTraceSchema.parse(trace)
    );
  }

  private async ensureDialogueIndex(): Promise<CompanionDialogueSummary[]> {
    const payload = await readJsonFile<unknown[]>(join(this.rootDir, "dialogue-index.json"));

    if (Array.isArray(payload)) {
      return sortDialogueSummaries(
        payload.map((entry) => companionDialogueSummarySchema.parse(entry))
      );
    }

    return this.rebuildDialogueIndex();
  }

  private async rebuildDialogueIndex(): Promise<CompanionDialogueSummary[]> {
    let entries: string[] = [];

    try {
      entries = await readdir(join(this.rootDir, "sessions"));
    } catch (error) {
      if (!isMissingFileError(error)) {
        throw error;
      }
    }

    const summaries: CompanionDialogueSummary[] = [];

    for (const entry of entries) {
      if (!entry.endsWith(".json")) {
        continue;
      }

      const payload = await readJsonFile<unknown>(join(this.rootDir, "sessions", entry));

      if (!payload) {
        continue;
      }

      const session = companionSessionSchema.parse(payload);
      summaries.push(buildDialogueSummary(session));
    }

    const nextSummaries = sortDialogueSummaries(summaries);
    await writeJsonFile(join(this.rootDir, "dialogue-index.json"), nextSummaries);
    return nextSummaries;
  }

  private async upsertDialogueSummary(summary: CompanionDialogueSummary): Promise<void> {
    const current = await this.ensureDialogueIndex();
    const next = sortDialogueSummaries([
      summary,
      ...current.filter((entry) => entry.id !== summary.id)
    ]);

    await writeJsonFile(join(this.rootDir, "dialogue-index.json"), next);
  }

  private async removeDialogueSummary(sessionId: string): Promise<void> {
    const current = await this.ensureDialogueIndex();
    const next = current.filter((entry) => entry.id !== sessionId);

    if (next.length !== current.length) {
      await writeJsonFile(join(this.rootDir, "dialogue-index.json"), next);
    }
  }
}

function buildDialogueSummary(session: CompanionSession): CompanionDialogueSummary {
  return companionDialogueSummarySchema.parse({
    id: session.id,
    character_id: session.character_id,
    title: deriveSessionTitle(session),
    scene: session.metadata.scene,
    time_label: session.metadata.time_label,
    participants: session.metadata.participants,
    references: session.metadata.references,
    message_count: session.messages.length,
    last_preview: deriveLastPreview(session),
    created_at: session.created_at,
    updated_at: session.updated_at
  });
}

function deriveSessionTitle(session: CompanionSession): string {
  const explicitTitle = session.metadata.title.trim();

  if (explicitTitle.length > 0) {
    return explicitTitle;
  }

  const previewSource = deriveLastPreview(session);

  if (previewSource.length > 0) {
    return previewSource.slice(0, 36);
  }

  return "New Dialogue";
}

function deriveLastPreview(session: CompanionSession): string {
  const lastMessage = [...session.messages].reverse().find(
    (message) => message.speech.trim().length > 0 || message.action.trim().length > 0
  );

  if (!lastMessage) {
    return "";
  }

  if (lastMessage.speech.trim().length > 0) {
    return lastMessage.speech.trim();
  }

  return lastMessage.action.trim();
}

function sortDialogueSummaries(
  summaries: CompanionDialogueSummary[]
): CompanionDialogueSummary[] {
  return [...summaries].sort(
    (left, right) => Date.parse(right.updated_at) - Date.parse(left.updated_at)
  );
}

function matchesDialogueSummary(summary: CompanionDialogueSummary, query: string): boolean {
  const haystack = [
    summary.title,
    summary.scene,
    summary.time_label,
    summary.participants,
    summary.last_preview,
    ...summary.references.map((reference) => reference.name)
  ]
    .join("\n")
    .toLowerCase();

  return haystack.includes(query);
}
