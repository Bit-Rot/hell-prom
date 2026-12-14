export const labelOf = value => String(value).replace(/([a-z0-9])([A-Z])/g,'$1 $2').replaceAll('-',' ')
  .replace(/^./,letter => letter.toUpperCase()).replace(/\b(Hp|Xp|Id)\b/g,term => term.toUpperCase());

export const sceneTitleFromId = id => id.replace(/^camp-/, '').replaceAll('-', ' ').replace(/^./, letter => letter.toUpperCase());

export function withSceneName(scene) {
  if (typeof scene?.id !== 'string' || Object.hasOwn(scene,'name')) return scene;
  return {...scene,name:sceneTitleFromId(scene.id)};
}

export const displayNameKey = name => typeof name === 'string' ? name.trim().replace(/\s+/g,' ').toLowerCase() : '';

export function validateDisplayNames(names, section) {
  const seen = new Set();
  for (const name of names) {
    const key = displayNameKey(name);
    if (!key) throw new Error(section + ' needs a non-empty display name for every entry.');
    if (seen.has(key)) throw new Error(section + ' already has an entry named “' + name.trim() + '”. Choose a unique display name.');
    seen.add(key);
  }
}

export function createRecordId(name, fallback, taken) {
  const slug = name.normalize('NFKD').replace(/\p{Mark}/gu,'').toLowerCase()
    .replace(/[^a-z0-9]+/g,'-').replace(/^-/,'').slice(0,96).replace(/-$/,'');
  const reserved = /^(?:constructor|con|prn|aux|nul|com[1-9]|lpt[1-9])$/;
  const stem = /^[a-z]/.test(slug) && !reserved.test(slug) ? slug : [fallback,slug].filter(Boolean).join('-');
  let id = stem;
  for (let suffix = 2; taken(id); suffix++) id = stem + '-' + suffix;
  return id;
}
