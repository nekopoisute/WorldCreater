import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { CharacterProfileEditor } from "../components/character-profile-editor";
import { WorkbenchShell } from "../components/workbench-shell";
import type {
  ApiClient,
  CharacterProfileRecord,
  CharacterSkillRecord,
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
    | "listCharacterSkills"
    | "listCards"
    | "saveCharacter"
    | "uploadAsset"
    | "generateImage"
    | "generateImagePrompt"
  >;
}) {
  const { worldId = "", characterId = "" } = useParams();
  const [character, setCharacter] = useState<CharacterProfileRecord | null>(null);
  const [entities, setEntities] = useState<EntityIndexEntryRecord[]>([]);
  const [skills, setSkills] = useState<CharacterSkillRecord[]>([]);
  const [itemCards, setItemCards] = useState<WorldCardRecord[]>([]);

  useEffect(() => {
    void api.getCharacter(worldId, characterId).then(setCharacter);
    void api.listEntities(worldId).then(setEntities);
    void api.listCharacterSkills(worldId).then(setSkills);
    void api
      .listCards(worldId)
      .then((cards) => setItemCards(cards.filter((c) => c.type === "item")));
  }, [api, characterId, worldId]);

  if (!character) {
    return <main className="page-state">正在加载人物档案...</main>;
  }

  return (
    <WorkbenchShell title={character.name} worldId={worldId} section="characters">
      <CharacterProfileEditor
        character={character}
        entityOptions={entities}
        skillOptions={skills}
        itemCards={itemCards}
        worldId={worldId}
        api={api}
        onChange={setCharacter}
        onSave={async (nextCharacter) => {
          await api.saveCharacter(worldId, nextCharacter);
          setCharacter(nextCharacter);
        }}
      />
    </WorkbenchShell>
  );
}
