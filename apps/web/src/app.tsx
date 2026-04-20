import { BrowserRouter, Route, Routes } from "react-router-dom";
import { createApiClient } from "./lib/api-client";
import { uiCopy } from "./lib/ui-copy";
import { buildStarterCard } from "./lib/worldbuilding-catalog";
import { AiSkillLibraryPage } from "./pages/ai-skill-library-page";
import { CardPage } from "./pages/card-page";
import { CardTypeLibraryPage } from "./pages/card-type-library-page";
import { CharacterLibraryPage } from "./pages/character-library-page";
import { CharacterPage } from "./pages/character-page";
import { CharacterSkillLibraryPage } from "./pages/character-skill-library-page";
import { DimensionCatalogPage } from "./pages/dimension-catalog-page";
import { DimensionPage } from "./pages/dimension-page";
import { GenerationRecordsPage } from "./pages/generation-records-page";
import { MapEditorPage } from "./pages/map-editor-page";
import { MapLibraryPage } from "./pages/map-library-page";
import { PackWorkshopPage } from "./pages/pack-workshop-page";
import { SettingsPage } from "./pages/settings-page";
import { WorldDashboardPage } from "./pages/world-dashboard-page";
import { WorldListPage } from "./pages/world-list-page";

const api = createApiClient();

export function App() {
  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <Routes>
        <Route path="/" element={<WorldListPage api={api} />} />
        <Route path="/settings" element={<SettingsPage api={api} />} />
        <Route path="/worlds/:worldId" element={<WorldDashboardPage api={api} />} />
        <Route path="/worlds/:worldId/dimensions" element={<DimensionCatalogPage api={api} />} />
        <Route path="/worlds/:worldId/maps" element={<MapLibraryPage api={api} />} />
        <Route path="/worlds/:worldId/maps/:mapId" element={<MapEditorPage api={api} />} />
        <Route
          path="/worlds/:worldId/maps/:mapId/workspace"
          element={<MapEditorPage api={api} fullscreen />}
        />
        <Route
          path="/worlds/:worldId/timeline"
          element={
            <CardTypeLibraryPage
              api={api}
              cardType="event"
              section="timeline"
              title="时间线与事件"
              createLabel="Create Event Card"
              emptyCopy="还没有事件卡。先放入一个关键节点，再把前因后果串起来。"
            />
          }
        />
        <Route
          path="/worlds/:worldId/factions"
          element={
            <CardTypeLibraryPage
              api={api}
              cardType="faction"
              section="factions"
              title="势力与组织"
              createLabel="Create Faction Card"
              emptyCopy="还没有势力卡。先创建一个核心组织，再补它的目标和资源。"
            />
          }
        />
        <Route
          path="/worlds/:worldId/relationships"
          element={
            <CardTypeLibraryPage
              api={api}
              cardType="custom"
              section="relationships"
              title="关系网"
              createLabel="Create Relationship Card"
              emptyCopy="还没有关系卡。先定义一条关键关系，再把牵引与冲突补齐。"
              matches={(card) =>
                card.type === "custom" && card.fields.library === "relationship"
              }
              createCard={(cardId, createdAt) =>
                buildStarterCard("custom", "Untitled Relationship", cardId, createdAt, {
                  library: "relationship"
                })
              }
            />
          }
        />
        <Route
          path="/worlds/:worldId/items"
          element={
            <CardTypeLibraryPage
              api={api}
              cardType="item"
              section="items"
              title={uiCopy.cardLibrary.itemsTitle}
              createLabel={uiCopy.cardLibrary.itemsCreate}
              emptyCopy={uiCopy.cardLibrary.itemsEmpty}
            />
          }
        />
        <Route
          path="/worlds/:worldId/flora"
          element={
            <CardTypeLibraryPage
              api={api}
              cardType="flora"
              section="flora"
              title={uiCopy.cardLibrary.floraTitle}
              createLabel={uiCopy.cardLibrary.floraCreate}
              emptyCopy={uiCopy.cardLibrary.floraEmpty}
            />
          }
        />
        <Route path="/worlds/:worldId/characters" element={<CharacterLibraryPage api={api} />} />
        <Route
          path="/worlds/:worldId/characters/:characterId"
          element={<CharacterPage api={api} />}
        />
        <Route
          path="/worlds/:worldId/character-skills"
          element={<CharacterSkillLibraryPage api={api} />}
        />
        <Route path="/worlds/:worldId/ai-skills" element={<AiSkillLibraryPage api={api} />} />
        <Route path="/worlds/:worldId/cards/:cardId" element={<CardPage api={api} />} />
        <Route path="/worlds/:worldId/packs" element={<PackWorkshopPage api={api} />} />
        <Route
          path="/worlds/:worldId/generations"
          element={<GenerationRecordsPage api={api} />}
        />
        <Route
          path="/worlds/:worldId/dimensions/:dimensionId"
          element={<DimensionPage api={api} />}
        />
      </Routes>
    </BrowserRouter>
  );
}
