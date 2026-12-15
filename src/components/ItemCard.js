import React from 'react';
import { Image, Text, View } from 'react-native';
import { Card, Pill, GameButton } from './ui';
import { COLORS, ITEMS, MEMBERS } from '../utils/constants';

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
  spring_room_bg: require('../../assets/room/spring_room_bg.png'),
  evening_room_bg: require('../../assets/room/evening_room_bg.png'),
  autumn_room_bg: require('../../assets/room/autumn_room_bg.png'),
};

const CATEGORY_META = {
  accessories: { label: 'АКСЕССУАР', bg: '#F8E8EC', color: '#A15F74' },
  room: { label: 'ДЛЯ КОМНАТЫ', bg: '#E9F0E9', color: '#55785D' },
  music: { label: 'МУЗЫКА', bg: '#E8EDF4', color: '#596A91' },
  backgrounds: { label: 'ФОНЫ', bg: '#ECEAF3', color: '#69617D' },
};

export default function ItemCard({ item, mode = 'shop', owned = false, locked = false, insufficientFunds = false, onPress, onEquip, onUnequip, equipped = false, busy = false }) {
  const image = ITEM_IMAGES[item.asset_key || item.assetKey] || require('../../assets/items/placeholder.png');
  const description = ITEMS.find((entry) => entry.id === item.item_id || entry.id === item.id)?.description;
  const category = CATEGORY_META[item.category] || CATEGORY_META.room;
  const member = MEMBERS.find((entry) => entry.id === item.equipped_member_id);
  const slot = slotLabel(item.slot);
  const imageStyle = item.category === 'backgrounds' ? { width: '100%', height: '100%' } : { width: 98, height: 98 };

  return (
    <Card padding={10} style={{ flex: 1, minWidth: 145 }}>
      <View style={{ minHeight: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 5 }}>
        <Pill label={category.label} color={category.bg} textColor={category.color} />
        <Text style={{ color: COLORS.muted, fontSize: 9, fontWeight: '900' }}>УР. {item.required_level ?? item.requiredLevel ?? 1}</Text>
      </View>
      <View style={{ height: 112, alignItems: 'center', justifyContent: 'center', backgroundColor: category.bg, borderWidth: 1, borderColor: category.color + '30', marginTop: 9, marginBottom: 9, overflow: 'hidden' }}>
        {item.category === 'accessories' ? <View style={{ position: 'absolute', width: 80, height: 80, borderRadius: 40, backgroundColor: '#FFFFFF66' }} /> : null}
        <Image source={image} style={imageStyle} resizeMode="contain" fadeDuration={0} />
      </View>
      <Text numberOfLines={2} style={{ color: COLORS.ink, fontSize: 12, lineHeight: 16, fontWeight: '900', minHeight: 32 }}>{item.name}</Text>
      <Text numberOfLines={2} style={{ color: COLORS.muted, fontSize: 10, lineHeight: 14, minHeight: 28, marginTop: 3 }}>{description || `${slot} · ${targetLabel(item.target_type)}`}</Text>
      <View style={{ marginTop: 8, minHeight: 25, justifyContent: 'center' }}>
        {mode === 'shop' ? (
          owned ? <Pill label="УЖЕ В ИНВЕНТАРЕ" color={COLORS.mintLight} textColor="#527B5D" />
            : locked ? <Pill label={`ОТКРОЕТСЯ НА УР. ${item.required_level ?? item.requiredLevel}`} color="#F1E7E6" textColor="#9C6B71" />
              : <Pill label={slot.toUpperCase()} color="#F4EEE8" textColor="#786977" />
        ) : (
          <Pill label={equipped ? (item.slot === 'background' ? 'АКТИВНЫЙ ФОН' : item.target_type === 'room' ? 'В КЛУБНОЙ КОМНАТЕ' : `НАДЕТО · ${member?.shortName || ''}`) : slot.toUpperCase()} color={equipped ? COLORS.lavenderLight : '#F4EEE8'} textColor={equipped ? COLORS.plum : '#786977'} />
        )}
      </View>
      {mode === 'shop' ? (
        <GameButton title={owned ? 'Куплено' : locked ? 'Ур. закрыт' : insufficientFunds ? 'Не хватает монет' : `Купить · ${item.price}`} icon={!owned && !locked && !insufficientFunds ? '◉' : undefined} variant={owned || locked || insufficientFunds ? 'soft' : 'gold'} onPress={onPress} disabled={owned || locked || insufficientFunds || busy} compact style={{ marginTop: 8, paddingHorizontal: 7 }} />
      ) : (
        <View style={{ flexDirection: 'row', gap: 5, marginTop: 8 }}>
          <GameButton title={equipped ? (item.target_type === 'member' ? 'Сменить' : item.slot === 'background' ? 'Сбросить' : 'Снять') : item.target_type === 'room' ? 'Поставить' : 'Примерить'} variant={equipped ? 'soft' : 'primary'} onPress={equipped && item.target_type === 'room' ? onUnequip : onEquip} disabled={busy} compact style={{ flex: 1, paddingHorizontal: 6 }} />
          {equipped && item.target_type === 'member' ? <GameButton title="Снять" variant="ghost" onPress={onUnequip} disabled={busy} compact style={{ paddingHorizontal: 7 }} /> : null}
        </View>
      )}
    </Card>
  );
}

function targetLabel(targetType) {
  return targetType === 'room' ? 'клубная комната' : 'героини клуба';
}

function slotLabel(slot) {
  const labels = { hair: 'Причёска', neck: 'Подвеска', accessory: 'Значок', table: 'На стол', wall: 'На стену', floor: 'На пол', sofa: 'Для дивана', background: 'Фон комнаты' };
  return labels[slot] || slot;
}
