import React, { useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import PixelCharacter from '../components/PixelCharacter';
import ItemCard from '../components/ItemCard';
import { Card, GameButton, Pill, Screen } from '../components/ui';
import { COLORS, MEMBERS } from '../utils/constants';
import { isEquipmentSelectionDisabled } from '../utils/equipment';
import { useGameStore } from '../store/gameStore';

export default function InventoryScreen() {
  const navigation = useNavigation();
  const inventory = useGameStore((s) => s.inventory);
  const members = useGameStore((s) => s.members);
  const unlockedMembers = MEMBERS.filter((member) => members.some((row) => row.id === member.id && (row.is_unlocked === 1 || row.is_unlocked === true)));
  const equip = useGameStore((s) => s.equipItem);
  const unequip = useGameStore((s) => s.unequipItem);
  const busy = useGameStore((s) => s.busy);
  const [targetItem, setTargetItem] = useState(null);

  const handleEquip = async (item) => {
    try {
      if (item.target_type === 'room') {
        await equip(item.item_id, null);
        Alert.alert(item.slot === 'background' ? 'Фон изменён' : 'Готово!', item.slot === 'background' ? `Теперь используется фон «${item.name}».` : `${item.name} теперь украшает клубную комнату.`);
      } else {
        setTargetItem(item);
      }
    } catch (e) { Alert.alert('Не удалось экипировать', e.message); }
  };

  const chooseMember = async (memberId) => {
    try {
      const previous = inventory.find((item) => item.is_equipped && item.equipped_member_id === memberId && item.slot === targetItem?.slot && item.item_id !== targetItem?.item_id);
      const previousOwner = targetItem?.is_equipped && targetItem.equipped_member_id !== memberId
        ? MEMBERS.find((member) => member.id === targetItem.equipped_member_id)?.shortName
        : null;
      await equip(targetItem.item_id, memberId);
      setTargetItem(null);
      const memberName = MEMBERS.find((member) => member.id === memberId)?.shortName;
      const detail = previous
        ? `У ${memberName} теперь «${targetItem.name}». «${previous.name}» осталось в инвентаре.`
        : `«${targetItem.name}» теперь у ${memberName}.${previousOwner ? ` Раньше предмет был у ${previousOwner}.` : ''}`;
      Alert.alert('Образ обновлён', detail);
    } catch (e) { Alert.alert('Ошибка', e.message); }
  };

  const removeItem = async (item) => {
    try { await unequip(item.item_id); } catch (e) { Alert.alert('Ошибка', e.message); }
  };

  const previewItemsFor = (memberId) => {
    if (!targetItem) return [];
    const worn = inventory.filter((item) => item.is_equipped && item.equipped_member_id === memberId && item.slot !== targetItem.slot && item.item_id !== targetItem.item_id);
    return [...worn, targetItem];
  };

  return (
    <Screen>
      <Pressable onPress={() => navigation.goBack()} style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}><Text style={{ color: COLORS.ink, fontWeight: '800' }}>‹ Назад</Text></Pressable>
      <View><Text style={{ color: COLORS.plum, fontSize: 9, fontWeight: '900', letterSpacing: 1.5 }}>MY COLLECTION</Text><Text style={{ color: COLORS.ink, fontSize: 25, fontWeight: '900', marginTop: 2 }}>Инвентарь</Text><Text style={{ color: COLORS.muted, fontSize: 11, marginTop: 3 }}>Купленные предметы и активная экипировка.</Text></View>
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Text style={{ fontSize: 25 }}>🎒</Text><View style={{ flex: 1 }}><Text style={{ color: COLORS.ink, fontWeight: '900', fontSize: 12 }}>Предметов: {inventory.length}</Text><Text style={{ color: COLORS.muted, fontSize: 10, marginTop: 2 }}>Надето: {inventory.filter((item) => item.is_equipped).length} · экипировка бесплатная</Text></View></Card>
      {inventory.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 }}>
        {inventory.map((item) => <View key={item.item_id} style={{ width: '48.5%' }}><ItemCard item={item} mode="inventory" equipped={Boolean(item.is_equipped)} busy={busy} onEquip={() => handleEquip(item)} onUnequip={() => removeItem(item)} /></View>)}
      </View> : <Card style={{ alignItems: 'center', paddingVertical: 28 }}><Text style={{ fontSize: 34 }}>🎁</Text><Text style={{ color: COLORS.ink, fontWeight: '900', marginTop: 8 }}>Инвентарь пока пуст</Text><Text style={{ color: COLORS.muted, fontSize: 11, marginTop: 4 }}>Загляни в магазин и выбери первый аксессуар.</Text><GameButton title="Открыть магазин" onPress={() => navigation.navigate('MainTabs', { screen: 'Shop' })} style={{ marginTop: 12 }} /></Card>}

      <Modal visible={Boolean(targetItem)} transparent animationType="slide" onRequestClose={() => !busy && setTargetItem(null)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(44,34,49,0.62)', justifyContent: 'center', padding: 18 }}>
          <Card padding={15} style={{ maxHeight: '82%' }}>
            <Text style={{ color: COLORS.ink, fontSize: 17, fontWeight: '900' }}>Примерить на участницу</Text>
            <Text style={{ color: COLORS.muted, fontSize: 11, lineHeight: 16, marginTop: 4 }}>{targetItem?.name} · выбери, кому подобрать вещь</Text>
            <ScrollView style={{ marginTop: 12 }} contentContainerStyle={{ gap: 7 }} showsVerticalScrollIndicator={false}>
              {unlockedMembers.map((member) => {
                const previous = inventory.find((item) => item.is_equipped && item.equipped_member_id === member.id && item.slot === targetItem?.slot && item.item_id !== targetItem?.item_id);
                const alreadyWearing = Boolean(targetItem?.is_equipped && targetItem.equipped_member_id === member.id);
                return (
                  <Pressable key={member.id} disabled={isEquipmentSelectionDisabled(busy, targetItem, member.id)} onPress={() => chooseMember(member.id)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', minHeight: 76, borderWidth: 1, borderColor: previous ? '#D6B4BB' : alreadyWearing ? '#AFC4B1' : COLORS.line, paddingHorizontal: 8, paddingVertical: 6, gap: 8, backgroundColor: pressed ? '#F4E8E9' : '#FBF7F1', opacity: busy ? 0.62 : 1 })}>
                    <PixelCharacter memberId={member.id} size={62} reduceMotion accessories={previewItemsFor(member.id)} />
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: COLORS.ink, fontWeight: '900', fontSize: 12 }}>{member.name}</Text>
                      <Text style={{ color: COLORS.muted, fontSize: 10, marginTop: 2 }}>{member.instrument}</Text>
                      <Text style={{ color: alreadyWearing ? '#68826B' : previous ? '#A35F73' : '#68826B', fontSize: 9, fontWeight: '800', marginTop: 3 }} numberOfLines={1}>{alreadyWearing ? 'Уже носит эту вещь' : previous ? `Заменит: ${previous.name}` : 'Свободный слот'}</Text>
                    </View>
                    <Text style={{ color: alreadyWearing ? '#68826B' : COLORS.rose, fontWeight: '900', fontSize: 10 }}>{alreadyWearing ? 'Готово' : previous ? 'Заменить' : 'Надеть'}{alreadyWearing ? '' : ' ›'}</Text>
                  </Pressable>
                );
              })}
              {!unlockedMembers.length ? <Text style={{ color: COLORS.muted, fontSize: 11, textAlign: 'center', paddingVertical: 20 }}>Сначала открой участницу клуба.</Text> : null}
            </ScrollView>
            <Text style={{ color: COLORS.muted, fontSize: 9, lineHeight: 13, marginTop: 8 }}>При замене прежняя вещь останется в коллекции. Можно носить один предмет каждого слота.</Text>
            <GameButton title="Отмена" variant="ghost" disabled={busy} onPress={() => setTargetItem(null)} style={{ marginTop: 10 }} />
          </Card>
        </View>
      </Modal>
    </Screen>
  );
}
