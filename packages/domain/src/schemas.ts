import { z } from "zod";

export const moduleTypeSchema = z.enum([
  "rule",
  "geography",
  "civilization",
  "derived-faction",
  "derived-character",
  "derived-event"
]);

export const moduleStatusSchema = z.enum(["draft", "stable", "conflicted"]);

export const moduleSourceSchema = z.object({
  kind: z.enum(["user", "llm", "derived"]),
  provider: z.string().optional(),
  model: z.string().optional(),
  created_at: z.string().datetime()
});

export const projectWorkspaceSchema = z.object({
  pinned_module_ids: z.array(z.string()).default([])
});

export const appSettingsSchema = z.object({
  provider: z.enum(["fake", "openai-compatible"]),
  baseUrl: z.string().url(),
  model: z.string().min(1),
  apiKey: z.string().min(1),
  preset: z.enum(["custom", "crazyrouter"]).default("custom"),
  updated_at: z.string().datetime()
});

export const projectManifestSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  summary: z.string().default(""),
  default_language: z.string().min(1),
  schema_version: z.number().int().positive(),
  created_at: z.string().datetime(),
  updated_at: z.string().datetime(),
  workspace: projectWorkspaceSchema.default({
    pinned_module_ids: []
  })
});

export const moduleSchema = z.object({
  id: z.string().min(1),
  type: moduleTypeSchema,
  title: z.string().min(1),
  summary: z.string().default(""),
  parent_id: z.string().nullable(),
  tags: z.array(z.string()),
  references: z.array(z.string()),
  constraints: z.array(z.string()),
  timeline: z
    .object({
      start: z.string().optional(),
      end: z.string().optional(),
      label: z.string().optional()
    })
    .optional(),
  status: moduleStatusSchema,
  content: z.string(),
  updated_at: z.string().datetime(),
  source: moduleSourceSchema
});

export type ProjectWorkspace = z.infer<typeof projectWorkspaceSchema>;
export type AppSettings = z.infer<typeof appSettingsSchema>;
export type ProjectManifest = z.infer<typeof projectManifestSchema>;
export type WorldModule = z.infer<typeof moduleSchema>;
