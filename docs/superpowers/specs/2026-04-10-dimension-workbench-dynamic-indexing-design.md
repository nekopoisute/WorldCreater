# Dimension Workbench Dynamic Indexing Design

## Goal

Bring the dimension workbench in line with the rest of the worldbuilding tool by making all index-like inputs dynamic, constraining immutable template data, and removing obvious authoring friction.

This design applies only to the dimension workbench flow. It does not attempt to refactor every editing surface in the web app during the same pass.

## Problem Statement

The current dimension workbench still has four mismatches with the intended product model:

- index-like inputs are still partially freeform instead of reading from shared sources
- some workbench copy is still English or mojibake instead of readable Chinese
- evidence rows can be added but not removed
- dimension titles are currently editable even though they are template-defined

These mismatches cause both UX friction and data integrity problems:

- evidence rows can point at arbitrary IDs that do not exist
- dimension relationships can drift away from the canonical 25-dimension catalog
- template identity can be mutated inside a page that should only edit record content
- mixed English / broken copy makes the workbench feel unfinished and inconsistent

## Scope

### In Scope

- dynamic entity lookup for evidence rows
- dynamic dimension lookup for dimension-to-dimension references
- read-only dimension title behavior
- evidence row deletion
- Chinese copy cleanup in the touched dimension workbench surfaces
- focused web tests for the revised interaction model

### Out of Scope

- global localization cleanup across the entire application
- replacing every freeform field with structured inputs
- introducing a site-wide generic lookup framework for all future forms
- changing dimension persistence shape
- changing the catalog grouping or the 25-dimension framework itself

## Source of Truth

There are two distinct indexing sources and the UI must respect that distinction.

### 1. Entity Index Source

Entity-bound evidence rows must read from the world entity index exposed by:

- `api.listEntities(worldId)` on the web side
- existing `/api/worlds/:worldId/entities/...` infrastructure on the API side

This source is world-specific and mutable. It must drive evidence entity selection.

### 2. Dimension Index Source

Dimension-to-dimension references must read from the shared 25-dimension template catalog exposed by:

- `@world/domain` dimension template definitions
- shared dimension field / template metadata already used by the catalog page

This source is global and template-defined. It must drive fields such as:

- `affects`
- `depends_on`

## Data Model Constraints

### Immutable Template Data

The following values are template-owned and must not be editable in the workbench:

- `dimension_id`
- template title
- group label

The page may still persist `record.title` for compatibility with the existing schema, but the value shown and saved must come from the matched template definition or existing migrated record, not from user edits on the page.

### Editable Record Data

The following remain user-editable:

- `summary`
- structure fields that are not index-driven
- essay sections
- evidence notes
- evidence grouping through explicit row creation and deletion
- staged AI adoption decisions

## UI Design

## Workbench Header

The workbench header keeps:

- group label
- dimension title
- summary
- progress
- issue count
- save button

Changes:

- remove the editable title input
- keep summary editable
- title is rendered as read-only display content

## Structure Panel

The structure panel splits fields into three interaction types.

### Freeform Text

Keep textarea editing for:

- `thesis`
- `current_conclusion`

### Freeform String Lists

Keep list editing for:

- `preconditions`
- `carriers`
- `main_tensions`
- `failure_effects`
- `open_points`

These are not index fields and should remain simple authoring surfaces.

### Dynamic Dimension References

Replace freeform editing for:

- `affects`
- `depends_on`

with template-driven dimension reference selection.

Recommended interaction:

- render the full 25-dimension catalog as checkbox rows or grouped toggles
- exclude the current dimension from its own selectable options
- show Chinese title and optional dimension ID label for clarity
- persist selected values as canonical dimension IDs

This keeps the record shape unchanged while preventing invalid references.

## Evidence Panel

The evidence panel remains grouped by:

- `direct`
- `indirect`
- `exception`

Each evidence row must support:

- entity selection from the dynamic entity index
- note editing
- deletion

### Entity Selection Rules

- options come from `listEntities(worldId)`
- options are filtered by the current evidence group's `allowedEntityKinds`
- selecting an option writes both `entity_id` and `entity_kind`
- raw manual `entity_id` entry is removed from the UI

### Add / Delete Behavior

- each group still supports creating a new empty evidence row
- each row has a delete action
- deleting a row is immediate local state update, followed by normal save flow

### Empty State

Empty-state copy must be clean Chinese and group-aware, not English or mojibake.

## AI Suggestion Panel

The staged AI panel remains staged-first and explicit-adopt.

For evidence suggestions:

- adopting a suggestion should create a real evidence row as it does today
- the created row must remain editable and deletable
- if the suggested entity exists in the loaded entity index, the row should resolve naturally through the same entity selection model

No additional AI workflow changes are required in this design.

## Copy Strategy

This pass should clean up all touched dimension workbench copy into readable Chinese.

Priority order:

1. panel headings
2. action buttons
3. empty states
4. inline field helper text in touched components

Shared metadata from `@world/domain` should be preferred wherever it already contains usable labels. When touched metadata is still mojibake, it is acceptable to fix the relevant shared catalog entries as part of this pass instead of layering more local hardcoded strings on top.

This is a targeted cleanup, not a full repository-wide encoding repair.

## Implementation Approach

## Recommended Option

Use a focused dimension-workbench refactor:

- load entity options once in `DimensionPage`
- pass entity options and template-derived dimension options into the workspace panels
- convert only the affected indexed fields to structured selectors
- keep the existing persistence schema and staged AI behavior

Why this option:

- it solves the actual user-facing integrity problems now
- it reuses existing API surfaces and entity index logic
- it avoids a much larger generic form-system refactor

## Rejected Option 1: Keep Freeform Inputs And Validate On Save

Not recommended because:

- it preserves poor authoring UX
- invalid IDs are still easy to type
- users still cannot discover valid entities or dimensions at input time

## Rejected Option 2: Build A New Global Lookup Framework First

Not recommended for this pass because:

- it expands scope beyond the dimension workbench
- it delays fixing the actual broken workflow
- the project already has enough primitives to solve this slice directly

## File-Level Impact

### Web Data Flow

- `apps/web/src/pages/dimension-page.tsx`
  - load entity options alongside world and dimension record data
  - pass entity and dimension option sets into the workspace

- `apps/web/src/lib/dimension-workbench.ts`
  - add helpers for deleting evidence rows
  - add helpers for updating dimension reference lists
  - keep suggestion-adoption helpers compatible with new selectors

### Web Components

- `apps/web/src/components/dimension-workspace.tsx`
  - remove editable title field
  - thread entity options and dimension options to panels
  - clean touched copy

- `apps/web/src/components/dimension-structure-panel.tsx`
  - render dimension reference selection for `affects` / `depends_on`
  - keep non-index fields in their current lightweight editors
  - clean touched copy

- `apps/web/src/components/dimension-evidence-panel.tsx`
  - replace raw `entity_id` input with dynamic entity select
  - add delete button per row
  - support group-aware empty states
  - clean touched copy

- `apps/web/src/components/dimension-essay-panel.tsx`
  - clean touched copy only if needed for consistency

- `apps/web/src/components/dimension-ai-panel.tsx`
  - clean touched copy only if needed for consistency

### Shared Metadata

- `packages/domain/src/dimensions.ts`
  - fix the specific labels / hints that the touched workbench panels depend on if they are currently unreadable

## Error Handling

- if entity options fail to load, the page should not crash; it should show an empty or disabled entity selector state
- save behavior remains unchanged and explicit
- deleting a row should never auto-save; it only updates local state until the user saves
- dimension reference controls must never allow self-reference by default

## Testing

### Web Tests

Add or update tests to cover:

- title is displayed but not editable
- evidence rows use dynamic entity options instead of raw ID typing
- evidence rows can be deleted
- adopting an evidence suggestion still creates a removable editable row
- `affects` and `depends_on` use dynamic dimension selection and save canonical IDs
- touched Chinese copy remains stable enough for assertions

### Regression Coverage

Preserve current passing coverage for:

- staged structure suggestions
- staged essay suggestions
- staged evidence suggestions
- dimension catalog progress display

## Success Criteria

The design is complete when all of the following are true:

- no index-like dimension workbench input requires users to manually type opaque IDs
- dimension references are chosen from the canonical 25-dimension catalog
- evidence rows are chosen from the current world entity index
- evidence rows can be removed
- dimension title is no longer editable
- touched workbench copy is readable Chinese
- focused web tests and typecheck pass
