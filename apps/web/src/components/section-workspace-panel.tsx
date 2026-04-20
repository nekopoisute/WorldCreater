export function SectionWorkspacePanel({
  title,
  description,
  bullets
}: {
  title: string;
  description: string;
  bullets: string[];
}) {
  return (
    <section className="wb-card">
      <p className="wb-kicker">工作台</p>
      <h1>{title}</h1>
      <p className="wb-lead">{description}</p>
      <ul className="wb-list">
        {bullets.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </section>
  );
}
