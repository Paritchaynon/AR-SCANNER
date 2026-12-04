const files = import.meta.glob('./edited/*.json', { eager: true, import: 'default' });
export const editedTargets = Object.fromEntries(Object.entries(files).map(([path, value]) => [
  path.split('/').pop().slice(0,-5), value
]));
export function applyTranslations(raw, language) {
  const resource = JSON.parse(raw);
  for (const [id, edit] of Object.entries(editedTargets)) {
    Object.assign(resource.targets[id], edit[language]);
  }
  return resource;
}

