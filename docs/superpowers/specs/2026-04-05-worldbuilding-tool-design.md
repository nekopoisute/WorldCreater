# LLM Worldbuilding Tool Design

**Date:** 2026-04-05

**Status:** Approved for planning

## Goal

Build a local-first web tool for worldbuilding that combines three capabilities in one structured workflow:

- LLM-assisted completion of worldbuilding modules
- rule-based and LLM-assisted consistency review
- modular creation and reuse of worldbuilding assets

The first version is a unified product, not three separate tools. It uses a main hierarchy plus cross-references, with `rules`, `geography`, and `civilizations` as first-class module types.

## Product Scope

### In scope for V1

- Multi-project local web application
- Local project directories as the source of truth
- Structured module cards for `rules`, `geography`, and `civilizations`
- Main hierarchy navigation with cross-reference support
- Manual LLM actions for completion, review, and derivation
- Deterministic validation plus LLM semantic review
- Derived draft modules for `factions`, `characters`, and `events`
- Provider abstraction layer with pluggable implementations

### Out of scope for V1

- Online deployment
- Realtime collaboration
- Continuous autonomous AI editing
- Graph-first visual editor
- Full first-class editing support for `factions`, `characters`, and `events`
- Template marketplace
- Roles and permissions

## Product Principles

1. **Files are the source of truth.** The application may build indexes and caches, but canonical project data lives in project files.
2. **LLM output is always a suggestion first.** AI never silently overwrites canonical worldbuilding content.
3. **Structure first, prose second.** Every module must be programmatically understandable before it is richly descriptive.
4. **One workspace, three capabilities.** Completion, correction, and modular composition live in one editor workflow.
5. **Local-first by default.** The product runs on the user's machine and keeps project ownership local.

## System Shape

The application is a local-started web product with two main surfaces:

- a project list for managing multiple world projects
- a project workspace for editing, reviewing, and expanding structured modules

Internally it is split into three layers:

### 1. File layer

Stores project metadata and module cards on disk. This layer is the only durable source of truth.

### 2. Runtime index layer

Builds an in-memory representation from project files:

- main hierarchy tree
- cross-reference graph
- tag index
- validation support indexes
- search support indexes

This layer is disposable and can be rebuilt from files at any time.

### 3. Capability layer

Consumes the runtime index to provide:

- completion suggestions
- consistency review
- module derivation
- provider-backed LLM operations

## Project Model

Each world is stored as its own project directory.

Recommended V1 structure:

```text
<project-root>/
  project.json
  modules/
    rules/
    geography/
    civilizations/
  derived/
    factions/
    characters/
    events/
  indexes/
  assets/
```

### Directory responsibilities

- `project.json`
  - project id
  - project title
  - summary
  - default language
  - schema version
  - created/updated timestamps

- `modules/`
  - canonical first-class modules

- `derived/`
  - generated or user-promoted drafts that are not first-class in V1

- `indexes/`
  - rebuildable caches and runtime artifacts

- `assets/`
  - maps, images, references, and external media

## Module Model

V1 modules are structured cards with predictable fields. A module is not just a freeform document.

### Required fields

- `id`
- `type`
- `title`
- `summary`
- `parent_id`
- `tags`
- `references`
- `constraints`
- `status`
- `content`
- `source`

### Optional fields

- `timeline`

### Type set

First-class V1 types:

- `rule`
- `geography`
- `civilization`

Derived draft types:

- `derived-faction`
- `derived-character`
- `derived-event`

### Field intent

- `parent_id` defines the main hierarchy
- `references` defines horizontal relationships
- `constraints` captures applicability, limits, dependencies, or prohibitions
- `timeline` is present only when chronology matters
- `status` tracks authoring maturity such as `draft`, `stable`, or `conflicted`
- `source` records whether content was user-authored, LLM-suggested, or derived

### Modeling constraints for V1

To keep the schema stable and implementable:

- the main hierarchy uses only `parent_id`
- cross-links use only `references`
- specialized relationship types are deferred to later versions

## Workspace UX

The project workspace is a unified editor, not a chat-first interface.

### Left panel: hierarchy and navigation

- grouped under `rules`, `geography`, and `civilizations`
- supports hierarchy browsing
- highlights conflict state and draft state
- supports search and filtering
- supports create and reparent actions

### Center panel: module editor

- basic metadata editing
- structured field editing
- main prose/content editor
- related references display

### Right panel: intelligent actions

- `Complete`
- `Review`
- `Derive`
- recent AI result history

Every AI result is shown as granular suggestions, not as an opaque whole-document rewrite.

## Core User Flow

The V1 product must support this complete workflow:

`Create project -> create rule/geography/civilization cards -> fill core fields -> trigger LLM completion -> add cross-references -> run consistency review -> inspect repair suggestions -> save local project files`

This is the minimum viable loop. If a feature does not improve this loop directly, it should not block V1.

## Completion Capability

Completion is a manual action initiated from the workspace.

The system gathers:

- current module content
- referenced modules
- parent hierarchy context
- project-level context

Then it generates one or more structured outputs:

- `fieldSuggestions`
- `contentSuggestions`
- `referenceSuggestions`
- `childModuleSuggestions`

### Completion use cases

- fill missing structured fields
- expand a sparse module into fuller prose
- suggest missing relationships
- suggest likely child modules or adjacent modules

Completion must never write directly into canonical module files without explicit user acceptance.

## Review Capability

Review combines deterministic validation and LLM semantic analysis.

### Validation track

Checks objective problems such as:

- missing required fields
- broken references
- invalid `parent_id`
- incompatible constraints
- invalid type placement
- timeline contradictions within represented data

### LLM review track

Checks softer issues such as:

- worldview contradictions between modules
- implausible civilization-geography fit
- prose-level inconsistency
- narrative patchwork or internal friction across related modules

### Review output levels

- `error`: deterministic or severe issue that should be fixed
- `warning`: likely inconsistency or risky ambiguity
- `suggestion`: non-blocking improvement

Review results must point back to the relevant module and, when possible, the exact field or content section.

## Derivation Capability

Derived content lets the product express modular expansion without making every concept a first-class type in V1.

### Derivation examples

- from `rule`
  - doctrine or taboo draft
  - system branch
  - society constraint draft

- from `geography`
  - location-adapted civilization draft
  - resource or hazard draft
  - regional event seed

- from `civilization`
  - faction draft
  - event seed
  - character archetype draft

All derivation output lands in `derived/` and defaults to `draft` status.

## Backend Architecture

The backend runs locally and owns file access, indexing, validation, and LLM invocation.

Recommended service boundaries:

- `project service`
- `module repository`
- `index service`
- `validation service`
- `llm service`
- provider adapters

### Responsibilities

#### Project service

- create and list projects
- open project directories
- manage project metadata

#### Module repository

- read and write module files
- enforce schema
- manage ids and timestamps

#### Index service

- build hierarchy tree
- build reference graph
- provide search-ready views
- supply context for validation and LLM tasks

#### Validation service

- run deterministic checks
- return structured issues

#### LLM service

Exposes stable task-level methods such as:

- `completeModule`
- `reviewModule`
- `deriveModules`

The rest of the application should call these methods rather than provider-specific APIs.

## Provider Abstraction

V1 must support pluggable providers behind a unified internal interface.

Candidate adapters:

- `OpenAIAdapter`
- `OpenRouterAdapter`
- `OllamaAdapter`

### Provider contract

Inputs should remain stable across providers:

- task type
- current module
- related modules
- project context summary
- output shape constraints

Outputs must be normalized into product-level structures such as:

- `fieldSuggestions`
- `contentSuggestions`
- `referenceSuggestions`
- `issues`
- `derivedDrafts`

### Operational requirements

- show active provider and model in the UI
- show actionable failure states
- keep a recent operation record for user inspection

## Frontend Information Architecture

V1 frontend surfaces:

### 1. Project list

Used for:

- listing projects
- creating projects
- opening recent work
- showing high-level health and module counts

Each project card should show:

- title
- summary
- module count
- last edited time
- conflict summary

### 2. Project workspace

The main editing interface with three-panel layout:

- navigation tree
- module editor
- intelligent action panel

### 3. Settings surface

Used for:

- provider configuration
- default model selection
- project root preferences
- import/export controls
- schema version visibility

## Interaction Rules

- unsaved edits must be visible before navigation
- review issues must deep-link back to affected fields or content
- reference entries must be clickable and navigable
- AI suggestions must support partial acceptance
- search must support type filtering

## MVP Definition

V1 is complete when a user can:

1. create and open multiple local world projects
2. create and edit `rule`, `geography`, and `civilization` modules
3. organize modules in a main hierarchy
4. add cross-references between modules
5. trigger completion suggestions
6. run deterministic validation plus LLM review
7. inspect and partially accept suggested fixes or expansions
8. save everything back to local project files

## Testing Strategy

### 1. File and schema tests

Verify:

- project creation
- directory structure creation
- module serialization and deserialization
- schema enforcement
- invalid references and invalid states

### 2. Index and validation tests

Verify:

- hierarchy construction
- reference graph construction
- missing reference detection
- invalid parent detection
- constraint conflict detection

### 3. LLM integration tests

Verify:

- provider adapter normalization
- failure handling
- response shape stability
- compatibility with frontend consumption

LLM tests should not attempt to prove model intelligence. They should prove interface stability and product behavior around model calls.

## Delivery Phases

### Phase 1: Project and file foundation

- project management
- directory structure
- module schema
- module file read/write

### Phase 2: Workspace foundation

- project list page
- three-panel editor
- create/edit module flow
- reference navigation

### Phase 3: Indexing and deterministic review

- runtime indexes
- validation rules
- issue display and jump-to-source

### Phase 4: LLM features

- provider abstraction
- completion
- review
- derivation

### Phase 5: Product polish

- partial acceptance flows
- settings
- status indicators
- import/export finishing work

## Risks and Design Responses

### Risk: schema overgrowth

Response:

- keep V1 first-class types limited to three
- keep relationship modeling simple

### Risk: LLM suggestions become authoritative by accident

Response:

- suggestion-only AI actions
- explicit acceptance flow
- source tracking

### Risk: file-first design makes queries slow

Response:

- runtime index layer
- rebuildable caches under `indexes/`

### Risk: review results feel vague

Response:

- deterministic validation for objective issues
- structured output levels
- issue-to-field navigation

## Success Criteria

This design succeeds if the first shipped version behaves like a structured worldbuilding IDE:

- not a generic chat wrapper
- not a pure document editor
- not a graph toy without authoring discipline

It should let a user build a world project from structured modules, expand it with LLM assistance, detect contradictions, and keep the resulting canon in local files they fully control.
