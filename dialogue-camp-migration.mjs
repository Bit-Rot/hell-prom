import {oncePerRun} from './dialogue-conditions.mjs';

// Original campsite IDs in source order, grouped by their former pair files.
export const legacyCampGroups = [
  ["camp-east-exit","camp-one-lane","camp-corner-piece"],
  ["camp-away-bleachers","camp-shoe-sizes","camp-one-real-guess"],
  ["camp-pinsetter","camp-bent-stool","camp-heavy-end"],
  ["camp-four-bars","camp-parking-lot-lesson","camp-cut-list"],
  ["camp-last-stop","camp-minutes","camp-moth-radio"],
  ["camp-key-ring","camp-july-clock","camp-the-spare-jug"],
  ["camp-from-the-wing","camp-back-row","camp-under-the-table"],
  ["camp-page-twelve","camp-quiet-end","camp-last-shift"],
  ["camp-cart-jam","camp-tin-marks","camp-one-landmark"],
  ["camp-lantern-and-tape","camp-purple-stitch","camp-floor-mic"],
];

const priorityOrder = [
  legacyCampGroups.at(-1)[0], ...legacyCampGroups.slice(0,-1).map(group => group[0]),
  ...legacyCampGroups.map(group => group[1]), ...legacyCampGroups.map(group => group[2]),
];

export const legacyCampIds = new Set(legacyCampGroups.flat());
export const legacyCampfireId = 'campfire-lantern';
const legacyCampPriority = id => (priorityOrder.length - priorityOrder.indexOf(id)) * 10;

export function upgradeLegacyCampScene(scene, legacyCampfire = false) {
  if (!scene?.campPair && (!legacyCampfire || scene?.id !== legacyCampfireId)) return scene;
  const {campPair,...updated} = scene;
  const party = campPair ? [...scene.cast.left,...scene.cast.right].map(id => ({party:id})) : [];
  return oncePerRun({
    ...updated,
    priority:scene.priority ?? (campPair ? legacyCampPriority(scene.id) : 0),
    trigger:{...scene.trigger,when:[...party,...(scene.trigger.when ?? [])]},
  });
}

export function upgradeLegacyCampChange(change) {
  if (!change) return change;
  const {before,after} = change;
  const oldCampfire = before?.id === legacyCampfireId && before.priority === undefined;
  return {...change,before:upgradeLegacyCampScene(before,oldCampfire),after:upgradeLegacyCampScene(after,oldCampfire)};
}
