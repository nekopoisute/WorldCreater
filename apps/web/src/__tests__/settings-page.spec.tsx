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

    fireEvent.change(await screen.findByLabelText("\u63d0\u4f9b\u65b9"), {
      target: { value: "openai-compatible" }
    });
    fireEvent.click(screen.getByRole("button", { name: "\u5957\u7528 CrazyRouter \u9884\u8bbe" }));
    fireEvent.change(screen.getByLabelText("API \u5bc6\u94a5"), {
      target: { value: "secret" }
    });
    fireEvent.click(screen.getByRole("button", { name: "\u4fdd\u5b58\u8bbe\u7f6e" }));

    await waitFor(() =>
      expect(api.saveSettings).toHaveBeenCalledWith(
        expect.objectContaining({
          provider: "openai-compatible",
          preset: "crazyrouter"
        })
      )
    );

    expect(screen.getByText("\u8bbe\u7f6e\u5df2\u4fdd\u5b58\u3002")).toBeTruthy();
  });
});
