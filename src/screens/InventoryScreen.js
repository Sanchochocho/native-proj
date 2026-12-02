import React, { useState } from 'react';
import { Alert, Image, Modal, Pressable, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import PixelCharacter from '../components/PixelCharacter';
import ItemCard from '../components/ItemCard';
import { Card, GameButton, Pill, Screen } from '../components/ui';
import { COLORS, MEMBERS } from '../utils/constants';
import { useGameStore } from '../store/gameStore';

export default function InventoryScreen() {
  const navigation = useNavigation();
  const inventory = useGameStore((s) => s.inventory);
  const members = useGameStore((s) => s.members);
  const unlockedMembers = MEMBERS.filter((member) => members.some((row) => row.id === member.id && (row.is_unlocked === 1 || row.is_unlocked === true)));
  const equip = useGameStore((s) => s.equipItem);
  const unequip = useGameStore((s) => s.unequipItem);
  const [targetItem, setTargetItem] = useState(null);

  const handleEquip = async (item) => {
    try {
      if (item.target_type === 'room') {
        await equip(item.item_id, null);
        Alert.alert('Готово!', `${item.name} теперь украшает клубную комнату.`);
      } else {
        setTargetItem(item);
      }
    } catch (e) { Alert.alert('Не удалось экипировать', e.message); }
  };

  const chooseMember = async (memberId) => {
    try {
      await equip(targetItem.item_id, memberId);
      setTargetItem(null);
      Alert.alert('Готово!', `${targetItem.name} надет(а) на ${MEMBERS.find((m) => m.id === memberId)?.shortName}.`);
    } catch (e) { Alert.alert('Ошибка', e.message); }
  };

  const removeItem = async (item) => {
    try { await unequip(item.item_id); } catch (e) { Alert.alert('Ошибка', e.message); }
  };

  return (
    <Screen>
      <Pressable onPress={() => navigation.goBack()} style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}><Text style={{ color: COLORS.ink, fontWeight: '800' }}>‹ Назад</Text></Pressable>
      <View><Text style={{ color: COLORS.muted, fontSize: 11 }}>MY COLLECTION</Text><Text style={{ color: COLORS.ink, fontSize: 25, fontWeight: '900', marginTop: 2 }}>Инвентарь</Text><Text style={{ color: COLORS.muted, fontSize: 11, marginTop: 3 }}>Купленные предметы и активная экипировка.</Text></View>
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Text style={{ fontSize: 25 }}>🎒</Text><View style={{ flex: 1 }}><Text style={{ color: COLORS.ink, fontWeight: '900', fontSize: 12 }}>Предметов: {inventory.length}</Text><Text style={{ color: COLORS.muted, fontSize: 10, marginTop: 2 }}>Экипировка не расходует монеты.</Text></View></Card>
      {inventory.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 }}>
        {inventory.map((item) => <View key={item.item_id} style={{ width: '48.5%' }}><ItemCard item={item} mode="inventory" equipped={Boolean(item.is_equipped)} onEquip={() => item.is_equipped ? removeItem(item) : handleEquip(item)} /></View>)}
      </View> : <Card style={{ alignItems: 'center', paddingVertical: 28 }}><Text style={{ fontSize: 34 }}>🎁</Text><Text style={{ color: COLORS.ink, fontWeight: '900', marginTop: 8 }}>Инвентарь пока пуст</Text><Text style={{ color: COLORS.muted, fontSize: 11, marginTop: 4 }}>Загляни в магазин и выбери первый аксессуар.</Text><GameButton title="Открыть магазин" onPress={() => navigation.navigate('MainTabs', { screen: 'Shop' })} style={{ marginTop: 12 }} /></Card>}

      <Modal visible={Boolean(targetItem)} transparent animationType="fade" onRequestClose={() => setTargetItem(null)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(44,34,49,0.5)', justifyContent: 'center', padding: 20 }}>
          <Card padding={17}>
            <Text style={{ color: COLORS.ink, fontSize: 17, fontWeight: '900' }}>Кому надеть предмет?</Text>
            <Text style={{ color: COLORS.muted, fontSize: 11, marginTop: 4 }}>{targetItem?.name}</Text>
            <View style={{ gap: 6, marginTop: 14 }}>
              {unlockedMembers.map((member) => <Pressable key={member.id} onPress={() => chooseMember(member.id)} style={{ flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: COLORS.line, borderRadius: 13, padding: 7, gap: 10, backgroundColor: '#FBF7F1' }}>
                <PixelCharacter memberId={member.id} size={50} reduceMotion />
                <View style={{ flex: 1 }}><Text style={{ color: COLORS.ink, fontWeight: '900', fontSize: 12 }}>{member.name}</Text><Text style={{ color: COLORS.muted, fontSize: 10 }}>{member.instrument}</Text></View>
                <Text style={{ color: COLORS.rose, fontWeight: '900' }}>Выбрать ›</Text>
              </Pressable>)}
            </View>
            <GameButton title="Отмена" variant="ghost" onPress={() => setTargetItem(null)} style={{ marginTop: 12 }} />
          </Card>
        </View>
      </Modal>
    </Screen>
  );
}
