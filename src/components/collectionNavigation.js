export function enterCollection(event) {
  if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey ||
      matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const link = event.currentTarget;
  const frame = link.closest('.app-container');
  if (!frame) return;
  event.preventDefault();
  if (frame.getAnimations().some(animation => animation.id === 'enter-collection')) return;
  const fade = frame.animate([{ opacity: 1 }, { opacity: 0 }], {
    id: 'enter-collection', duration: 220, easing: 'ease-in-out'
  });
  fade.finished.then(() => location.assign(link.href), () => {});
}
