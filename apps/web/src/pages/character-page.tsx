import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { CharacterProfileEditor } from "../components/character-profile-editor";
import { CharacterRoleplayPanel } from "../components/character-roleplay-panel";
import { WorkbenchShell } from "../components/workbench-shell";
import type {
  ApiClient,
  CharacterProfileRecord,
  CharacterSkillRecord,
  DimensionRecordRecord,
  EntityIndexEntryRecord,
  WorldCardRecord
} from "../lib/api-client";

export function CharacterPage({
  api
}: {
  api: Pick<
    ApiClient,
    | "getCharacter"
    | "listEntities"
    | "listDimensions"
    | "listCharacterSkills"
    | "listCards"
    | "saveCharacter"
    | "listCharacterDialogues"
    | "getCharacterDialogue"
    | "createCharacterDialogue"
    | "deleteCharacterDialogue"
    | "roleplayWithCharacter"
    | "uploadAsset"
    | "generateImage"
    | "generateImagePrompt"
  >;
}) {
  const { worldId = "", characterId = "" } = useParams();
  const [character, setCharacter] = useState<CharacterProfileRecord | null>(null);
  const [entities, setEntities] = useState<EntityIndexEntryRecord[]>([]);
  const [skills, setSkills] = useState<CharacterSkillRecord[]>([]);
  const [cards, setCards] = useState<WorldCardRecord[]>([]);
  const [dimensions, setDimensions] = useState<DimensionRecordRecord[]>([]);

  useEffect(() => {
    void api.getCharacter(worldId, characterId).then(setCharacter);
    void api.listEntities(worldId).then(setEntities);
    void api.listDimensions(worldId).then(setDimensions);
    void api.listCharacterSkills(worldId).then(setSkills);
    void api.listCards(worldId).then(setCards);
  }, [api, characterId, worldId]);

  async function handleSaveCharacter(
    nextCharacter: CharacterProfileRecord
  ): Promise<CharacterProfileRecord> {
    const savedCharacter = await api.saveCharacter(worldId, nextCharacter);

    setCharacter(savedCharacter);
    setEntities((current) =>
      current.map((entity) =>
        entity.id === savedCharacter.id && entity.kind === "character"
          ? {
              ...entity,
              name: savedCharacter.name,
              summary: savedCharacter.summary,
              status: savedCharacter.status,
              image_url: savedCharacter.image_url
            }
          : entity
      )
    );

    return savedCharacter;
  }

  if (!character) {
    return <main className="page-state">正在加载角色档案...</main>;
  }

  return (
    <WorkbenchShell title={character.name} worldId={worldId} section="characters">
      <div className="workbench-stack character-game-ui">
        <CharacterProfileEditor
          character={character}
          entityOptions={entities}
          skillOptions={skills}
          cards={cards}
          dimensions={dimensions}
          worldId={worldId}
          api={api}
          onChange={setCharacter}
          onSave={handleSaveCharacter}
        />
        <CharacterRoleplayPanel
          worldId={worldId}
          character={character}
          entityOptions={entities}
          api={api}
        />
      </div>
    </WorkbenchShell>
  );
}
