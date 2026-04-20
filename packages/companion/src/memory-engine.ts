import {
  type CompanionContextBlock,
  type CompanionMemory,
  type CompanionMemoryHit,
  type CompanionMemoryQuery
} from "./schemas";
import { CognitionEngine } from "./cognition-engine";

export class PersistentMemoryEngine {
  private readonly cognitionEngine = new CognitionEngine();

  query(params: {
    memories: CompanionMemory[];
    query: CompanionMemoryQuery;
  }): CompanionMemoryHit[] {
    return this.cognitionEngine.retrieve(params).hits;
  }

  trace(params: {
    memories: CompanionMemory[];
    query: CompanionMemoryQuery;
  }) {
    return this.cognitionEngine.retrieve(params).trace;
  }

  buildContextBlocks(hits: CompanionMemoryHit[]): CompanionContextBlock[] {
    return hits.map((hit) => ({
      label: `${hit.memory.kind}:${hit.memory.title}`,
      source: hit.memory.source,
      text: hit.memory.text
    }));
  }
}
