# River Brush Unified Layer Design

**Date:** 2026-04-17

## Problem

1. River drawing currently behaves like multiple independent strokes. Repeated painting creates stacked river outlines instead of one shared river layer.
2. The current river model is line-based (`rivers[]` rendered as separate polylines), which does not match the desired interaction of painting river surface area directly.
3. The visual result is too geometric. The river tool needs a slightly irregular hand-painted edge: mostly smooth, with mild local variation.

## Goals

- Make the map use a single global river layer rather than many separate river objects.
- Change river editing from centerline drawing to direct area painting.
- Ensure repeated painting expands the same water layer instead of adding new outlined shapes.
- Render rivers as merged filled shapes with subtle edge irregularity.
- Keep the implementation compatible with the current React + SVG editor and export flow.

## Non-Goals

- Distinguishing one river system from another in the data model.
- Simulating physical water flow, tributary logic, erosion, or terrain-aware generation.
- Adding advanced brush presets in the first pass.
- Changing landmass, marker, or label editing behavior.

---

## Architecture

### 1. Data Model

Replace the current river collection model:

```ts
rivers: Array<{
  id: string;
  points: Array<[number, number]>;
}>
```

with a single river layer stored on the map record.

Recommended shape:

```ts
river_layer: {
  stamps: Array<{
    x: number;
    y: number;
    radius: number;
    flow: number;
    jitterSeed: number;
  }>;
}
```

Notes:
- `stamps` are brush deposits, not separate rivers.
- Every paint gesture appends more stamps into the same layer.
- `radius` captures brush size at deposit time so old work remains stable if the UI brush size changes later.
- `flow` can stay fixed at `1` in the first pass, but keeping the field leaves room for eraser/subtractive behavior later.
- `jitterSeed` makes irregular edge generation deterministic.

Why stamp storage instead of a bitmap mask:
- Easier to serialize in existing JSON records.
- Easier to replay, test, and undo.
- Fits the current TypeScript data flow better than introducing raster storage immediately.

### 2. Editing Model

Add a dedicated river brush interaction mode.

Behavior:
- Pointer down starts a paint gesture.
- Pointer move places stamps along the pointer path at fixed spacing.
- Pointer up ends the gesture.
- Ending a gesture does not create a new river object; it only stops input.
- All gestures write into the same `river_layer`.

Toolbar controls for first pass:
- River Brush mode
- Brush size slider
- Clear River Layer action

Deferred from first pass:
- Eraser/subtract mode
- Brush hardness
- Pressure sensitivity

### 3. Internal River Mask Generation

Rendering should no longer iterate over separate river polylines.

Instead:
1. Read all stamps from `river_layer`.
2. Rasterize them into an internal low-resolution occupancy mask.
3. Merge overlapping deposits into one continuous filled region.
4. Extract one or more closed contours from that mask.
5. Smooth the contours.
6. Apply mild deterministic edge variation.
7. Convert the result into SVG path data.

This keeps the persisted model simple while producing a unified visual surface.

### 4. Rendering

The rendered river layer should become filled path geometry, not stroked polylines.

Target visual treatment:
- Single river fill color from the current palette.
- No per-stroke outline.
- Optional very light outer edge treatment only at the merged layer level.
- Shape should read as painted water, not tube-like centerlines.

Visual style target:
- Mostly smooth silhouette.
- Mild local irregularity.
- Avoid both perfect-vector smoothness and noisy ragged edges.

### 5. SVG Export

`renderMapSvgMarkup` must switch from emitting repeated river `<polyline>` nodes to emitting merged `<path>` nodes derived from the unified river layer.

The exported SVG should preserve the same merged appearance seen in the editor.

---

## Component-Level Changes

### `apps/web/src/lib/api-client.ts`
- Update `WorldMapRecord` to remove `rivers[]` and introduce `river_layer`.
- Keep the shape explicit and serializable.

### `apps/web/src/lib/map-render.ts`
- Expand `MapInteractionMode` with a river brush mode.
- Add helpers for:
  - placing brush stamps along a drag path
  - generating an occupancy mask from stamps
  - extracting merged river paths
  - applying smoothing and deterministic edge jitter
- Update `renderMapSvgMarkup` to emit merged river paths.

### `apps/web/src/components/map-canvas.tsx`
- Switch from click-only map editing to pointer-driven painting for river mode.
- Maintain temporary gesture state while dragging.
- Preview the active brush cursor size.
- Render merged river paths instead of individual polylines.

### `apps/web/src/components/map-toolbar.tsx`
- Add River Brush mode selector.
- Add brush size control.
- Add clear-river-layer control.
- Keep existing map editing tools intact.

### `apps/web/src/pages/map-editor-page.tsx`
- Manage brush size state.
- Add actions to append river stamps and clear the river layer.
- Persist the new `river_layer` structure through save.
- Remove any remaining code that assumes rivers are independent line objects.

---

## Data Flow

```text
User enters River Brush mode
  -> pointer drag on map canvas
  -> brush stamps added along path
  -> stamps appended to map.river_layer
  -> rendering pipeline rebuilds merged river mask
  -> mask becomes one or more filled SVG paths
  -> editor shows unified river surface
  -> save persists the single river layer
  -> export uses the same merged path generation
```

---

## Root Cause and Fix Strategy

### Root Cause

Current rendering is line-object based:
- `apps/web/src/components/map-canvas.tsx` renders `map.rivers.map(...)`
- `apps/web/src/lib/map-render.ts` exports `map.rivers` as separate `<polyline>` elements

That means any multi-stroke authoring model naturally turns into stacked outlines and disconnected stroke identity.

### Fix Strategy

Fix the model, not just the styling:
- stop treating each stroke as a river entity
- store all river paint in one shared layer
- render only merged filled output from that shared layer

This removes the repeated-outline symptom at its source.

---

## Testing

### Unit Tests

1. `MapInteractionMode` includes river brush mode.
2. Stamp placement along pointer movement produces continuous deposits with bounded spacing.
3. Two painting gestures append to the same `river_layer`.
4. Merged path generation from overlapping stamps produces one connected filled region.
5. Edge jitter is deterministic for the same seeds.
6. SVG export emits river `<path>` output and no river `<polyline>` output.

### Component Tests

1. Entering river mode changes canvas interaction from click placement to drag painting.
2. Brush size changes affect subsequent stamps.
3. Clearing the river layer removes all rendered river geometry.

### Manual Verification

1. Paint the same area multiple times: result remains one merged river layer with no stacked outlines.
2. Paint disconnected water areas: both appear inside the same global river layer model.
3. Export PNG/SVG: river appearance matches the editor.
4. Change map styles: river fill remains palette-driven and visually consistent.

---

## Migration

Existing map records may still contain `rivers[]`.

First-pass migration approach:
- On load, if `river_layer` is missing and `rivers[]` exists, convert each line point into coarse stamps and hydrate `river_layer`.
- On save, write only the new `river_layer` structure.
- Remove legacy rendering once the new path is verified.

This keeps old maps usable while moving the editor to the new model.

---

## Risks and Constraints

- Contour extraction from stamps can be visually unstable if the internal mask resolution is too low.
- Very dense stamp lists can become expensive if path generation is recalculated naively on every pointer move.
- SVG-only rendering means the internal mask and contour extraction need to stay lightweight.

Mitigations:
- Use a fixed internal mask resolution tuned to viewport size.
- Recompute merged contours only when the stamp set changes.
- Keep first-pass irregularity mild and deterministic.

---

## Implementation Order

1. Add the new `river_layer` type and compatibility loading path.
2. Add brush interaction mode and toolbar controls.
3. Add stamp placement logic.
4. Replace polyline river rendering with merged path rendering.
5. Update SVG export to match editor output.
6. Add tests for unified-layer behavior and export output.
7. Run manual map editor verification.
