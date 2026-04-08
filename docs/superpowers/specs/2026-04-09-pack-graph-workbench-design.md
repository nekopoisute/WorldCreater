# Pack Graph Workbench Design

## Context

The current pack workshop is built around a flat `CardPackRecord` with `card_ids`. That model cannot express the required workflow:

- a fixed `二十五维度` root node as the graph origin
- explicit `卡包输出节点`
- multiple referenced world entities participating in one story pack
- `AI skill` as a standalone execution node
- graph-only orchestration without duplicating entity data

The new feature is a graph-based story workbench. Its target workflow is:

`复数角色 + 地区/地图 + 时间线或事件 (+ 势力/组织, 二十五维度约束) -> 卡包输出节点 -> AI skill -> 剧情生成`

## Product Decisions

The following decisions are fixed for this design:

- Every graph has exactly one fixed `二十五维度根节点`.
- Every story execution must pass through an explicit `卡包输出节点`.
- Graph nodes reference existing entities by id. Graph nodes do not create temporary business entities.
- `AI skill` is a standalone node, not a property on the output node.
- Character skills are not standalone graph nodes. They remain embedded inside character cards.
- The first release uses mixed edge constraints:
  - common valid relationships are enforced
  - some non-standard edges may exist as warnings
  - invalid edges are ignored by resolution
- Minimum execution requirement:
  - at least 1 character
  - at least 1 region/map
  - at least 1 timeline or 1 event

## Goals

- Replace the list-based pack builder with a graph workbench.
- Separate interaction-layer concerns from data-layer concerns.
- Keep existing world entities as the source of truth.
- Resolve one output node into one structured story-generation context.
- Allow future expansion of node types without rewriting the whole workbench.

## Non-Goals

- No temporary graph-only business entities in the first release.
- No multi-step AI pipelines or chained AI skill execution in the first release.
- No auto-migration from legacy `packs/*.json`.
- No map-specific visual editor in the first release.
- No expansion of character skills into standalone child nodes.

## Architecture Overview

The system is split into two layers.

### Interaction Layer

The interaction layer owns:

- canvas pan, zoom, selection, deletion
- node placement and movement
- edge creation and removal
- keyboard shortcuts such as `Space`, `Esc`, `Delete`
- node rendering and node inspection
- output validation visibility
- AI execution trigger UI

The interaction layer does not own entity content. It only renders references and graph state.

### Data Layer

The data layer owns:

- graph document persistence
- graph node and edge schema
- entity reference resolution
- output-node reachability analysis
- edge validation and ignored-edge filtering
- minimum execution validation
- normalized story execution input assembly

The data layer does not own canvas interactions.

## Node Model

Nodes are grouped into three categories.

### System Nodes

- `dimension-root`
- `pack-output`

### Entity Reference Nodes

- `character-ref`
- `region-ref`
- `timeline-ref`
- `event-ref`
- `faction-ref`

### Execution Nodes

- `ai-skill-ref`

## Node Semantics

### `dimension-root`

- Exactly one per graph.
- Auto-created with a new graph.
- Cannot be deleted.
- Represents the single root of the story graph.
- Contains the internal state of the 25 dimensions.
- The 25 dimensions are represented inside the node, not as 25 separate graph nodes.

Suggested per-dimension UI state:

- `inactive`
- `active`
- `emphasized`

### `character-ref`

- References `CharacterProfileRecord.id`.
- Displays compact character summary data only.
- Embedded character skills remain display-only metadata inside the node.

### `region-ref`

- References `WorldCardRecord.id` where card type is `region`.
- UI label may use `地区/地图`.
- First release does not introduce a separate map domain entity.

### `timeline-ref`

- References a new first-class timeline entity.
- Required because graph nodes must reference existing entities rather than create temporary ones.

### `event-ref`

- References `WorldCardRecord.id` where card type is `event`.

### `faction-ref`

- References `WorldCardRecord.id` where card type is `faction`.
- UI label may use `势力/组织`.

### `pack-output`

- At least one per graph.
- Defines the inclusion boundary for one story pack.
- Only valid upstream nodes that reach this node participate in execution.

### `ai-skill-ref`

- References `AiSkillRecord.id`.
- Must connect to a `pack-output` node to execute.
- Determines how the current output context is transformed into a story draft.

## Edge Rules

The first release uses mixed constraints.

### Strongly Valid Edges

- `dimension-root -> character-ref`
- `dimension-root -> region-ref`
- `dimension-root -> timeline-ref`
- `dimension-root -> event-ref`
- `dimension-root -> faction-ref`
- `region-ref -> character-ref`
- `region-ref -> event-ref`
- `timeline-ref -> character-ref`
- `timeline-ref -> event-ref`
- `faction-ref -> character-ref`
- `faction-ref -> event-ref`
- `character-ref -> pack-output`
- `region-ref -> pack-output`
- `timeline-ref -> pack-output`
- `event-ref -> pack-output`
- `faction-ref -> pack-output`
- `pack-output -> ai-skill-ref`

### Warning Edges

Non-standard but still user-authored edges may be stored with warning status. They remain visible in the graph, but the resolver may ignore them if the relationship is unsupported by the current ruleset.

### Invalid Edges

Edges that violate hard restrictions are not saved. If a future version permits looser authoring, such edges must still resolve to `ignored` and never affect execution.

## Persistence Model

Legacy `CardPackRecord(card_ids)` is not the new primary workflow. The new workbench persists a graph document.

### `PackGraphDocument`

- `id`
- `title`
- `status`
- `root_node_id`
- `output_node_id`
- `nodes`
- `edges`
- `viewport`
- `updated_at`

### `PackGraphNode`

- `id`
- `type`
- `position`
- `ref_id`
- `ui`

Rules:

- `dimension-root` and `pack-output` have no `ref_id`
- all entity and execution nodes store `ref_id`
- `ui` stores presentation-only state

### `PackGraphEdge`

- `id`
- `from`
- `to`
- `kind`
- `validation_state`

Allowed `validation_state` values:

- `valid`
- `warning`
- `ignored`

## Timeline Entity

The graph requires timeline references, but the current domain model does not provide a timeline entity. The first release must add a first-class timeline entity so `timeline-ref` nodes can follow the same reference-only rule as all other business nodes.

That timeline entity should support:

- `id`
- `title`
- `summary`
- optional ordering fields
- `updated_at`

The detailed timeline schema can stay minimal in the MVP as long as it is a stable reference target.

## Resolution Flow

Add a dedicated resolver:

`PackGraphResolver.resolve(graph, outputNodeId, indexes)`

Responsibilities:

1. Traverse upstream from the selected `pack-output`.
2. Keep only supported edges.
3. Ignore `ignored` edges and unsupported warning edges.
4. Resolve referenced entities by id.
5. De-duplicate entities by type.
6. Validate execution requirements.
7. Return one normalized story execution input.

### `StoryPackExecutionInput`

- `graph_id`
- `output_node_id`
- `dimensions`
- `character_ids`
- `region_ids`
- `timeline_ids`
- `event_ids`
- `faction_ids`
- `ai_skill_id`
- `resolved_entities`
- `warnings`

The graph document is not sent directly to generation. Generation consumes this normalized execution input.

## Execution Flow

Execution should follow this chain:

1. User selects or focuses an `ai-skill-ref` node.
2. System determines the connected `pack-output`.
3. Server resolves the output graph through `PackGraphResolver`.
4. Server validates readiness.
5. `StoryPromptAssembler` converts resolved entities and dimension settings into generation input.
6. Generation runs with the referenced `AiSkillRecord`.
7. Latest draft result is returned to the right-side execution panel.

## Frontend Structure

Do not continue extending the current list/form composition in:

- `apps/web/src/pages/pack-workshop-page.tsx`
- `apps/web/src/components/pack-builder.tsx`

Replace it with a graph-oriented composition:

- `PackGraphWorkbench`
- `PackGraphCanvas`
- `PackGraphNodeRenderer`
- `PackGraphPalette`
- `PackGraphInspector`
- `PackGraphValidationPanel`

### Page Layout

Use a three-column layout:

- left: search/index palette and graph utilities
- center: canvas
- right: inspector, validation, execution, latest result

### Canvas Actions

MVP interactions:

- pan
- zoom
- drag node
- box select
- select edge
- delete selected node or edge
- `Space` opens palette
- `Esc` cancels link creation or closes palette

### Graph Initialization

New graphs auto-create:

- one `dimension-root`
- one `pack-output`

All other nodes are inserted through the `Space` palette from existing entity indexes.

## Inspector Behavior

The right-side inspector should expose three tabs:

- `概览`
- `关系`
- `校验 / 执行`

Expected behavior:

- entity nodes show reference summaries
- `pack-output` shows included counts, missing requirements, and readiness
- `ai-skill-ref` shows execution controls, last run result, and error state

## Validation and Error Handling

Validation is split into three responsibilities.

### `GraphStructureValidator`

Validates graph shape and edge legality.

### `OutputReadinessValidator`

Validates whether a specific `pack-output` is executable.

### `ExecutionReferenceValidator`

Validates that all referenced entities and the referenced AI skill still exist.

Errors are surfaced at three layers:

- canvas interaction feedback
- right-side validation panel
- persistent latest execution error state

## Legacy Pack Strategy

The old `CardPackRecord(card_ids)` flow is not preserved as an editable story-workbench model.

Migration policy:

- new workbench does not read legacy pack data as editable graphs
- old pack data is not auto-migrated
- old pack UI is removed from the main workflow
- legacy records may remain in storage temporarily for compile-time or read-only compatibility, but not as the active authoring model

The reason is semantic mismatch: legacy packs do not contain root-node, output-node, relationship, or execution-node information.

## MVP Scope

### Included

- graph persistence model
- first-class timeline entity
- fixed root node
- fixed output node
- entity reference nodes for character, region, timeline, event, faction
- AI skill execution node
- canvas interactions needed for authoring
- mixed edge validation
- minimum execution validation
- execution of one story draft through an AI skill
- latest result visible in the inspector

### Excluded

- temporary graph-only entities
- multi-output orchestration
- chained AI workflows
- auto-layout
- comments or annotation frames
- subgraph reuse
- map-specific visual editing
- standalone character-skill nodes

## Testing Strategy

### Domain

- schema coverage for `timeline` and `pack-graph`
- edge rule tests
- output readiness tests
- resolver tests for upstream traversal and de-duplication

### Server

- repository tests for pack-graph persistence
- route tests for save/load/execute
- missing reference failure tests
- execute-only-selected-output tests

### Web

- new graph initializes with root and output nodes
- `Space` inserts supported node references
- valid edge, warning edge, invalid edge behavior
- output readiness messages
- AI skill execution success and failure presentation

### Integration

At least one end-to-end authoring flow per supported minimum input pattern:

- `character + region + timeline -> pack-output -> ai-skill`
- `character + region + event -> pack-output -> ai-skill`

## Implementation Order

1. Add domain schemas for `timeline` and `pack-graph`.
2. Add repository, routes, resolver, and execution path on the server.
3. Replace the web pack workshop with the graph workbench.
4. Remove the old list-based pack authoring flow from the main path.

## Open Questions Closed By This Design

- The root is a single fixed `二十五维度` node.
- Output requires an explicit `pack-output` node.
- Nodes reference existing entities by id.
- `AI skill` is a standalone node.
- Character skills stay embedded in character data.
- Mixed edge constraints are used.
- Minimum execution requirement is `1 character + 1 region/map + (1 timeline or 1 event)`.
