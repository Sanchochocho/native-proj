import React, { useMemo, useState } from 'react';
import { Alert, ScrollView, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import ItemCard from '../components/ItemCard';
import { Card, EmptyState, GameButton, Pill, PixelPanel, ProgressBar, Screen, useUiSound } from '../components/ui';
import { CARE_FOODS, COLORS } from '../utils/constants';
import { useGameStore } from '../store/gameStore';
import { getLevelProgress } from '../services/ProgressService';

const FILTERS = [
  { id: 'all', label: 'Всё' },
  { id: 'accessories', label: 'Аксессуары' },
  { id: 'room', label: 'Комната' },
  { id: 'backgrounds', label: 'Фоны' },
  { id: 'music', label: 'Музыка' },
  { id: 'food', label: 'Угощения' },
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
  const level = getLevelProgress(club?.total_xp || 0);
  const owned = new Set(inventory.map((entry) => entry.item_id));
  const visible = useMemo(() => filter === 'food' ? CARE_FOODS : filter === 'all' ? items : items.filter((entry) => entry.category === filter), [items, filter]);
  const categoryLabel = FILTERS.find((entry) => entry.id === filter)?.label || 'Всё';

  const buy = (item) => {
    Alert.alert('Купить предмет?', `${item.name}\nЦена: ${item.price} монет`, [
      { text: 'Отмена', style: 'cancel' },
      { text: 'Купить', onPress: async () => {
        try {
          const result = await buyItem(item.id);
          playSound('coin');
          Alert.alert('Покупка успешна!', `${item.name} добавлен в инвентарь.${result.newlyUnlocked?.length ? '\nОткрыто новое достижение!' : ''}`, [{ text: 'Отлично' }]);
        } catch (error) { Alert.alert('Не удалось купить', error.message || 'Попробуй позже.'); }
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
        } catch (error) { Alert.alert('Не удалось купить', error.message || 'Попробуй позже.'); }
      } },
    ]);
  };

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 10 }}>
        <View>
          <Text style={{ color: COLORS.plum, fontSize: 9, fontWeight: '900', letterSpacing: 1.5 }}>LIGHT MUSIC CLUB / SHOP</Text>
          <Text style={{ color: COLORS.ink, fontSize: 27, fontWeight: '900', marginTop: 2 }}>Магазин клуба</Text>
        </View>
        <Pill label={`◉ ${club?.coins || 0} монет`} color={COLORS.goldLight} textColor="#8D672E" />
      </View>

      <PixelPanel dark padding={14} style={{ gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}>
          <View style={{ width: 47, height: 47, alignItems: 'center', justifyContent: 'center', backgroundColor: '#76617D', borderWidth: 2, borderColor: '#C5AEC6' }}>
            <Text style={{ fontSize: 28 }}>🛍️</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: '#FFF8EF', fontSize: 14, fontWeight: '900' }}>Маленькие вещи для большого уюта</Text>
            <Text style={{ color: '#E0D4E4', fontSize: 10, lineHeight: 15, marginTop: 3 }}>Украшай комнату и собирай образы для участниц.</Text>
          </View>
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ color: '#FFF8EF', fontSize: 10, fontWeight: '800' }}>Уровень клуба · {level.level}</Text>
          <Text style={{ color: '#E0D4E4', fontSize: 9 }}>{level.current}/{level.needed} XP</Text>
        </View>
        <ProgressBar value={level.percentage} color={COLORS.gold} track="#6E5C70" height={8} />
      </PixelPanel>

      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }} padding={11}>
        <View style={{ flex: 1 }}>
          <Text style={{ color: COLORS.ink, fontSize: 12, fontWeight: '900' }}>Твоя коллекция</Text>
          <Text style={{ color: COLORS.muted, fontSize: 10, marginTop: 3 }}>Предметов: {inventory.length} · надетые вещи видны в клубной комнате</Text>
        </View>
        <GameButton title="Открыть" variant="soft" compact onPress={() => navigation.navigate('Inventory')} />
      </Card>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 7, paddingRight: 8 }}>
        {FILTERS.map((entry) => {
          const count = entry.id === 'food' ? CARE_FOODS.length : entry.id === 'all' ? items.length : items.filter((item) => item.category === entry.id).length;
          return <GameButton key={entry.id} title={`${entry.label} · ${count}`} variant={filter === entry.id ? 'primary' : 'ghost'} compact onPress={() => setFilter(entry.id)} />;
        })}
      </ScrollView>

      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: -5 }}>
        <Text style={{ color: COLORS.ink, fontSize: 16, fontWeight: '900' }}>{categoryLabel}</Text>
        <Text style={{ color: COLORS.muted, fontSize: 10 }}>{visible.length} поз.</Text>
      </View>

      {filter === 'food' ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 11 }}>
          {visible.map((food) => {
            const quantity = foodStock.find((entry) => entry.food_id === food.id)?.quantity || 0;
            return (
              <Card key={food.id} style={{ width: '48.5%', gap: 8 }} padding={10}>
                <View style={{ height: 88, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F8EED7', borderWidth: 1, borderColor: '#E4D3B1' }}>
                  <Text style={{ fontSize: 42 }}>{food.icon}</Text>
                </View>
                <Text numberOfLines={2} style={{ minHeight: 32, color: COLORS.ink, fontWeight: '900', fontSize: 12, lineHeight: 16 }}>{food.name}</Text>
                <Text style={{ color: COLORS.muted, fontSize: 10 }}>Сытость +{food.hunger}%</Text>
                <Pill label={`В запасе · ${quantity}`} color={COLORS.mintLight} textColor="#4D7557" />
                <GameButton title={(club?.coins || 0) < food.price ? 'Не хватает монет' : `Купить · ${food.price}`} icon={(club?.coins || 0) >= food.price ? '◉' : undefined} variant={(club?.coins || 0) < food.price ? 'soft' : 'gold'} compact disabled={busy || (club?.coins || 0) < food.price} onPress={() => buyFood(food)} />
              </Card>
            );
          })}
        </View>
      ) : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 11 }}>
          {visible.map((item) => {
            const alreadyOwned = owned.has(item.id);
            const locked = level.level < item.required_level;
            return <View key={item.id} style={{ width: '48.5%' }}><ItemCard item={item} owned={alreadyOwned} locked={locked} insufficientFunds={(club?.coins || 0) < item.price} busy={busy} onPress={() => buy(item)} /></View>;
          })}
        </View>
      )}

      {!visible.length ? <EmptyState emoji="🎁" title="В этой категории пока пусто" description="Попробуй выбрать другой раздел." /> : null}
      <Text style={{ color: COLORS.muted, fontSize: 10, lineHeight: 15, textAlign: 'center' }}>{filter === 'food' ? 'Еда хранится в запасе клуба. Покорми участницу в клубной комнате.' : filter === 'backgrounds' ? 'Купленный фон можно менять в клубной комнате или в инвентаре. Исходная комната всегда доступна бесплатно.' : 'Аксессуары надеваются на выбранную участницу, а декор размещается в клубной комнате.'}</Text>
    </Screen>
  );
}
