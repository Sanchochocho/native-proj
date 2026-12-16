// Where things go: clothes on the members and furniture in the club room.
//
// Nothing here is tuned per pair. A member says where her hair, chest and collar
// are in every pose, a room says where its wall, table and floor are, and an
// item only says how big it is and which of its own points is the fixing one.
// So a new item needs one line, and a new member, pose or room needs its points.

export const SPRITE_SIZE = 160; // character sprites are 160×160, points are in their pixels
export const POSES = ['idle', 'happy', 'practice'];

// hair: side of the head, tilted along it. accessory: the guitar strap, or the
// chest for members without one. neck: middle of the collar.
export const MEMBER_POINTS = {
  yui: {
    idle: { hair: [101, 27, 24], accessory: [90.5, 80], neck: [79.5, 70] },
    happy: { hair: [117, 31, 24], accessory: [106, 83], neck: [94.5, 73.5] },
    practice: { hair: [92, 30, 24], accessory: [79.5, 83], neck: [70, 75.5] },
  },
  mio: {
    idle: { hair: [107, 28, 24], accessory: [98.5, 80], neck: [88, 70] },
    happy: { hair: [102, 30, 24], accessory: [94.5, 80], neck: [87, 74] },
    practice: { hair: [91, 32, 24], accessory: [80, 84], neck: [69, 77] },
  },
  ritsu: {
    idle: { hair: [98, 32, 24], accessory: [88.5, 81], neck: [79, 71.5] },
    happy: { hair: [99, 36, 24], accessory: [90, 85], neck: [78.5, 75.5] },
    practice: { hair: [96, 34, 24], accessory: [86.5, 83], neck: [76, 76] },
  },
  tsumugi: {
    idle: { hair: [97, 31, 24], accessory: [88.5, 81], neck: [77, 72] },
    happy: { hair: [90, 34, 24], accessory: [83.5, 87], neck: [71, 74] },
    practice: { hair: [91, 30, 24], accessory: [81, 80], neck: [70, 72] },
  },
  azusa: {
    idle: { hair: [101, 30, 24], accessory: [88, 81], neck: [76, 72] },
    happy: { hair: [97, 34, 24], accessory: [84.5, 82], neck: [73, 73.5] },
    practice: { hair: [107, 30, 24], accessory: [91.5, 81], neck: [81.5, 75] },
  },
};

// size: the picture in pixels. width: how wide it is worn, in sprite pixels.
// pivot: the part of the picture that is put on the point (0…1).
export const WEARABLE_SHAPES = {
  pastel_ribbon: { slot: 'hair', size: [256, 197], width: 25, pivot: [0.5, 0.42] },
  star_hairpin: { slot: 'hair', size: [256, 151], width: 21, pivot: [0.56, 0.5] },
  music_badge: { slot: 'accessory', size: [256, 223], width: 10, pivot: [0.52, 0.5] },
  pick_charm: { slot: 'neck', size: [212, 256], width: 12, pivot: [0.5, 0.02] },
};

const pct = (value) => `${Math.round(value * 1000) / 1000}%`;

// Box of a worn item in pixels of the character sprite, or null.
export function wearableBox(assetKey, memberId, pose = 'idle') {
  const shape = WEARABLE_SHAPES[assetKey];
  const points = MEMBER_POINTS[memberId]?.[pose] || MEMBER_POINTS[memberId]?.idle;
  const point = shape && points?.[shape.slot];
  if (!point) return null;
  const [x, y, rotate = 0] = point;
  const height = (shape.width * shape.size[1]) / shape.size[0];
  return { left: x - shape.width * shape.pivot[0], top: y - height * shape.pivot[1], width: shape.width, height, rotate, pivot: shape.pivot };
}

export function wearableStyle(assetKey, memberId, pose) {
  const box = wearableBox(assetKey, memberId, pose);
  if (!box) return null;
  const part = (value) => pct((value / SPRITE_SIZE) * 100);
  return {
    position: 'absolute', zIndex: 2, left: part(box.left), top: part(box.top), width: part(box.width), height: part(box.height),
    transformOrigin: `${pct(box.pivot[0] * 100)} ${pct(box.pivot[1] * 100)}`, transform: [{ rotate: `${box.rotate}deg` }],
  };
}

// All rooms are drawn to one plan (960×600), so they share these points, given
// in parts of the picture. A room with another plan gets its own entry.
const COMMON_ROOM = {
  wall: { x: 0.845, y: 0.21 }, // free wall between the blackboard and the corner
  table: { x: 0.5, y: 0.548 }, // top of the low table
  floor: { x: 0.2, y: 0.645 }, // by the wall, between two members
};
export const ROOM_SPOTS = { clubroom_bg: COMMON_ROOM, spring_room_bg: COMMON_ROOM, evening_room_bg: COMMON_ROOM, autumn_room_bg: COMMON_ROOM };

// height: part of the room height. from: which part of the picture stands on the spot.
export const ROOM_SHAPES = {
  club_poster: { slot: 'wall', size: [207, 256], height: 0.23, pivot: [0.5, 0.5] },
  tea_set: { slot: 'table', size: [256, 192], height: 0.15, pivot: [0.5, 0.95] },
  warm_lamp: { slot: 'table', size: [183, 256], height: 0.21, pivot: [0.5, 0.97] },
  metronome: { slot: 'table', size: [202, 256], height: 0.15, pivot: [0.47, 0.95] },
  flower_pot: { slot: 'floor', size: [223, 256], height: 0.24, pivot: [0.53, 0.96] },
  music_stand: { slot: 'floor', size: [191, 256], height: 0.27, pivot: [0.5, 0.95] },
};

// Pixel box of an item for a stage of any proportions: the picture is never stretched.
export function roomItemBox(assetKey, backgroundKey, stageWidth, stageHeight) {
  const shape = ROOM_SHAPES[assetKey];
  const spot = shape && (ROOM_SPOTS[backgroundKey] || COMMON_ROOM)[shape.slot];
  if (!spot) return null;
  const height = shape.height * stageHeight;
  const width = (height * shape.size[0]) / shape.size[1];
  return { left: spot.x * stageWidth - width * shape.pivot[0], top: spot.y * stageHeight - height * shape.pivot[1], width, height };
}
