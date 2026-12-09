import React, { useMemo, useState } from 'react';
import { Alert, ScrollView, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import ItemCard from '../components/ItemCard';
import { Card, EmptyState, GameButton, Pill, Screen, useUiSound } from '../components/ui';
import { CARE_FOODS, COLORS } from '../utils/constants';
import { useGameStore } from '../store/gameStore';
import { getClubLevel } from '../services/ProgressService';

const FILTERS = [
  { id: 'all', label: 'Все' },
  { id: 'accessories', label: 'Аксессуары' },
  { id: 'room', label: 'Комната' },
  { id: 'music', label: 'Музыка' },
  { id: 'food', label: 'Еда' },
];

export default function ShopScreen() {
  const navigation = useNavigation();
  const items = useGameStore((s) => s.items);
  const inventory = useGameStore((s) => s.inventory);
  const foodStock = useGameStore((s) => s.foodStock);
  const club = useGameStore((s) => s.club);
  const busy = useGameStore((s) => s.busy);
  const buyItem = useGameStore((s) => s.buyItem);
  const buyCareFood = useGameStore((s) => s.buyCareFood);
  const playSound = useUiSound();
  const [filter, setFilter] = useState('all');
  const level = getClubLevel(club?.total_xp || 0);
  const owned = new Set(inventory.map((i) => i.item_id));
  const visible = useMemo(() => filter === 'food' ? CARE_FOODS : filter === 'all' ? items : items.filter((item) => item.category === filter), [items, filter]);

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

  const buyFood = (food) => {
    Alert.alert('Пополнить запас еды?', `${food.icon} ${food.name}\nСытость: +${food.hunger}\nЦена: ${food.price} монет`, [
      { text: 'Отмена', style: 'cancel' },
      { text: 'Купить 1 шт.', onPress: async () => {
        try {
          const result = await buyCareFood(food.id);
          playSound('coin');
          Alert.alert('Покупка успешна!', `${food.name} добавлено в запас клуба. Теперь в запасе: ${result.stock} шт.`);
        } catch (error) {
          Alert.alert('Не удалось купить', error.message || 'Попробуй позже.');
        }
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
        <View style={{ flex: 1 }}><Text style={{ color: COLORS.ink, fontSize: 12, fontWeight: '900' }}>Клубный магазин и буфет</Text><Text style={{ color: COLORS.muted, fontSize: 10, lineHeight: 15, marginTop: 3 }}>Покупай декор и еду. Настроение участниц поднимают мини-игры.</Text></View>
        <GameButton title={`Инвентарь (${inventory.length})`} variant="soft" compact onPress={() => navigation.navigate('Inventory')} />
      </Card>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
        {FILTERS.map((item) => <GameButton key={item.id} title={item.label} variant={filter === item.id ? 'primary' : 'ghost'} compact onPress={() => setFilter(item.id)} />)}
      </ScrollView>
      {filter === 'food' ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 11 }}>
          {visible.map((food) => {
            const quantity = foodStock.find((entry) => entry.food_id === food.id)?.quantity || 0;
            return (
              <Card key={food.id} style={{ width: '48.5%', gap: 8 }} padding={10}>
                <View style={{ minHeight: 42, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Text style={{ fontSize: 30 }}>{food.icon}</Text>
                  <Text style={{ flex: 1, color: COLORS.ink, fontWeight: '900', fontSize: 12 }}>{food.name}</Text>
                </View>
                <Text style={{ color: COLORS.muted, fontSize: 10 }}>Сытость +{food.hunger}%</Text>
                <Pill label={`В запасе: ${quantity}`} color={COLORS.mintLight} textColor="#4D7557" />
                <GameButton title={`Купить · ${food.price}`} icon="◉" variant="gold" compact disabled={busy || (club?.coins || 0) < food.price} onPress={() => buyFood(food)} />
              </Card>
            );
          })}
        </View>
      ) : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 11 }}>
          {visible.map((item) => {
            const alreadyOwned = owned.has(item.id);
            const locked = level < item.required_level;
            return <View key={item.id} style={{ width: '48.5%' }}><ItemCard item={item} owned={alreadyOwned} locked={locked} onPress={() => buy(item)} /></View>;
          })}
        </View>
      )}
      {!visible.length ? <EmptyState emoji="🎁" title="В этой категории пока пусто" description="Попробуй выбрать другую категорию." /> : null}
      <Text style={{ color: COLORS.muted, fontSize: 10, lineHeight: 15, textAlign: 'center' }}>{filter === 'food' ? 'Еда хранится в запасе клуба. Покорми выбранную участницу из клубной комнаты.' : 'Декор и аксессуары покупаются один раз. Требования по уровню и цены заданы каталогом.'}</Text>
    </Screen>
  );
}
