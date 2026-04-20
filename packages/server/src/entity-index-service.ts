import {
  entityIndexEntrySchema,
  type EntityIndexEntry
} from "@world/domain";

export function buildEntityIndex(input: EntityIndexEntry[]): EntityIndexEntry[] {
  return input
    .map((entry) => entityIndexEntrySchema.parse(entry))
    .sort((left, right) => left.name.localeCompare(right.name, "en"));
}
