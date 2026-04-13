import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { SettingsPage } from "../pages/settings-page";

describe("SettingsPage", () => {
  it("loads saved settings and applies the CrazyRouter preset", async () => {
    const api = {
      getSettings: vi.fn().mockResolvedValue(null),
      saveSettings: vi.fn().mockResolvedValue({
        provider: "openai-compatible",
        baseUrl: "https://gateway.example/v1",
        model: "deepseek-chat",
        apiKey: "secret",
        preset: "crazyrouter",
        updated_at: "2026-04-06T00:00:00.000Z"
      })
    };

    render(
      <MemoryRouter future={{ v7_relativeSplatPath: true, v7_startTransition: true }}>
        <SettingsPage api={api as never} />
      </MemoryRouter>
    );

    fireEvent.change(await screen.findByLabelText("Provider"), {
      target: { value: "openai-compatible" }
    });
    fireEvent.click(screen.getByRole("button", { name: "Use CrazyRouter Preset" }));
    fireEvent.change(screen.getByLabelText("API Key"), {
      target: { value: "secret" }
    });
    fireEvent.click(screen.getByRole("button", { name: "Save Settings" }));

    await waitFor(() =>
      expect(api.saveSettings).toHaveBeenCalledWith(
        expect.objectContaining({
          provider: "openai-compatible",
          preset: "crazyrouter"
        })
      )
    );
  });
});
