// Pictures of shop items and Club Radio prizes by asset key.
const PLACEHOLDER = require('../../assets/items/placeholder.png');

const ITEM_IMAGES = {
  pastel_ribbon: require('../../assets/items/wearables/ribbon.png'),
  star_hairpin: require('../../assets/items/wearables/star_hairpin.png'),
  music_badge: require('../../assets/items/wearables/music_badge.png'),
  pick_charm: require('../../assets/items/wearables/pick_charm.png'),
  tea_set: require('../../assets/items/tea_set.png'),
  club_poster: require('../../assets/items/club_poster.png'),
  warm_lamp: require('../../assets/items/warm_lamp.png'),
  flower_pot: require('../../assets/items/flower_pot.png'),
  music_stand: require('../../assets/items/music_stand.png'),
  metronome: require('../../assets/items/metronome.png'),
  clubroom_bg: require('../../assets/room/clubroom_bg.png'),
  spring_room_bg: require('../../assets/room/spring_room_bg.png'),
  evening_room_bg: require('../../assets/room/evening_room_bg.png'),
  autumn_room_bg: require('../../assets/room/autumn_room_bg.png'),
};

// Small copies of the room backgrounds: the radio reel shows dozens of cards
// at once and full-size pictures would make it stutter.
const THUMBNAILS = {
  clubroom_bg: require('../../assets/room/thumbs/clubroom_bg.png'),
  spring_room_bg: require('../../assets/room/thumbs/spring_room_bg.png'),
  evening_room_bg: require('../../assets/room/thumbs/evening_room_bg.png'),
  autumn_room_bg: require('../../assets/room/thumbs/autumn_room_bg.png'),
};

export const getItemImage = (assetKey) => ITEM_IMAGES[assetKey] || PLACEHOLDER;
export const getItemThumbnail = (assetKey) => THUMBNAILS[assetKey] || getItemImage(assetKey);
