import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import PixelCharacter from '../components/PixelCharacter';
import ItemCard from '../components/ItemCard';
import { showDialog, showError } from '../components/GameDialog';
import { PopupButton, PopupModal } from '../components/Popup';
import { PageHeader, RowCard, Tag } from '../components/ClubUi';
import { EmptyState, GameButton, Screen } from '../components/ui';
import { COLORS, MEMBERS } from '../utils/constants';
import { getItemCompatibilityLabel, isEquipmentSelectionDisabled, isMemberCompatibleWithItem } from '../utils/equipment';
import { getItemImage, getItemThumbnail } from '../utils/itemImages';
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
        showDialog(item.slot === 'background'
          ? { tone: 'success', wideImage: getItemThumbnail(item.asset_key), title: 'Фон изменён', message: `Теперь в клубе «${item.name}».` }
          : { tone: 'success', image: getItemImage(item.asset_key), title: 'Готово!', message: `«${item.name}» теперь украшает клубную комнату.` });
      } else {
        setTargetItem(item);
      }
    } catch (e) { showError('Не удалось экипировать', e); }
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
      showDialog({ tone: 'success', memberId, title: 'Образ обновлён', message: detail });
    } catch (e) {
      setTargetItem(null); // the message is shown under an open window otherwise
      showError('Не удалось надеть', e);
    }
  };

  const removeItem = async (item) => {
    try { await unequip(item.item_id); } catch (e) { showError('Не удалось снять', e); }
  };

  const previewItemsFor = (memberId) => {
    if (!targetItem) return [];
    const worn = inventory.filter((item) => item.is_equipped && item.equipped_member_id === memberId && item.slot !== targetItem.slot && item.item_id !== targetItem.item_id);
    return [...worn, targetItem];
  };

  return (
    <Screen>
      <PageHeader eyebrow="LIGHT MUSIC CLUB / COLLECTION" title="Инвентарь" subtitle="Вещи для героинь и клубной комнаты." onBack={() => navigation.goBack()} />
      <RowCard icon="backpack" color="#DDF0E1" title={`Предметов: ${inventory.length}`} subtitle="Примерять и снимать можно сколько угодно." right={<Tag label={`Надето: ${inventory.filter((item) => item.is_equipped).length}`} color="#EBDDF3" textColor="#6A4A86" />} />
      {inventory.length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 }}>
          {inventory.map((item) => <View key={item.item_id} style={{ width: '48.3%' }}><ItemCard item={item} mode="inventory" equipped={Boolean(item.is_equipped)} busy={busy} onEquip={() => handleEquip(item)} onUnequip={() => removeItem(item)} /></View>)}
        </View>
      ) : <EmptyState icon="gift" title="Инвентарь пока пуст" description="Загляни в магазин и выбери первую вещь." action={<GameButton title="Открыть магазин" onPress={() => navigation.navigate('MainTabs', { screen: 'Shop' })} />} />}

      <PopupModal
        visible={Boolean(targetItem)}
        onClose={() => !busy && setTargetItem(null)}
        scroll
        tone="question"
        image={getItemImage(targetItem?.asset_key)}
        title="Кому примерить?"
        subtitle={targetItem ? `«${targetItem.name}». ${getItemCompatibilityLabel(targetItem) ? `${getItemCompatibilityLabel(targetItem)} ` : ''}Прежняя вещь останется в коллекции.` : ''}
        footer={<PopupButton title="Отмена" variant="quiet" disabled={busy} onPress={() => setTargetItem(null)} />}
      >
        {unlockedMembers.map((member) => {
          const previous = inventory.find((item) => item.is_equipped && item.equipped_member_id === member.id && item.slot === targetItem?.slot && item.item_id !== targetItem?.item_id);
          const alreadyWearing = Boolean(targetItem?.is_equipped && targetItem.equipped_member_id === member.id);
          const compatible = isMemberCompatibleWithItem(targetItem, member.id);
          return (
            <Pressable key={member.id} disabled={isEquipmentSelectionDisabled(busy, targetItem, member.id) || !compatible} onPress={() => chooseMember(member.id)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', minHeight: 88, borderRadius: 13, borderWidth: 2, borderColor: !compatible ? '#DED4D7' : previous ? '#D6A3B0' : alreadyWearing ? '#8FB596' : '#D9C8CF', paddingHorizontal: 8, paddingVertical: 6, gap: 8, backgroundColor: pressed ? '#F8E6EA' : '#FFFDF8', opacity: !compatible ? 0.48 : busy ? 0.62 : 1 })}>
              <PixelCharacter memberId={member.id} size={72} reduceMotion accessories={previewItemsFor(member.id)} />
              <View style={{ flex: 1 }}>
                <Text style={{ color: COLORS.ink, fontWeight: '900', fontSize: 14 }}>{member.name}</Text>
                <Text style={{ color: COLORS.muted, fontSize: 12, marginTop: 2 }}>{member.instrument}</Text>
                <Text style={{ color: !compatible ? COLORS.muted : alreadyWearing ? '#68826B' : previous ? '#A35F73' : '#68826B', fontSize: 12, fontWeight: '800', marginTop: 3 }} numberOfLines={1}>{!compatible ? 'Не подходит для инструмента' : alreadyWearing ? 'Уже носит эту вещь' : previous ? `Заменит: ${previous.name}` : 'Свободный слот'}</Text>
              </View>
              <Text style={{ color: !compatible ? COLORS.muted : alreadyWearing ? '#68826B' : '#B05672', fontWeight: '900', fontSize: 12 }}>{!compatible ? 'Не подходит' : alreadyWearing ? 'Готово' : previous ? 'Заменить' : 'Надеть'}{compatible && !alreadyWearing ? ' ›' : ''}</Text>
            </Pressable>
          );
        })}
        {!unlockedMembers.length ? <Text style={{ color: COLORS.muted, fontSize: 13, textAlign: 'center', paddingVertical: 20 }}>Сначала открой участницу клуба.</Text> : null}
      </PopupModal>
    </Screen>
  );
}
