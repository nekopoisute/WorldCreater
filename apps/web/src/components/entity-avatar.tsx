export function EntityAvatar({
  name,
  imageUrl,
  size = "md"
}: {
  name: string;
  imageUrl?: string;
  size?: "sm" | "md" | "lg";
}) {
  const fallback = name.trim().charAt(0).toUpperCase() || "?";

  return (
    <span className={`entity-avatar entity-avatar--${size}`} aria-hidden="true">
      {imageUrl ? <img className="entity-avatar__image" src={imageUrl} alt="" /> : fallback}
    </span>
  );
}
