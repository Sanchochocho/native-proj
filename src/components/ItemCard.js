import React from 'react';
import { Image, Text, View } from 'react-native';
import { Card, Pill, GameButton } from './ui';
import { COLORS, ITEMS, MEMBERS } from '../utils/constants';
import { getItemImage, getItemThumbnail } from '../utils/itemImages';

const CATEGORY_META = {
  accessories: { label: 'Аксессуар', bg: '#FBE0E6', color: '#93375A' },
  room: { label: 'Комната', bg: '#DDF0E1', color: '#2F6340' },
  music: { label: 'Музыка', bg: '#D9E8F5', color: '#35597C' },
  backgrounds: { label: 'Фон', bg: '#EBDDF3', color: '#6A4A86' },
};

export default function ItemCard({ item, mode = 'shop', owned = false, locked = false, insufficientFunds = false, onPress, onEquip, onUnequip, equipped = false, busy = false }) {
  const assetKey = item.asset_key || item.assetKey;
  const image = item.category === 'backgrounds' ? getItemThumbnail(assetKey) : getItemImage(assetKey);
  const description = ITEMS.find((entry) => entry.id === item.item_id || entry.id === item.id)?.description;
  const category = CATEGORY_META[item.category] || CATEGORY_META.room;
  const member = MEMBERS.find((entry) => entry.id === item.equipped_member_id);
  const slot = slotLabel(item.slot);
  const imageStyle = item.category === 'backgrounds' ? { width: '100%', height: '100%' } : { width: 98, height: 98 };

  return (
    <Card padding={10} style={{ flex: 1 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 5 }}>
        <Pill label={category.label} color={category.bg} textColor={category.color} />
        <Text style={{ color: COLORS.muted, fontSize: 11, fontWeight: '900' }}>ур. {item.required_level ?? item.requiredLevel ?? 1}</Text>
      </View>
      <View style={{ height: 112, alignItems: 'center', justifyContent: 'center', borderRadius: 11, backgroundColor: category.bg, marginVertical: 9, overflow: 'hidden' }}>
        {item.category === 'accessories' ? <View style={{ position: 'absolute', width: 84, height: 84, borderRadius: 42, backgroundColor: '#FFFFFF77' }} /> : null}
        <Image source={image} style={imageStyle} resizeMode={item.category === 'backgrounds' ? 'cover' : 'contain'} fadeDuration={0} />
      </View>
      <Text numberOfLines={3} style={{ color: COLORS.ink, fontSize: 14, lineHeight: 18, fontWeight: '900', minHeight: 36 }}>{item.name}</Text>
      <Text numberOfLines={3} style={{ color: COLORS.muted, fontSize: 12, lineHeight: 16, minHeight: 48, marginTop: 3 }}>{description || `${slot} · ${targetLabel(item.target_type)}`}</Text>
      <View style={{ flex: 1, marginTop: 8, marginBottom: 9, justifyContent: 'flex-end' }}>
        {mode === 'shop' ? (
          owned ? <Pill icon="check" label="Уже у тебя" color="#DDF0E1" textColor="#2F6340" />
            : locked ? <Pill icon="lock" label={`С уровня ${item.required_level ?? item.requiredLevel}`} color="#EFE7E4" textColor="#6F6074" />
              : <Pill label={slot} color="#F7F0E8" textColor="#6F6074" />
        ) : (
          <Pill icon={equipped ? 'check' : undefined} label={equipped ? (item.slot === 'background' ? 'Сейчас' : item.target_type === 'room' ? 'В комнате' : member?.shortName || 'Надето') : slot} color={equipped ? '#DDF0E1' : '#F7F0E8'} textColor={equipped ? '#2F6340' : '#6F6074'} />
        )}
      </View>
      {mode === 'shop' ? (
        <GameButton title={owned ? 'Куплено' : locked ? 'Закрыто' : insufficientFunds ? 'Мало монет' : `Купить · ${item.price}`} variant={owned || locked || insufficientFunds ? 'quiet' : 'gold'} onPress={onPress} disabled={owned || locked || insufficientFunds || busy} compact />
      ) : (
        <View style={{ gap: 7 }}>
          <GameButton title={equipped ? (item.target_type === 'member' ? 'Сменить' : item.slot === 'background' ? 'Сбросить' : 'Снять') : item.target_type === 'room' ? 'Поставить' : 'Примерить'} variant={equipped ? 'quiet' : 'gold'} onPress={equipped && item.target_type === 'room' ? onUnequip : onEquip} disabled={busy} compact />
          {equipped && item.target_type === 'member' ? <GameButton title="Снять" variant="soft" onPress={onUnequip} disabled={busy} compact /> : null}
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
