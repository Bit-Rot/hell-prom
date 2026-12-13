import {normalizeSceneTag} from './dialogue-conditions.mjs';

const isTag = tag => typeof tag === 'string' && tag.trim().length > 0;

export function normalizeTags(tags) {
  return Array.isArray(tags) ? [...new Set(tags.filter(isTag).map(normalizeSceneTag))] : [];
}

export const tagConditionTypes = {
  runTag:'Run tag', notRunTag:'Run tag absent', permanentTag:'Permanent tag', notPermanentTag:'Permanent tag absent',
};

export function matchesGameplayConditions({tags,characterIds}, conditions = []) {
  return conditions.every(condition => {
    if (condition.party) return characterIds?.includes(condition.party);
    if (condition.runTag) return tags.hasRunTag(condition.runTag);
    if (condition.notRunTag) return !tags.hasRunTag(condition.notRunTag);
    if (condition.notPermanentTag) return !tags.hasPermanentTag(condition.notPermanentTag);
    return tags.hasPermanentTag(condition.permanentTag);
  });
}

export class GameplayTags {
  #run;
  #permanent;

  constructor({runTags, permanentTags = new Set()} = {}) {
    this.#run = new Set(normalizeTags(runTags));
    this.#permanent = permanentTags;
    if (permanentTags instanceof Set) {
      for (const tag of permanentTags) {
        const canonical = normalizeSceneTag(tag);
        if (canonical === tag) continue;
        permanentTags.delete(tag);
        permanentTags.add(canonical);
      }
    }
  }

  hasRunTag(tag) {
    tag = normalizeSceneTag(tag);
    return isTag(tag) && (this.#run.has(tag) || this.#permanent.has(tag));
  }

  hasPermanentTag(tag) {
    tag = normalizeSceneTag(tag);
    return isTag(tag) && this.#permanent.has(tag);
  }

  addRunTag(tag) {
    tag = normalizeSceneTag(tag);
    if (!isTag(tag) || this.#run.has(tag)) return false;
    this.#run.add(tag);
    return true;
  }

  removeRunTag(tag) {
    tag = normalizeSceneTag(tag);
    return this.#run.delete(tag);
  }

  grantPermanentTag(tag) {
    tag = normalizeSceneTag(tag);
    if (!isTag(tag) || this.#permanent.has(tag)) return false;
    this.#permanent.add(tag);
    return true;
  }

  runEntries() {
    return [...this.#run];
  }
}
