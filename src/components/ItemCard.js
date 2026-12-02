import React from 'react';
import { Image, Text, View } from 'react-native';
import { Card, Pill, GameButton } from './ui';
import { COLORS } from '../utils/constants';

const ITEM_IMAGES = {
  pastel_ribbon: require('../../assets/items/pastel_ribbon.png'),
  star_hairpin: require('../../assets/items/star_hairpin.png'),
  music_badge: require('../../assets/items/music_badge.png'),
  pick_charm: require('../../assets/items/pick_charm.png'),
  tea_set: require('../../assets/items/tea_set.png'),
  club_poster: require('../../assets/items/club_poster.png'),
  warm_lamp: require('../../assets/items/warm_lamp.png'),
  flower_pot: require('../../assets/items/flower_pot.png'),
  music_stand: require('../../assets/items/music_stand.png'),
  metronome: require('../../assets/items/metronome.png'),
};

export default function ItemCard({ item, mode = 'shop', owned = false, locked = false, onPress, onEquip, equipped = false }) {
  const image = ITEM_IMAGES[item.asset_key || item.assetKey] || require('../../assets/items/placeholder.png');
  return (
    <Card padding={11} style={{ flex: 1, minWidth: 145 }}>
      <View style={{ alignItems: 'center', justifyContent: 'center', backgroundColor: '#F8F0E9', borderRadius: 15, padding: 7, marginBottom: 9 }}>
        <Image source={image} style={{ width: 78, height: 78 }} resizeMode="contain" fadeDuration={0} />
      </View>
      <Text style={{ color: COLORS.ink, fontSize: 12, fontWeight: '900', minHeight: 32 }}>{item.name}</Text>
      <Text style={{ color: COLORS.muted, fontSize: 10, marginTop: 3 }}>{slotLabel(item.slot)} · ур. {item.required_level ?? item.requiredLevel}</Text>
      <View style={{ marginTop: 7, minHeight: 22, justifyContent: 'center' }}>
        {owned ? <Pill label="В инвентаре" color={COLORS.mintLight} textColor="#527B5D" /> : locked ? <Pill label={`Откроется на ур. ${item.required_level ?? item.requiredLevel}`} color="#F1E7E6" textColor="#9C6B71" /> : null}
        {equipped ? <Pill label="Надето" color={COLORS.lavenderLight} /> : null}
      </View>
      {mode === 'shop' ? <GameButton title={owned ? 'Куплено' : locked ? 'Закрыто' : `Купить · ${item.price} ◉`} onPress={onPress} disabled={owned || locked} compact style={{ marginTop: 8 }} /> : <GameButton title={equipped ? 'Снять' : 'Надеть'} variant={equipped ? 'soft' : 'primary'} onPress={onEquip} compact style={{ marginTop: 8 }} />}
    </Card>
  );
}

function slotLabel(slot) {
  const labels = { hair: 'Волосы', neck: 'На шею', accessory: 'Аксессуар', table: 'Стол', wall: 'Стена', floor: 'Пол', sofa: 'Диван' };
  return labels[slot] || slot;
}
