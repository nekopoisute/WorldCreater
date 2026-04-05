export function SettingsPage() {
  return (
    <main>
      <h1>Settings</h1>
      <p>Choose the active provider and inspect the current model configuration.</p>
      <label>
        Active Provider
        <select defaultValue="fake">
          <option value="fake">Fake Provider</option>
          <option value="openai">OpenAI</option>
          <option value="openrouter">OpenRouter</option>
          <option value="ollama">Ollama</option>
        </select>
      </label>
    </main>
  );
}
