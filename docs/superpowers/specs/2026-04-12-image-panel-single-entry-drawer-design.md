# Image Panel Single-Entry Drawer Design

**Date:** 2026-04-12

**Status:** Approved in conversation, written for review

## Goal

Refactor the image generation module into a single-entry image experience that feels like one coherent feature instead of a stacked form block.

The new design should:

- package image operations behind one unified `ImagePanel` entry
- remove the current always-expanded upload + AI form layout
- keep image preview as the primary visual element
- move detailed editing into a right-side slide-out panel
- adjust the surrounding page layout so the image area no longer depends on a narrow permanent sidebar

## Problem Summary

The current `ImagePanel` mixes preview, upload, AI prompt fields, provider selection, and actions in one vertically stacked card. In practice this causes three issues:

1. the module does not read as a single entry point
2. the card becomes visually long and fragmented in a narrow column
3. the outer page layout amplifies the problem because image editing lives in a fixed-width sidebar

This is most visible in the current `apps/web/src/components/image-panel.tsx` flow and the fixed sidebar layout driven by `apps/web/src/styles.css` for `character-page-layout`.

## User-Validated Direction

The direction validated in conversation is:

- keep a small, unified image entry inside the card
- default state shows a large image preview plus an `编辑图片` button
- clicking the entry opens a right-side slide-out editor
- the editor first shows two entry cards: `本地上传` and `AI 生成`
- users choose one path before seeing the corresponding form
- outer page placement should be improved together with the module, not only the internal card layout

## Design Principles

1. **Preview first.** The image itself is the main object, not the tooling around it.
2. **Single entry.** Users should perceive one image module, not multiple unrelated sub-panels.
3. **Progressive disclosure.** Detailed controls appear only after the user chooses an action path.
4. **Local state only.** The new interaction should stay encapsulated inside `ImagePanel` and preserve the current parent API.
5. **Shared behavior across pages.** The item/flora editor and character editor should expose the same image interaction pattern.

## Component Architecture

`ImagePanel` remains the single public entry component used by parent editors.

Internally, the component is reorganized into two layers.

### 1. Preview entry layer

This is the default card state rendered inline on the page.

It contains:

- section heading
- large image preview, or empty-state preview if no image exists
- concise status text when needed
- one primary `编辑图片` action

It does not show the upload form, AI prompt form, negative prompt field, or provider selector by default.

### 2. Slide-out editor layer

This layer opens from the right after the user clicks `编辑图片`.

Its first screen contains two action cards:

- `本地上传`
- `AI 生成`

After the user selects one path, the editor switches to the corresponding detail view.

#### Upload path

The upload path contains only the local file upload controls and related status/error messaging.

#### Generate path

The generate path contains:

- prompt field
- negative prompt field
- provider selector
- generate action

These controls stay out of the default card and only appear inside the chosen branch of the drawer.

## State Design

The interaction remains local to `ImagePanel`.

Required internal state:

- `isOpen: boolean` — whether the slide-out editor is visible
- `mode: null | "upload" | "generate"` — whether the drawer is on the chooser screen or inside a branch flow
- existing request state for upload/generate progress and success/error feedback
- existing generate inputs: `prompt`, `negativePrompt`, `provider`

### State behavior

- initial state: `isOpen = false`, `mode = null`
- clicking `编辑图片` sets `isOpen = true`
- when `mode = null`, the drawer shows the two entry cards
- selecting `本地上传` sets `mode = "upload"`
- selecting `AI 生成` sets `mode = "generate"`
- switching away from generate should preserve prompt inputs during the same open session
- success closes the drawer and resets `mode` back to `null`
- failure keeps the drawer open and displays the error in-context

No new parent state, context, or global store is required.

## Data Flow

The current parent contract remains unchanged.

- parent components still render one `<ImagePanel />`
- parent components still pass `card`, `worldId`, `api`, and `onChange`
- upload success still resolves to a generated asset URL and writes back through `onChange`
- AI generation success still resolves to an image URL and writes back through `onChange`
- clearing the image remains a local action that writes `image_url: undefined` back through `onChange`

This keeps the redesign focused on interaction and layout rather than changing data ownership.

## Layout Changes

## Current issue

The current page layout places `ImagePanel` in a narrow permanent sidebar. This forces the image tool into a cramped vertical stack and makes the form-heavy layout feel more awkward.

## New layout direction

The page should stop treating image editing as a permanently expanded sidebar form.

Instead:

- the page continues to show an inline image preview module near the right side / side area of the editing surface
- that inline module is wider and calmer, focused on preview + entry action
- detailed editing is moved into the slide-out editor layer instead of occupying permanent page width
- both card editor flows that currently mount `ImagePanel` should move toward the same visual pattern

This means the sidebar area becomes a preview/entry surface rather than a full editing column.

## Interaction Details

### Default state

- show large preview if an image exists
- otherwise show a cleaner empty preview state with short guidance
- show one primary `编辑图片` button
- avoid placing multiple dense controls in the card body

### Drawer chooser state

- present two large option cards: `本地上传` and `AI 生成`
- use these as the first explicit fork in the flow
- keep the choice screen visually simple so users immediately understand the two available paths

### Upload state

- show file input and upload progress/status only
- keep the layout short and task-focused

### Generate state

- show prompt and negative prompt first
- show provider selection below them
- end with a single clear generate action

### Secondary actions

- `清除图片` should move out of the crowded heading area
- it should live either in the drawer as a secondary action or as a lightweight preview overlay action
- it should not compete with the primary `编辑图片` entry

## Responsive Behavior

### Desktop

- default page keeps the preview card inline
- slide-out editor opens from the right side
- the drawer overlays or pushes only the necessary local region instead of forcing a permanent narrow sidebar layout

### Narrow screens

- the slide-out editor becomes an overlay drawer suited for small screens
- it may slide from the right or from the bottom, but it should occupy comfortable width and avoid cramped dual-column composition
- preview remains the landing state, with editor details hidden until requested

## Error and Success Handling

- success messages stay concise and tied to the image module
- upload/generate failures stay inside the drawer, close to the action that failed
- the overall page header should not become the place where image operation errors are shown
- successful upload/generation should immediately refresh the preview

## Testing Scope

The redesign should be validated with component tests covering:

1. default state only shows preview-oriented UI and one edit entry
2. clicking `编辑图片` opens the chooser state
3. chooser state exposes `本地上传` and `AI 生成`
4. selecting each path shows only the corresponding controls
5. upload success updates preview and closes/reset drawer state
6. generate success updates preview and closes/reset drawer state
7. generate failure keeps the drawer open and shows error messaging
8. responsive styling keeps the module usable when the page narrows

## Files Expected to Change

Likely design-impact files:

- `apps/web/src/components/image-panel.tsx`
- `apps/web/src/styles.css`
- `apps/web/src/components/card-editor-tabs.tsx`
- `apps/web/src/components/character-profile-editor.tsx`
- relevant component tests under `apps/web/src/__tests__/`

The implementation should prefer keeping the external `ImagePanel` API stable while restructuring internals and layout styling.

## Non-Goals

This redesign does not require:

- changing backend image APIs
- adding new image providers
- introducing global UI state management
- redesigning unrelated editor panels
- changing the meaning of card image data

## Recommended Implementation Shape

Implement the redesign as a targeted frontend refactor:

- preserve current upload/generate business logic where possible
- reorganize the panel into preview and drawer sub-states
- adjust shared page layout rules only where needed to support the new interaction
- update tests to assert the new progressive-disclosure behavior

This keeps scope focused on the exact user request: make the image generation module a single coherent entry and replace the current awkward stacked layout with a cleaner preview-plus-drawer interaction.