# Card Library Create/Delete Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Keep card creation inside the library page, add visible feedback, and move card deletion to list pages with working multi-select batch delete.

**Architecture:** The web layer owns the list/detail interaction states and calls a dedicated card delete API. The API layer resolves the world and card by ID, then delegates filesystem deletion to the existing card repository without routing through entity deletion.

**Tech Stack:** React, React Router, Vitest, Fastify, TypeScript

---

### Task 1: Lock the desired library/detail behavior in tests

**Files:**
- Modify: `apps/web/src/__tests__/card-type-library-page.spec.tsx`
- Modify: `apps/web/src/__tests__/card-page.spec.tsx`

- [x] **Step 1: Write the failing tests**
- [x] **Step 2: Run the focused web tests to verify they fail for the new expectations**
- [x] **Step 3: Keep the assertions minimal: create stays on list, success feedback appears, delete removes selected cards, detail save shows feedback**

### Task 2: Add card deletion at the API/client layer

**Files:**
- Modify: `apps/api/src/routes/cards.ts`
- Modify: `apps/api/src/__tests__/app.spec.ts`
- Modify: `apps/web/src/lib/api-client.ts`

- [x] **Step 1: Write the failing API test for deleting a saved card**
- [x] **Step 2: Run the focused API test to verify it fails**
- [x] **Step 3: Add `deleteCard` to the API client and API routes**
- [x] **Step 4: Re-run focused API tests until green**

### Task 3: Implement the list-page create/delete UX

**Files:**
- Modify: `apps/web/src/pages/card-type-library-page.tsx`
- Modify: `apps/web/src/app.tsx`

- [x] **Step 1: Add local status/error state, checkbox selection, and batch delete behavior**
- [x] **Step 2: Replace the redirect-on-create flow with inline success feedback**
- [x] **Step 3: Replace mojibake/English copy in this flow with Chinese copy**
- [x] **Step 4: Re-run focused card-library tests until green**

### Task 4: Implement detail-page save feedback and return action

**Files:**
- Modify: `apps/web/src/pages/card-page.tsx`
- Modify: `apps/web/src/components/card-editor-tabs.tsx`

- [x] **Step 1: Add inline save status/error state on the card detail page**
- [x] **Step 2: Add a return-to-list action derived from the card type**
- [x] **Step 3: Localize the visible card editor strings touched by this fix**
- [x] **Step 4: Re-run focused card-page tests until green**

### Task 5: Verify the repaired flow

**Files:**
- Modify: `docs/superpowers/plans/2026-04-09-card-library-create-delete.md`

- [x] **Step 1: Run focused web tests**
- [x] **Step 2: Run focused API tests**
- [x] **Step 3: Run `npm run typecheck --workspace @world/web` and `npm run typecheck --workspace @world/api`**
- [x] **Step 4: Mark completed plan items in this file if everything is green**
