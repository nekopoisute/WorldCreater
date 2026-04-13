import { useState } from "react";

type Props = {
  onCreate(input: {
    title: string;
    summary: string;
    default_language: string;
  }): Promise<void>;
};

export function ProjectCreateForm({ onCreate }: Props) {
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");

  return (
    <form
      onSubmit={async (event) => {
        event.preventDefault();
        await onCreate({
          title,
          summary,
          default_language: "zh-CN"
        });
        setTitle("");
        setSummary("");
      }}
    >
      <label>
        Project Title
        <input
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
      </label>
      <label>
        Summary
        <textarea
          value={summary}
          onChange={(event) => setSummary(event.target.value)}
        />
      </label>
      <button type="submit">Create Project</button>
    </form>
  );
}
