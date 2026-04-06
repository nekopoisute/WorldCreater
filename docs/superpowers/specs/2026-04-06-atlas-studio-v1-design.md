# Atlas Studio V1 Design

**Date:** 2026-04-06

**Status:** Approved for planning

## Goal

Turn the current prototype into a usable local-first worldbuilding application with:

- a document-centered project workspace
- real local settings for an OpenAI-compatible provider with a CrazyRouter preset
- page-level AI assistance, module derivation, and project-level review
- a product-quality UI that feels intentional instead of unfinished

## Product Scope

### In scope for V1

- Single-user local desktop/browser workflow
- Local filesystem persistence only
- Project list with create/open flow
- Project home that acts as the entry point to an Atlas Studio workspace
- Module pages with independent URLs and editable structured fields
- Embedded references to modules inside project home and page views
- Collection views for browsing pages by type or status
- Local settings page for provider, base URL, model, and API key
- OpenAI-compatible provider implementation with a built-in CrazyRouter preset
- Page AI actions:
  - completion and refinement suggestions
  - derived module suggestions from the current page
- Project AI actions:
  - semantic review across modules
  - deterministic consistency review merged with semantic findings
- Responsive desktop-first UI refresh for all major screens

### Out of scope for V1

- Multi-user collaboration
- Cloud sync
- Authentication and permissions
- Full block-based editor with arbitrary nested block types
- Realtime co-editing
- Version history and rollback UI
- Provider marketplace or multi-provider orchestration

## Product Principles

1. **Documents are the primary surface.** Structured modules still exist, but the user experiences the product through readable, navigable pages rather than a blank data shell.
2. **Modules remain canonical.** Each module is still a durable independent record with its own id, metadata, and file representation.
3. **Embedded references are views, not copies.** Project home and rich pages may surface module cards inline, but canonical edits still happen on the underlying module page.
4. **AI is a collaborator, never the source of truth.** Completion, derivation, and review produce suggestions or drafts that require user acceptance.
5. **Local-first includes credentials.** Provider settings are stored locally in this app, not in a cloud account.

## User Experience Summary

The user opens the app to a polished project list. After selecting a project, they land on a project home page instead of an empty editor. That page shows the current shape of the world: recent pages, pinned pages, collections, unresolved issues, and suggested next actions. From there, they open or create module pages.

Each module page is a focused document view with a strong writing surface, lightweight metadata editing, cross-reference management, and a right-side inspector for AI and review operations. The settings page allows the user to select an OpenAI-compatible endpoint, choose a model, store an API key locally, and use CrazyRouter as the default preset.

## Information Architecture

The application has four primary surfaces:

### 1. Project list

Responsibilities:

- create projects
- browse existing projects
- open a project
- surface high-level metadata such as title, summary, and update time

### 2. Project home

Responsibilities:

- serve as the default landing page for a project
- show recent modules, pinned modules, and collection shortcuts
- show project-level review issues and AI-derived follow-up suggestions
- provide the main creation entry points for new pages

### 3. Module page

Responsibilities:

- edit one canonical module
- display document content as the primary surface
- edit structured metadata alongside the document
- show references and parent/child relationships
- run page-level AI completion and derivation

### 4. Settings

Responsibilities:

- configure provider type
- set base URL
- set model
- store and update API key locally
- offer a one-click CrazyRouter preset for the OpenAI-compatible provider

## Workspace Model

The current prototype opens directly into a sparse three-column editor. V1 changes the model to a document workspace with two main states:

### Project home state

This is the default route after opening a project. It is not a dashboard in the administrative sense. It is a writing-oriented workspace overview with:

- project header and summary
- quick actions
- recent pages
- pinned pages
- collection cards
- unresolved issues
- suggested derived follow-up pages

### Module page state

This is the deep work state for editing a single page. It includes:

- title
- summary
- long-form content
- metadata fields such as type, tags, parent, references, constraints, and status
- right inspector for AI and review results

## Content Model

V1 keeps the existing module-first persistence model and extends presentation, not storage fundamentals.

Each module remains an independent canonical page with:

- `id`
- `type`
- `title`
- `summary`
- `content`
- `parent_id`
- `tags`
- `references`
- `constraints`
- `status`
- `source`

Additional derived view concepts are introduced at the application layer:

- `pinned`
  - project-home presentation flag
- `recent`
  - computed from edit timestamps
- `embedded references`
  - inline cards that point to canonical modules
- `collection membership`
  - computed from `type`, `status`, tags, or query filters

V1 does not introduce a full custom block schema. Embedded content is rendered from referenced modules rather than stored as separate editable block trees.

## Navigation

### Global navigation

- Projects
- Settings

### Project navigation

- Home
- All Pages
- Collections
- Review

### Page navigation

- Canonical page route for each module
- lightweight back-navigation to project home and collection context

Recommended routing shape:

```text
/
/settings
/projects/:projectId
/projects/:projectId/pages
/projects/:projectId/pages/:moduleId
/projects/:projectId/collections/:collectionId
/projects/:projectId/review
```

## Visual Direction

The UI direction is **Atlas Studio**.

Desired qualities:

- light theme with depth rather than flat white
- editorial/document feel in the main surface
- restrained product panels for metadata and AI
- strong typographic hierarchy
- visually distinct cards for collections, references, issues, and AI results
- desktop-first layout that collapses into a readable single-column mobile flow

The visual system should avoid:

- prototype-style empty beige canvases
- generic admin dashboard aesthetics
- visually noisy dark themes
- overly form-heavy editing that hides the writing surface

## Screen Design

### Project list

Structure:

- top bar with app identity and settings entry
- highlighted project creation panel
- grid/list of projects with rich metadata

Behavior:

- creating a project redirects to project home
- project cards show last updated time and summary

### Project home

Structure:

- compact left rail with collections and filters
- central document-style content stream
- light right rail for project status and provider context

Central sections:

- hero header with project title and quick actions
- recent pages
- pinned pages
- collections
- world gaps and review findings
- AI-derived next steps

Behavior:

- clicking a page card opens the module page
- clicking a collection opens filtered page browsing
- project-level review can be run from here

### Module page

Structure:

- central large writing column
- secondary metadata panel integrated near the page header or lower in the page
- right inspector for AI, references, and review findings

Primary interactions:

- edit title, summary, and content without leaving the page
- save changes explicitly
- edit tags, parent, references, and constraints
- apply AI field suggestions
- review page issues
- create derived page drafts from AI suggestions

### Settings

Structure:

- provider selection card
- endpoint configuration card
- model configuration card
- secure local credential input
- connection status / last saved state

Behavior:

- selecting the OpenAI-compatible provider reveals `baseUrl`, `model`, and `apiKey`
- choosing the CrazyRouter preset fills known defaults
- settings are saved locally and reused by the API layer

## AI Provider Design

V1 implements one real provider path:

- `OpenAI-compatible`

This provider includes:

- configurable `baseUrl`
- configurable `model`
- locally stored `apiKey`
- CrazyRouter preset values for a fast setup path

The provider abstraction remains in place so the app can add named adapters later, but V1 ships only the general OpenAI-compatible path as the real implementation. The existing fake provider may remain for tests and offline fallback scenarios.

## AI Capability Design

### 1. Page completion

Input:

- current module title, summary, type, content
- nearby references or linked context when available

Output:

- field suggestions
- content suggestions
- optional reference suggestions

Rules:

- suggestions are never auto-applied
- user can accept individual suggestions

### 2. Module derivation

Input:

- current module and its context

Output:

- candidate new modules
- draft metadata and summary for each candidate

Rules:

- generated modules first appear as reviewable draft cards
- user explicitly confirms creation of each draft module

### 3. Project review

Input:

- project metadata
- module summaries and structural relationships

Output:

- merged issue list from deterministic validation and LLM semantic review

Rules:

- deterministic issues remain clearly identified
- semantic issues must be labeled as AI findings
- project review runs from project-level entry points, not only from a single page

## Settings Persistence

Settings are stored locally by the application. They must persist across restarts on the same machine.

Minimum settings schema:

- `provider`
- `baseUrl`
- `model`
- `apiKey`
- `preset`

Requirements:

- API key is not embedded in frontend source
- frontend settings edits persist through the backend or local storage path chosen for the app
- the backend uses the saved settings when executing AI routes
- there is a clear empty-state message when provider settings are missing or invalid

## Backend Changes

The backend evolves from a fixed fake registry to a settings-aware AI execution layer.

Required backend responsibilities:

- load persisted settings
- validate settings before AI calls
- route AI requests through the OpenAI-compatible provider
- merge deterministic and semantic review results
- expose settings read/write APIs for the frontend

The backend should still support deterministic behavior when no provider is configured:

- review can still return rule-based issues
- AI-specific calls should return a clear configuration error

## Frontend Changes

The frontend must move from a prototype shell to a coherent product flow.

Required frontend responsibilities:

- provide a project-home entry point
- provide page and collection routing
- provide richer empty/loading/error states
- surface settings configuration clearly
- surface AI configuration problems as product messages instead of console-only failures
- keep the writing surface dominant on module pages

## Error Handling

The app must explicitly handle:

- missing provider settings
- invalid API key or endpoint errors
- failed network requests
- empty projects with no pages yet
- projects with no review issues
- AI calls returning no useful suggestions

UX expectations:

- errors appear in-page, near the affected workflow
- empty states are intentional and actionable
- transient loading states are visible

## Testing Strategy

V1 changes should be covered at three layers:

### API tests

- settings read/write behavior
- OpenAI-compatible provider request shaping
- project review behavior with and without provider settings
- graceful failures for invalid provider configuration

### Web tests

- project home renders expected sections
- module page editing and save behavior
- settings page persists values and restores them on reload
- AI actions show actionable results and errors

### End-to-end tests

- create a project and land on project home
- create or open a page from the project home
- save settings for the OpenAI-compatible provider
- run at least one AI action through a mocked provider path

## Migration Strategy

Current prototype behavior should be migrated incrementally:

1. preserve existing project and module file storage
2. add project-home and module-page routes
3. expand settings persistence
4. replace the fake-only AI path with a settings-aware provider path
5. restyle all major screens under the Atlas Studio visual system

## Success Criteria

V1 is successful when:

- opening a project leads to a useful project home instead of an empty shell
- module editing feels document-first and clearly usable
- settings allow the user to configure an OpenAI-compatible endpoint with a CrazyRouter preset
- AI completion, derivation, and project review all work through persisted local settings
- the UI feels like a coherent product rather than a scaffold
