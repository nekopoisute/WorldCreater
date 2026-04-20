export function EntityDeleteButton({
  onDelete
}: {
  onDelete(): Promise<void>;
}) {
  return (
    <button className="wb-button wb-button--danger" onClick={() => void onDelete()} type="button">
      Delete Character
    </button>
  );
}
