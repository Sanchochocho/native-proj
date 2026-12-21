import React, { useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import Icon from '../components/Icon';
import ItemCard from '../components/ItemCard';
import { showDialog, showError } from '../components/GameDialog';
import { Chip, HeroPanel, LOOK, Meter, PageHeader, RowCard, Tag } from '../components/ClubUi';
import { Card, EmptyState, GameButton, Screen, SectionTitle, useUiSound } from '../components/ui';
import { CARE_FOODS, COLORS } from '../utils/constants';
import { getItemImage, getItemThumbnail } from '../utils/itemImages';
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

  const coins = club?.coins || 0;
  const buy = (item) => {
    const picture = item.category === 'backgrounds' ? { wideImage: getItemThumbnail(item.asset_key) } : { image: getItemImage(item.asset_key) };
    showDialog({
      ...picture, tone: 'question', title: 'Купить предмет?', message: item.name,
      rows: [{ label: 'Цена', value: item.price, icon: 'coin' }, { label: 'Останется монет', value: coins - item.price, icon: 'coin' }],
      buttons: [
        { text: 'Отмена', style: 'cancel' },
        { text: 'Купить', onPress: async () => {
          try {
            const result = await buyItem(item.id);
            playSound('coin');
            showDialog({ ...picture, tone: 'success', title: 'Покупка успешна!', message: `«${item.name}» уже в инвентаре.${result.newlyUnlocked?.length ? '\nОткрыто новое достижение!' : ''}`, buttons: [{ text: 'Отлично' }] });
          } catch (error) { showError('Не удалось купить', error); }
        } },
      ],
    });
  };

  const buyFood = (food) => {
    showDialog({
      icon: food.icon, tone: 'question', title: 'Пополнить запас еды?', message: food.name,
      rows: [{ label: 'Сытость', value: `+${food.hunger}` }, { label: 'Цена', value: food.price, icon: 'coin' }, { label: 'Останется монет', value: coins - food.price, icon: 'coin' }],
      buttons: [
        { text: 'Отмена', style: 'cancel' },
        { text: 'Купить 1 шт.', onPress: async () => {
          try {
            const result = await buyCareFood(food.id);
            playSound('coin');
            showDialog({ icon: food.icon, tone: 'success', title: 'Запас пополнен!', message: `${food.name}: теперь в клубе ${result.stock} шт.`, buttons: [{ text: 'Отлично' }] });
          } catch (error) { showError('Не удалось купить', error); }
        } },
      ],
    });
  };

  return (
    <Screen>
      <PageHeader eyebrow="LIGHT MUSIC CLUB / SHOP" title="Магазин клуба" subtitle="Украшай комнату и собирай образы." right={<Tag icon="coin" label={`${coins}`} />} />

      <HeroPanel style={{ gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ width: 52, height: 52, borderRadius: 15, borderWidth: 2, borderColor: LOOK.gold, backgroundColor: '#64496F', alignItems: 'center', justifyContent: 'center' }}><Icon name="bag" size={34} /></View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: LOOK.cream, fontSize: 16, lineHeight: 21, fontWeight: '900' }}>Маленькие вещи для большого уюта</Text>
            <Text style={{ color: LOOK.soft, fontSize: 12, marginTop: 2 }}>Новые товары открываются с уровнем.</Text>
          </View>
        </View>
        <View style={{ gap: 5 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={{ color: LOOK.cream, fontSize: 13, fontWeight: '900' }}>Уровень {level.level}</Text>
            <Text style={{ color: LOOK.soft, fontSize: 12 }}>{level.current}/{level.needed} XP</Text>
          </View>
          <Meter value={level.percentage} color={LOOK.gold} track={LOOK.darkDeep} border="#1E1626" />
        </View>
      </HeroPanel>

      <RowCard icon="backpack" color="#DDF0E1" title="Твоя коллекция" subtitle={`Предметов: ${inventory.length}`} right={<GameButton title="Открыть" variant="quiet" compact onPress={() => navigation.navigate('Inventory')} />} />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
        {FILTERS.map((entry) => <Chip key={entry.id} testID={`filter-${entry.id}`} label={entry.label} selected={filter === entry.id} onPress={() => setFilter(entry.id)} />)}
      </ScrollView>

      <SectionTitle title={categoryLabel} right={<Text style={{ color: COLORS.muted, fontSize: 13 }}>Товаров: {visible.length}</Text>} />

      {filter === 'food' ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 11 }}>
          {visible.map((food) => {
            const quantity = foodStock.find((entry) => entry.food_id === food.id)?.quantity || 0;
            return (
              <Card key={food.id} style={{ width: '48.3%', gap: 8 }} padding={10}>
                <View style={{ height: 92, alignItems: 'center', justifyContent: 'center', borderRadius: 11, backgroundColor: '#FBE9BF' }}>
                  <Icon name={food.icon} size={64} />
                </View>
                <Text numberOfLines={2} style={{ color: COLORS.ink, fontWeight: '900', fontSize: 14, lineHeight: 18 }}>{food.name}</Text>
                <Text style={{ color: COLORS.muted, fontSize: 12 }}>Сытость +{food.hunger}%</Text>
                <Tag label={`В запасе: ${quantity}`} color="#DDF0E1" textColor="#2F6340" />
                <GameButton title={coins < food.price ? 'Мало монет' : `Купить · ${food.price}`} variant={coins < food.price ? 'quiet' : 'gold'} compact disabled={busy || coins < food.price} onPress={() => buyFood(food)} />
              </Card>
            );
          })}
        </View>
      ) : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 11 }}>
          {visible.map((item) => {
            const alreadyOwned = owned.has(item.id);
            const locked = level.level < item.required_level;
            return <View key={item.id} style={{ width: '48.3%' }}><ItemCard item={item} owned={alreadyOwned} locked={locked} insufficientFunds={coins < item.price} busy={busy} onPress={() => buy(item)} /></View>;
          })}
        </View>
      )}

      {!visible.length ? <EmptyState icon="gift" title="В этой категории пока пусто" description="Попробуй выбрать другой раздел." /> : null}
      <Text style={{ color: COLORS.muted, fontSize: 12, lineHeight: 18, textAlign: 'center' }}>{filter === 'food' ? 'Еда хранится в запасе клуба. Покорми участницу в клубной комнате.' : filter === 'backgrounds' ? 'Купленный фон можно менять в клубной комнате или в инвентаре. Исходная комната всегда доступна бесплатно.' : 'Аксессуары надеваются на выбранную участницу, а декор размещается в клубной комнате.'}</Text>
    </Screen>
  );
}
