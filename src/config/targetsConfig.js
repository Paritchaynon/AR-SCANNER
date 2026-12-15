import conflicts from './mindConflicts.json';
import { editedTargets } from './editedTargets';
import catalog from './character_database.json?raw';

const characterDb = JSON.parse(catalog);

const portraits = import.meta.glob('/src/assets/*.{png,jpg,jpeg,webp}', {
  eager: true, import: 'default'
});

function resolveModelUrl(path) {
  if (!path) return null;
  if (/^(?:https?:|data:|blob:)/i.test(path)) return path;
  return `${import.meta.env.BASE_URL}${path.replace(/^\/+/, '')}`;
}

export const targetsConfig = Object.entries(characterDb)
  .map(([id, data]) => ({
    id,
    index: data.index,
    minds: editedTargets[id]?.minds || [],
    originalImage: data.index < __BASE_MIND_COUNT__,
    data: {
      ...data,
      complete: editedTargets[id]?.complete ?? false,
      animate: editedTargets[id]?.animate ?? true,
      speed: editedTargets[id]?.speed ?? 1,
      ...editedTargets[id]?.th,
      modelFile: editedTargets[id]?.model ?? data.model,
      cardBackFile: editedTargets[id]?.cardBack ?? data.cardBack ?? '',
      cardBack: resolveModelUrl(editedTargets[id]?.cardBack ?? data.cardBack),
      cardFile: editedTargets[id]?.card ?? data.card ?? '',
      image: portraits[data.image] || data.image,
      model: resolveModelUrl(editedTargets[id]?.model ?? data.model),
      card: resolveModelUrl(editedTargets[id]?.card ?? data.card),
    },
  }))
  .sort((a, b) => a.index - b.index);

if (targetsConfig.some((target, index) => target.index !== index)) {
  throw new Error('Character target indices must be unique and contiguous from 0.');
}

export const scanTargets = targetsConfig.filter(target => target.originalImage)
  .map(target => ({ ...target, scanIndex: target.index }));
// Preserve every compiled anchor index. Only suppress a duplicate while both owners are present.
const ambiguous = conflicts.filter(pair => pair.every(({id,file}) =>
  targetsConfig.find(t=>t.id===id)?.minds.some(m=>m.hash===file))).flat();
let nextIndex = __BASE_MIND_COUNT__;
for (const target of targetsConfig) {
  for (const source of target.minds) {
    for (let image = 0; image < source.count; image++) {
      const conflict = ambiguous.some(a=>a.file===source.hash && a.n===image && a.id===target.id);
      scanTargets.push({ ...target, scanIndex: nextIndex++, conflict });
    }
  }
}
