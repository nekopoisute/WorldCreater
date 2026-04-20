# WorldCreator

Local-first worldbuilding workbench for building worlds as structured knowledge, character memory, reactive dialogue, maps, packs, and suggestion-safe AI workflows.

## Current Focus

This version is centered on a single integrated worldbuilding workspace:

- World dashboard and card-based knowledge editing
- Twenty-five-dimension worldbuilding framework
- Character profile, portrait, memory, dialogue, and reactive roleplay
- Map library and map editor
- Pack graph, generation records, AI skill library, and character skill library
- Local-first persistence with API-backed assets and data files

## Project Structure

```text
apps/
  api/        Fastify API, route layer, image generation, world and character endpoints
  web/        React workbench UI, editors, dashboards, map tools, character tools

packages/
  domain/     Shared schemas, templates, map models, character grid and dimension definitions
  server/     File-based repositories and services for worlds, cards, characters, maps, packs
  llm/        Provider adapters and model-facing helpers
```

## Main Modules

### 1. World Workbench

- `WorldListPage`: create, open, and manage worlds
- `WorldDashboardPage`: show featured cards, dimension progress, and ready-to-continue work
- `CardPage` and type libraries: edit region, faction, event, item, flora, and custom cards

This is the entry layer for turning worldbuilding notes into reusable structured entities.

### 2. Dimension System

- `DimensionCatalogPage`: browse the twenty-five-dimension framework
- `DimensionPage`: edit summary, sections, evidence, and AI suggestion workspace
- `packages/domain/src/dimensions.ts`: shared catalog and dimension templates
- `packages/server/src/dimension-repository.ts`: persistence for dimension records

This module is the long-form worldbuilding backbone. It is designed for large-scale setting construction rather than loose note-taking.

### 3. Character System

- `CharacterLibraryPage`: character list and entry point
- `CharacterPage`: profile editor, grid inventory, portrait, and roleplay panel
- `character-profile-editor.tsx`: profile, attributes, relationships, inventory, portrait editing
- `character-roleplay-panel.tsx`: dialogue session, memory debug, reactive trace display
- `packages/server/src/character-repository.ts`: character persistence
- `apps/api/src/character-roleplay.ts`: roleplay, memory recall, reactive judgment, debug trace

This is currently one of the deepest modules in the project. It combines profile data, historical dialogue, memory retrieval, and reaction logic for more grounded character behavior.

### 4. Character Memory and Dialogue

- Dialogues are stored as persistent character conversation records
- Action and speech are split explicitly per turn
- Debug traces expose memory query, judgment calls, recall stages, and reactive state
- Generated portraits now persist as world assets instead of temporary external URLs

This layer is preparing the project for future character-to-character autonomous interaction and longer-running story progression.

### 5. Grid Inventory and Knowledge Binding

- Character inventory is presented as a visual grid system
- Grid entries can point to existing cards, entities, or profile-derived knowledge
- Legacy inventory and knowledge bindings are normalized through shared domain helpers

This module is intended to scale beyond simple item lists so that equipment, knowledge, and references can all be indexed from existing world content.

### 6. Map System

- `MapLibraryPage`: list and create maps
- `MapEditorPage`: edit regions, markers, settlements, resources, labels, and assets
- `map-canvas.tsx`, `map-toolbar.tsx`, `map-render.ts`: editor UI and rendering helpers
- `packages/domain/src/maps.ts` and `packages/server/src/map-repository.ts`: shared models and persistence

The map layer is meant to support world geography as a first-class system instead of static illustrations.

### 7. Packs, Skills, and Generation Workflow

- `PackWorkshopPage`: pack and graph-based content assembly
- `GenerationRecordsPage`: generated outputs and history
- `CharacterSkillLibraryPage` and `AiSkillLibraryPage`: reusable capability libraries
- `packages/server/src/pack-graph-*` and `generation-*`: execution and persistence

This is the automation layer that connects structured world data to reusable AI-assisted output pipelines.

### 8. API and Persistence

- Fastify API in `apps/api`
- File-based storage through `packages/server`
- Shared schema validation through `packages/domain`
- Image generation endpoints now materialize generated images into world asset files

The project is intentionally local-first: data is stored in the workspace, and AI is used as an assistant rather than as the system of record.

## Typical Workflow

1. Create a world from the world list.
2. Use the dashboard to identify the next high-value area to expand.
3. Build foundational dimensions and supporting cards.
4. Create characters, bind knowledge, and test reactive dialogue.
5. Add maps, locations, factions, events, items, and flora as reusable entities.
6. Assemble packs, skills, and generation flows for downstream writing or simulation.

## Scripts

- `npm install`
- `npm run dev`
- `npm run build`
- `npm run test`
- `npm run typecheck`
- `npx playwright test tests/e2e/worldbuilding.spec.ts`

## Local URLs

- Web: `http://127.0.0.1:5173`
- API: `http://127.0.0.1:3001`

## Notes

- The app is local-first and stores world data under the API data root.
- Some older repo-wide tests and type errors still exist outside the latest worktree focus; targeted image-generation and API-client checks for the current image persistence flow are passing.
