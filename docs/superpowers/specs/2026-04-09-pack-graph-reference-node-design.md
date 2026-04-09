# Pack Graph Reference Node Design

## Context

The current graph workbench still inserts entity-specific nodes from the palette. In practice that means:

- the palette lists concrete entities such as characters, regions, and timelines
- creating a node immediately binds it to one specific entity
- the graph behaves like a flattened asset picker rather than a workflow canvas

That model does not match the target interaction. The target interaction is closer to ComfyUI:

- the palette creates node types, not bound entities
- each node owns editable parameters
- the inspector edits the selected node's parameters
- concrete world entities are chosen inside the selected node after creation

This design replaces the current entity-per-node insertion flow with a parameterized reference-node system.

## Product Decisions

The following decisions are fixed by this design:

- All world-entity reference nodes are created as generic typed nodes, not pre-bound nodes.
- The palette creates node templates only.
- New reference nodes start with an empty reference.
- Empty reference nodes may be saved, linked, and kept in the graph.
- Reference binding happens in the right-side inspector, not inside the node card itself.
- Multiple nodes of the same reference kind are allowed.
- Canvas labels show `node type + selected object name`.
- When no object is selected, the node shows `node type + 未选择`.
- When a referenced object is deleted later, the node remains and shows `引用已失效`.

## Goals

- Align the graph interaction model with node-parameter workflows.
- Remove concrete entity listing from the palette.
- Unify all world-entity reference nodes under one consistent data model.
- Keep the server execution model compatible with graph validation and story generation.
- Preserve old graphs by converting legacy reference node types during load.

## Non-Goals

- No redesign of the fixed `dimension-root` and `pack-output` system nodes.
- No inline editing UI inside node cards.
- No node-local modal editor.
- No auto-rebinding when a referenced entity is deleted or renamed.
- No generalized non-reference parameter system beyond what is required for this phase.

## Architecture Overview

The graph continues to be split into interaction and data layers, but the boundary becomes cleaner.

### Interaction Layer

Owns:

- palette actions that create node templates
- canvas node creation, selection, and linking
- inspector-based editing of selected-node parameters
- node display labels derived from type plus resolved entity name
- empty-reference and broken-reference state presentation

Does not own:

- canonical entity data
- entity persistence
- server-side story resolution

### Data Layer

Owns:

- the normalized node schema
- reference kind validation
- reference resolution against canonical stores
- conversion from legacy node types to the new model
- execution readiness validation for empty or missing references

Does not own:

- inspector layout
- node-card rendering details

## Node Taxonomy

After this change, graph nodes are grouped into three categories.

### System Nodes

- `dimension-root`
- `pack-output`

### Generic Reference Node

- `reference-node`

### Result

The old type-specific reference node family is retired from the writable model:

- `character-ref`
- `region-ref`
- `timeline-ref`
- `event-ref`
- `faction-ref`
- `ai-skill-ref`

Those types remain readable only through compatibility conversion.

## Reference Node Model

The generic reference node stores both its node type and its business subtype.

```ts
type PackGraphNode = {
  id: string;
  type: "dimension-root" | "pack-output" | "reference-node";
  position: { x: number; y: number };
  ref_id: string | null;
  ui: Record<string, unknown>;
};
```

For `reference-node`, `ui` must contain:

```ts
type ReferenceNodeUi = {
  reference_kind:
    | "character"
    | "region"
    | "timeline"
    | "event"
    | "faction"
    | "ai-skill";
};
```

Optional cached display state may exist in `ui`, but it is not authoritative. The authoritative display name always comes from current entity resolution. If resolution fails:

- `ref_id === null` => `未选择`
- `ref_id !== null` but target missing => `引用已失效`

## Palette Behavior

The palette no longer lists concrete assets.

It must present exactly these creation actions:

- `新建人物节点`
- `新建地区节点`
- `新建时间线节点`
- `新建事件节点`
- `新建势力节点`
- `新建 AI 技能节点`

Selecting one action creates:

- `type: "reference-node"`
- `ui.reference_kind` set to the chosen kind
- `ref_id: null`

The created node is then auto-wired according to its reference kind:

- `character | region | timeline | event | faction`
  - `dimension-root -> reference-node`
  - `reference-node -> pack-output`
- `ai-skill`
  - `pack-output -> reference-node`

## Canvas Behavior

Node cards remain lightweight display elements.

### Display Rules

The title should render as:

- `人物节点 / 林巡`
- `地区节点 / 港湾城`
- `时间线节点 / 未选择`
- `AI 技能节点 / 引用已失效`

The subtitle should render the reference kind label:

- `人物`
- `地区`
- `时间线`
- `事件`
- `势力`
- `AI 技能`

### Empty and Broken States

The canvas must not block interaction for empty or broken references.

Allowed:

- selecting the node
- saving the graph
- linking the node
- leaving it unresolved temporarily

Not allowed:

- treating empty or broken references as valid execution inputs

## Inspector Behavior

The inspector becomes the exclusive editing surface for reference-node binding.

When a `reference-node` is selected, the inspector must show:

- node type label
- current status:
  - `未选择`
  - selected object name
  - `引用已失效`
- a dropdown selector bound to `reference_kind`
- a clear-selection action

### Selector Data Sources

- `character` => all `CharacterProfileRecord`
- `region` => all `WorldCardRecord` where type is `region`
- `timeline` => all `TimelineEntryRecord`
- `event` => all `WorldCardRecord` where type is `event`
- `faction` => all `WorldCardRecord` where type is `faction`
- `ai-skill` => all `AiSkillRecord`

Changing the selector updates only:

- `ref_id`

It does not mutate node type or wiring.

## Validation Rules

Validation continues to reason over the selected `pack-output`, but now it must read category from `ui.reference_kind`.

### Structural Rules

- `dimension-root` remains fixed and undeletable
- `pack-output` remains explicit and required
- `reference-node` is allowed to exist with `ref_id: null`

### Readiness Rules

A selected output is executable only if upstream resolved references include:

- at least 1 `character`
- at least 1 `region`
- at least 1 `timeline` or 1 `event`
- at least 1 connected `ai-skill`

Nodes with empty references do not count toward readiness.

Nodes with broken references do not count toward readiness.

### Error Messages

Inspector and validation panel should distinguish:

- `该节点尚未选择引用对象。`
- `该节点引用的对象已不存在。`
- `至少需要 1 个人物档案。`
- `至少需要 1 个地区或地图节点。`
- `至少需要 1 条时间线或 1 个事件节点。`
- `至少需要 1 个 AI 技能节点。`

## Server Resolution Model

`resolvePackGraph` must stop branching on old concrete node types and instead branch on:

- `node.type === "reference-node"`
- `node.ui.reference_kind`
- `node.ref_id`

Resolution flow:

1. Traverse upstream from selected `pack-output`.
2. Keep valid supported edges.
3. Read each upstream `reference-node`.
4. Skip nodes with `ref_id === null`, but record warnings.
5. Resolve `ref_id` against the correct entity store for `reference_kind`.
6. If missing, record warnings and exclude from resolved inputs.
7. Aggregate resolved ids by kind.
8. Validate minimum readiness.
9. Extract connected `ai-skill` references from downstream `reference-node` nodes.

The execution input format does not need a full redesign. The existing normalized fields remain useful:

- `character_ids`
- `region_ids`
- `timeline_ids`
- `event_ids`
- `faction_ids`
- `ai_skill_id`

## Compatibility Strategy

Existing saved graphs may still contain legacy reference node types. Those graphs must remain readable.

### Read Compatibility

When loading a graph:

- `character-ref` => `reference-node` with `reference_kind: "character"`
- `region-ref` => `reference-node` with `reference_kind: "region"`
- `timeline-ref` => `reference-node` with `reference_kind: "timeline"`
- `event-ref` => `reference-node` with `reference_kind: "event"`
- `faction-ref` => `reference-node` with `reference_kind: "faction"`
- `ai-skill-ref` => `reference-node` with `reference_kind: "ai-skill"`

### Write Compatibility

After this change:

- all saved graphs are written only in the new `reference-node` form
- the old reference node types are never written again

This makes migration incremental and avoids a separate destructive data rewrite.

## Frontend Module Changes

The following frontend responsibilities change.

### `pack-graph-model`

- replace concrete insert actions with reference-node template insertion
- add label helpers for `reference_kind`
- add conversion helpers for legacy reference node types
- update output summarization to count by `reference_kind`

### `pack-graph-palette`

- stop rendering concrete entities
- render fixed node creation actions only

### `pack-graph-node-renderer`

- show type label plus selected object name
- show `未选择` or `引用已失效` fallback labels

### `pack-graph-inspector`

- render a selector for selected reference nodes
- write back `ref_id`
- show broken-reference status

### `pack-workshop-page`

- continue loading all source datasets up front
- pass entity lists into inspector for binding

## Testing Strategy

### Web

Add or replace tests to cover:

- palette lists node types instead of concrete entities
- creating a character node yields `人物节点 / 未选择`
- selecting a character in the inspector updates node label to `人物节点 / <name>`
- same behavior for region, timeline, event, faction, and AI skill nodes
- multiple nodes of the same kind can bind different objects independently
- empty reference nodes can be saved without runtime crash
- broken references render as `引用已失效`

### Server

Add or replace tests to cover:

- legacy node-type conversion on load
- resolver grouping by `reference_kind`
- empty-reference nodes excluded from readiness counts
- broken-reference nodes excluded from readiness counts
- connected AI skill detection through `reference-node`

### API

Regression coverage should confirm:

- old graphs remain readable after compatibility conversion
- new graphs save in normalized `reference-node` form

## Implementation Order

1. Update spec-constrained tests for the new node model.
2. Refactor frontend graph model and palette to create generic reference nodes.
3. Add inspector binding UI for selected reference nodes.
4. Refactor server resolver and execution path to use `reference_kind`.
5. Add compatibility conversion for old reference-node types.
6. Re-run focused graph, route, and resolver regressions.

## Closed Questions

- All referenceable entity categories use the same `reference-node` model.
- New nodes start unbound.
- Binding happens in the inspector.
- Same-kind nodes may appear multiple times.
- Empty nodes may be linked and saved.
- Node labels render as `节点类型 + 已选对象名`.
