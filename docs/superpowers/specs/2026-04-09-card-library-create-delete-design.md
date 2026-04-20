# Card Library Create/Delete Design

## Goal

Fix the card creation and deletion workflow so card libraries behave like management lists instead of redirect-heavy editors.

## Scope

- Card creation starts from the card list page and stays on the list page after success.
- Card detail pages remain editable but no longer own deletion behavior.
- Card deletion moves to the list page and supports multi-select batch deletion.
- The backend exposes a real card delete route so list deletion has an effect.
- Affected list pages should use Chinese copy and remove the visible mojibake in this flow.

## Interaction Design

### Creation

- Clicking the create button on a card library page creates a starter card and keeps the user on the same list page.
- The page shows an inline success message: `已创建卡片，可在列表中继续编辑。`
- The new card appears at the top of the filtered list.
- Each row keeps an explicit edit link to open the card detail page when needed.

### Detail Save

- Saving on the card detail page shows an inline success message: `已保存。`
- The detail page adds a `返回列表` action so the user can return explicitly instead of being redirected automatically.

### Deletion

- Card detail pages do not expose card deletion.
- Card library pages provide row checkboxes, a select-all control, and a batch delete action.
- Batch delete asks for confirmation in-page before calling the API.
- After success, the page removes deleted rows locally, clears selection, and shows `已删除 X 张卡片。`

## Data Flow

- Frontend card library pages call `api.saveCard` to create starter cards and `api.deleteCard` for each selected card.
- The web API adds `DELETE /api/worlds/:worldId/cards/:cardId`.
- The API route resolves the target world, locates the card by ID, and deletes it using the stored card type.
- Deletion is card-native and does not go through the entity deletion service, because cards such as `custom`, `ability`, and `world` are not fully covered there.

## Error Handling

- Creation and deletion failures keep the user on the current page and show an inline error message.
- Batch delete only clears selection after all delete requests succeed.
- Detail save keeps the edited state in place if save fails and reports the error inline.

## Testing

- Web tests cover create-with-feedback, stay-on-list behavior, row selection, select-all, and batch delete.
- Web detail-page tests cover save feedback and return-to-list action.
- API tests cover deleting an existing card and returning 404 when the card or world is missing.
