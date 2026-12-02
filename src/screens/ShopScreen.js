import React, { useMemo, useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import ItemCard from '../components/ItemCard';
import { Card, EmptyState, GameButton, Pill, Screen, useUiSound } from '../components/ui';
import { COLORS } from '../utils/constants';
import { useGameStore } from '../store/gameStore';
import { getClubLevel } from '../services/ProgressService';

const FILTERS = [
  { id: 'all', label: 'Все' },
  { id: 'accessories', label: 'Аксессуары' },
  { id: 'room', label: 'Комната' },
  { id: 'music', label: 'Музыка' },
];

export default function ShopScreen() {
  const navigation = useNavigation();
  const items = useGameStore((s) => s.items);
  const inventory = useGameStore((s) => s.inventory);
  const club = useGameStore((s) => s.club);
  const busy = useGameStore((s) => s.busy);
  const buyItem = useGameStore((s) => s.buyItem);
  const playSound = useUiSound();
  const [filter, setFilter] = useState('all');
  const level = getClubLevel(club?.total_xp || 0);
  const owned = new Set(inventory.map((i) => i.item_id));
  const visible = useMemo(() => filter === 'all' ? items : items.filter((item) => item.category === filter), [items, filter]);

  const buy = (item) => {
    Alert.alert('Купить предмет?', `${item.name}\nЦена: ${item.price} Club Coins`, [
      { text: 'Отмена', style: 'cancel' },
      { text: 'Купить', onPress: async () => {
        try {
          const result = await buyItem(item.id);
          playSound('coin');
          Alert.alert('Покупка успешна! ✨', `${item.name} добавлен в инвентарь.${result.newlyUnlocked?.length ? '\nОткрыто новое достижение!' : ''}`, [{ text: 'Отлично' }]);
        } catch (e) { Alert.alert('Не удалось купить', e.message || 'Попробуй позже.'); }
      } },
    ]);
  };

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View><Text style={{ color: COLORS.muted, fontSize: 11 }}>CLUB STORE</Text><Text style={{ color: COLORS.ink, fontSize: 25, fontWeight: '900', marginTop: 2 }}>Магазин</Text></View>
        <View style={{ alignItems: 'flex-end', gap: 5 }}><Pill label={`◉ ${club?.coins || 0} монет`} color={COLORS.goldLight} textColor="#9A7139" /><Text style={{ color: COLORS.muted, fontSize: 10 }}>Уровень клуба: {level}</Text></View>
      </View>
      <Card style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
        <Text style={{ fontSize: 28 }}>🛍️</Text>
        <View style={{ flex: 1 }}><Text style={{ color: COLORS.ink, fontSize: 12, fontWeight: '900' }}>Сделай клуб уютнее</Text><Text style={{ color: COLORS.muted, fontSize: 10, lineHeight: 15, marginTop: 3 }}>Покупай косметические предметы за монеты, полученные за задания.</Text></View>
        <GameButton title={`Инвентарь (${inventory.length})`} variant="soft" compact onPress={() => navigation.navigate('Inventory')} />
      </Card>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {FILTERS.map((item) => <View key={item.id} style={{ flex: 1 }}><GameButton title={item.label} variant={filter === item.id ? 'primary' : 'ghost'} compact onPress={() => setFilter(item.id)} /></View>)}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 11 }}>
        {visible.map((item) => {
          const alreadyOwned = owned.has(item.id);
          const locked = level < item.required_level;
          return <View key={item.id} style={{ width: '48.5%' }}><ItemCard item={item} owned={alreadyOwned} locked={locked} onPress={() => buy(item)} /></View>;
        })}
      </View>
      {!visible.length ? <EmptyState emoji="🎁" title="В этой категории пока пусто" description="Попробуй выбрать другую категорию." /> : null}
      <Text style={{ color: COLORS.muted, fontSize: 10, lineHeight: 15, textAlign: 'center' }}>Предметы покупаются один раз. Требование по уровню и цена заданы каталогом и не меняются игроком.</Text>
    </Screen>
  );
}
