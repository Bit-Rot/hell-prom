export const sceneSeenTag = id => 'seen-scene:' + id;

export function oncePerRun(scene) {
  const key = sceneSeenTag(scene.id);
  if (scene.trigger.when?.some(condition => condition.notRunTag === key)) return scene;
  const ids = new Set(scene.beats.map(beat => beat.id));
  let id = 'mark-scene-seen';
  let suffix = 1;
  while (ids.has(id)) id = 'mark-scene-seen-' + suffix++;
  return {
    ...scene,
    trigger:{...scene.trigger,when:[...(scene.trigger.when ?? []),{notRunTag:key}]},
    beats:[{id,type:'grant',tag:key},...scene.beats],
  };
}
