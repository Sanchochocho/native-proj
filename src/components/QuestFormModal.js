import React, { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import PixelCharacter from './PixelCharacter';
import { GameButton, Pill } from './ui';
import { COLORS, CATEGORIES, DIFFICULTIES, MEMBERS } from '../utils/constants';

export default function QuestFormModal({ visible, onClose, onSave, initialValue, defaultMemberId, availableMembers = [], busy = false }) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Study');
  const [difficulty, setDifficulty] = useState('Easy');
  const [focusMemberId, setFocusMemberId] = useState('yui');
  const [error, setError] = useState('');

  useEffect(() => {
    if (visible) {
      setTitle(initialValue?.title || '');
      setDescription(initialValue?.description || '');
      setCategory(initialValue?.category || 'Study');
      setDifficulty(initialValue?.difficulty || 'Easy');
      setFocusMemberId(initialValue?.focus_member_id || defaultMemberId || 'yui');
      setError('');
    }
  }, [visible, initialValue, defaultMemberId]);

  const save = async () => {
    if (!title.trim()) { setError('Укажи название задания.'); return; }
    if (title.trim().length > 60) { setError('Максимум 60 символов.'); return; }
    if (description.trim().length > 200) { setError('Описание должно быть не длиннее 200 символов.'); return; }
    try {
      await onSave({ title, description, category, difficulty, focusMemberId });
      onClose();
    } catch (e) { setError(e.message || 'Не удалось сохранить задание.'); }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(44,34,49,0.48)' }}>
        <View style={{ backgroundColor: COLORS.bg, borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: 18, maxHeight: '92%' }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <View>
              <Text style={{ color: COLORS.ink, fontSize: 19, fontWeight: '900' }}>{initialValue ? 'Изменить задание' : 'Новое задание'}</Text>
              <Text style={{ color: COLORS.muted, fontSize: 11, marginTop: 3 }}>Запланируй ещё один маленький шаг.</Text>
            </View>
            <Pressable onPress={onClose} style={{ width: 36, height: 36, backgroundColor: COLORS.paper, borderRadius: 12, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: COLORS.ink, fontSize: 20 }}>×</Text></Pressable>
          </View>
          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            <Text style={label}>Название · {title.length}/60</Text>
            <TextInput value={title} onChangeText={(v) => { setTitle(v); setError(''); }} maxLength={60} placeholder="Например, повторить тему по React" style={input} />
            <Text style={label}>Описание · {description.length}/200</Text>
            <TextInput value={description} onChangeText={setDescription} maxLength={200} multiline placeholder="Необязательно" style={[input, { minHeight: 64, textAlignVertical: 'top' }]} />

            <Text style={label}>Категория</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>
              {CATEGORIES.map((item) => <Pressable key={item.id} onPress={() => setCategory(item.id)} style={[chip, { backgroundColor: category === item.id ? COLORS.plum : COLORS.paper }]}><Text style={{ color: category === item.id ? '#FFF' : COLORS.ink, fontSize: 11, fontWeight: '800' }}>{item.label}</Text></Pressable>)}
            </View>

            <Text style={label}>Сложность и награда</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {Object.entries(DIFFICULTIES).map(([key, value]) => <Pressable key={key} onPress={() => setDifficulty(key)} style={{ flex: 1, backgroundColor: difficulty === key ? COLORS.goldLight : COLORS.paper, borderWidth: difficulty === key ? 1.5 : 1, borderColor: difficulty === key ? COLORS.gold : COLORS.line, borderRadius: 13, padding: 10 }}>
                <Text style={{ color: COLORS.ink, fontWeight: '900', fontSize: 11 }}>{value.label}</Text>
                <Text style={{ color: COLORS.muted, fontSize: 9, marginTop: 5 }}>{value.xp} XP</Text>
                <Text style={{ color: '#A57A3C', fontSize: 9, fontWeight: '900' }}>{value.coins} монет</Text>
              </Pressable>)}
            </View>

            <Text style={label}>Фокус-персонаж</Text>
            <View style={{ flexDirection: 'row', gap: 7 }}>
              {(availableMembers.length ? MEMBERS.filter((member) => availableMembers.some((row) => row.id === member.id && (row.is_unlocked === 1 || row.is_unlocked === true))) : MEMBERS.filter((member) => member.id === defaultMemberId)).map((member) => <Pressable key={member.id} onPress={() => setFocusMemberId(member.id)} style={{ flex: 1, alignItems: 'center', borderRadius: 13, borderWidth: focusMemberId === member.id ? 2 : 1, borderColor: focusMemberId === member.id ? COLORS.rose : COLORS.line, backgroundColor: focusMemberId === member.id ? COLORS.roseLight : COLORS.paper, paddingVertical: 6 }}>
                <PixelCharacter memberId={member.id} size={49} state={focusMemberId === member.id ? 'happy' : 'idle'} reduceMotion />
                <Text style={{ color: COLORS.ink, fontWeight: '900', fontSize: 9 }}>{member.shortName}</Text>
              </Pressable>)}
            </View>
            {error ? <Text style={{ color: COLORS.danger, fontSize: 11, marginTop: 12 }}>{error}</Text> : null}
            <View style={{ flexDirection: 'row', gap: 9, marginTop: 18, marginBottom: 22 }}>
              <GameButton title="Отмена" variant="ghost" onPress={onClose} style={{ flex: 1 }} />
              <GameButton title={initialValue ? 'Сохранить' : 'Добавить задание'} onPress={save} loading={busy} style={{ flex: 1.5 }} />
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const label = { color: COLORS.ink, fontSize: 11, fontWeight: '900', marginTop: 13, marginBottom: 7 };
const input = { backgroundColor: COLORS.paper, borderWidth: 1, borderColor: COLORS.line, borderRadius: 13, paddingHorizontal: 12, paddingVertical: 11, color: COLORS.ink, fontSize: 13 };
const chip = { borderRadius: 12, paddingHorizontal: 11, paddingVertical: 9, borderWidth: 1, borderColor: COLORS.line };
