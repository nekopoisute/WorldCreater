# Dimension Workbench LLM Co-Writing Design

## Goal

Rebuild the 25-dimension workspace from a thin note editor into a structured worldbuilding workbench that supports:

- a stable 25-dimension framework rooted in the existing catalog
- three-layer authoring for every dimension: structure, essay board, evidence board
- LLM participation as a bounded co-writer instead of a silent auto-editor
- reviewable, progressively completable dimension records instead of summary-only notes

## Design Principles

- Dimensions are observation frameworks, not entity libraries.
- Entity cards answer "what exists in the world"; dimensions answer "why these things cohere".
- Every dimension must support both structured capture and long-form reasoning.
- LLM outputs always enter a suggestion workspace first; the user decides what becomes canonical.
- The existing 5-group, 25-dimension shape remains intact, with only small boundary corrections.

## 25-Dimension Framework

### World Foundations

- Origin Myth
- Physical Laws
- World Boundary
- Geographic Frame
- Era Pressure

### Order Systems

- Power Structure
- Social Contract
- Resource Flow
- Belief Ritual
- Knowledge System

### Life Texture

- Settlement Network
- Livelihood Cycle
- Language and Symbol
- Craft and Technology
- Ecology and Diet

### Conflict Network

- Faction Game
- Identity Friction
- Taboo and Law
- Hidden Truth
- External Pressure

### Narrative Engine

- Desire Hook
- Event Trigger
- Turning Path
- Wonder System
- Ending Pressure

## Three-Layer Dimension Model

Every dimension record is authored through three coordinated layers.

### 1. Structure Layer

Purpose:

- define boundaries
- expose dependencies
- support progress calculation
- support machine review and cross-dimension validation

Shared base fields:

- `thesis`
- `current_conclusion`
- `preconditions`
- `carriers`
- `main_tensions`
- `failure_effects`
- `affects`
- `depends_on`
- `open_points`

Each dimension then adds a small number of dimension-specific fields through template configuration.

### 2. Essay Layer

Purpose:

- hold long-form reasoning that cannot fit into inline field editing
- support dimensions such as wonder, belief, knowledge, and era pressure that read more like short essays or paper boards

Shared section pattern:

- `definition`
- `operation`
- `exceptions`
- `typical_scenes`
- `misreading`
- `narrative_value`

Templates may swap or extend these section IDs where needed, but the interaction remains section-based instead of one large freeform body.

### 3. Evidence Layer

Purpose:

- bind dimension claims to actual world entities
- make the dimension actionable and reviewable
- prevent dimensions from drifting into unsupported abstraction

Evidence groups:

- `direct`
- `indirect`
- `exception`

Each evidence row stores entity identity, entity kind, and a note explaining relevance.

## Boundary Adjustments

The framework keeps the original shape but tightens two boundaries:

- `Identity Friction` replaces a narrower class-only framing. It covers structural tension across status, legitimacy, origin, and social labeling without collapsing into an entity library.
- `Wonder System` replaces a purely visual "signature wonder" framing. The dimension now covers how wonders exist, are interpreted, are instrumentalized, and generate danger, myth, and story pressure.

## Template Configuration Model

Dimension differences are configuration-driven, not hardcoded into 25 separate pages.

```ts
type DimensionTemplateConfig = {
  id: string;
  title: string;
  groupId: string;
  groupLabel: string;
  emphasis: {
    structure: "high" | "medium" | "low";
    essay: "high" | "medium" | "low";
    evidence: "high" | "medium" | "low";
  };
  structureFields: string[];
  essaySections: string[];
  evidenceGroups: Array<"direct" | "indirect" | "exception">;
  reviewFocus: string[];
  starterQuestions: string[];
};
```

Supporting catalogs:

- field definitions: label, hint, control type
- essay section definitions: label, prompt hint
- evidence group definitions: label, allowed entity kinds

This allows the frontend to render one generic workbench while preserving strong per-dimension behavior.

## Dimension Record Schema

The current note-shaped record should evolve into a layered record.

```ts
type DimensionRecord = {
  dimension_id: string;
  title: string;
  summary: string;
  structure: Record<string, string | string[]>;
  essay: Record<string, string>;
  evidence: Array<{
    id: string;
    group_id: "direct" | "indirect" | "exception";
    entity_id: string;
    entity_kind:
      | "character"
      | "region"
      | "faction"
      | "event"
      | "rule"
      | "character-skill"
      | "ai-skill";
    note: string;
  }>;
  review: {
    status: "draft" | "needs-review" | "conflicted" | "stable";
    progress: number;
    last_reviewed_at?: string;
    issue_count: number;
  };
  llm_workspace: {
    structure_suggestions: Array<{
      field_id: string;
      value: string | string[];
      reason: string;
    }>;
    essay_suggestions: Array<{
      section_id: string;
      content: string;
      reason: string;
    }>;
    evidence_suggestions: Array<{
      entity_id: string;
      entity_kind: string;
      group_id: "direct" | "indirect" | "exception";
      reason: string;
    }>;
  };
  updated_at?: string;
};
```

### Migration Mapping

- existing `summary` remains as the directory and high-level summary field
- existing `linked_card_ids` migrate into `evidence` with default `group_id = "direct"`
- existing `unresolved_questions` migrate into `structure.open_points`
- progress is recalculated from structure, essay, evidence, and review rather than inferred from summary alone

## Workbench UI

The dimension page becomes a true workbench rather than a two-field note editor.

### Top Overview

Contains:

- dimension title
- group label
- summary
- review status
- progress
- save action
- quick anchors to structure, essay, evidence, review

### Structure Workspace

Characteristics:

- grid of field blocks instead of a long raw form
- empty or conflicting fields are visually highlighted
- each field supports targeted LLM suggestion intake

### Essay Workspace

Characteristics:

- section-based document workspace
- supports generate, expand, rewrite, and compress actions at section scope
- each section surfaces which evidence entries support it

### Evidence Workspace

Characteristics:

- split into direct, indirect, and exception groups
- supports entity search and manual binding
- supports LLM evidence suggestions and card creation suggestions

### Right-Side LLM Workspace

Persistent panel containing:

- structure suggestions
- essay suggestions
- evidence suggestions
- review findings

Every suggestion supports explicit adoption or dismissal.

## LLM Co-Writing Role

Chosen mode: layered co-writing, not auto-editing.

### Rules

- LLM may draft, expand, suggest, and critique.
- LLM may not silently overwrite canonical record content.
- LLM output is always staged in `llm_workspace` or the visible suggestion panel first.
- The user remains the final editor.

### Supported LLM Actions

- Generate structure draft
- Fill missing fields
- Generate essay draft
- Expand current essay section
- Suggest evidence
- Review current dimension

## LLM Interface Contracts

### Generate Structure Draft

Input:

- current dimension template
- current record
- related dimension summaries
- evidence card summaries

Output:

- field suggestions
- open questions
- warnings

### Fill Missing Fields

Input:

- current template
- current record
- explicit missing field IDs
- evidence card summaries

Output:

- field-specific suggestions only

### Generate Essay Draft

Input:

- structure data
- current essay data
- evidence card summaries

Output:

- per-section draft content
- supporting evidence IDs
- warnings

### Expand Current Section

Input:

- target section
- current section text
- structure data
- neighboring sections
- evidence card summaries

Output:

- rewritten section
- inserted claims
- supporting evidence IDs
- warnings

### Suggest Evidence

Input:

- current structure and essay
- entity index

Output:

- direct, indirect, and exception evidence candidates
- missing-card ideas

### Review Current Dimension

Input:

- current record
- related dimensions
- evidence cards

Output:

- typed issue list
- improvement suggestions

## Review and Progress Logic

Progress should no longer be a simple summary-plus-question score.

Recommended progress composition:

- structure completeness
- essay completeness
- evidence coverage
- review cleanliness

Status progression:

- `draft`: little content, incomplete structure
- `needs-review`: enough content exists but has not been reviewed recently
- `conflicted`: review finds contradictions, weak evidence, or boundary overreach
- `stable`: structure, essay, and evidence are coherent and reviewed

## Directory Page Upgrade

The 25-dimension catalog should display richer control signals for each dimension:

- title
- summary
- status
- structure completion
- essay completion
- evidence completion
- issue count
- open point count

This turns the dimension catalog into a control surface instead of a thin unresolved-question dashboard.

## Error Handling

- suggestion generation failures must not affect saved dimension content
- partial LLM outputs remain in the suggestion area only
- evidence recommendation must never auto-bind entities
- review findings are advisory until the user acts on them

## Testing

### Domain / Server

- dimension record schema parse and migration tests
- progress calculation tests
- template-driven validation tests
- LLM suggestion persistence separation tests

### API

- read and write layered dimension records
- store and retrieve suggestion workspace data
- action endpoints for each LLM operation
- review output shape validation

### Web

- structure layer rendering from templates
- essay section rendering and local editing
- evidence board grouping and search
- suggestion adoption flow
- review issue rendering
- directory progress and status summaries

## Recommended Implementation Order

1. Finalize `DimensionRecord` schema and migration from current note records.
2. Add template config support and supporting field/section registries.
3. Rebuild the dimension workspace UI into structure, essay, evidence, and review surfaces.
4. Upgrade the dimension catalog to show richer progress and status information.
5. Add LLM action contracts and staged suggestion persistence.
6. Add review workflows and cross-dimension conflict surfacing.
