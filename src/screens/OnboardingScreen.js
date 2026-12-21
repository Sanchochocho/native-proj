import React, { useState } from 'react';
import { Image, ScrollView, Text, TextInput, View, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { IconText } from '../components/Icon';
import PixelCharacter from '../components/PixelCharacter';
import { showError } from '../components/GameDialog';
import { Card, GameButton, Pill } from '../components/ui';
import { COLORS, LOOK, MEMBERS } from '../utils/constants';
import { useGameStore } from '../store/gameStore';

export default function OnboardingScreen() {
  const [nickname, setNickname] = useState('');
  const [memberId, setMemberId] = useState('yui');
  const finish = useGameStore((s) => s.finishOnboarding);
  const busy = useGameStore((s) => s.busy);
  const [error, setError] = useState('');

  const start = async () => {
    const name = nickname.trim() || 'Player';
    if (name.length > 20) { setError('Имя должно содержать не более 20 символов.'); return; }
    try { await finish(name, memberId); }
    catch (e) { showError('Не удалось создать профиль', e); }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.bg }} edges={['top']}>
    <ScrollView style={{ flex: 1, backgroundColor: COLORS.bg }} contentContainerStyle={{ padding: 18, paddingBottom: 36 }} showsVerticalScrollIndicator={false}>
      <View style={{ alignItems: 'center', marginTop: 18, marginBottom: 18 }}>
        <View style={{ backgroundColor: LOOK.dark, borderWidth: 2, borderBottomWidth: 5, borderColor: LOOK.darkDeep, paddingHorizontal: 18, paddingVertical: 7, borderRadius: 13, transform: [{ rotate: '-2deg' }] }}>
          <Text style={{ color: LOOK.gold, fontSize: 12, fontWeight: '900', letterSpacing: 2 }}>LIGHT MUSIC CLUB</Text>
        </View>
        <Text style={{ color: COLORS.plumDark, fontSize: 31, fontWeight: '900', letterSpacing: -1, marginTop: 12 }}>After School</Text>
        <IconText icon="fx_notes" after tint={COLORS.rose} size={32} gap={9} containerStyle={{ marginTop: -8 }} style={{ color: COLORS.rose, fontSize: 35, fontWeight: '900', letterSpacing: -1 }}>Quest</IconText>
        <Text style={{ color: COLORS.muted, fontSize: 14, textAlign: 'center', marginTop: 3 }}>Маленькие дела — большие клубные победы</Text>
      </View>

      <View style={{ height: 178, borderRadius: 20, borderWidth: 3, borderBottomWidth: 8, borderColor: LOOK.darkDeep, overflow: 'hidden', justifyContent: 'flex-end', padding: 8, marginBottom: 18 }}>
        <Image source={require('../../assets/room/clubroom_bg.png')} resizeMode="cover" style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, width: '100%', height: '100%' }} fadeDuration={0} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-around', alignItems: 'flex-end' }}>
          {MEMBERS.map((m) => <PixelCharacter key={m.id} memberId={m.id} state="happy" size={52} />)}
        </View>
      </View>

      <Card padding={18}>
        <View style={{ alignItems: 'center', marginBottom: 17 }}>
          <Pill label="Новая игра" color="#FBE0E6" textColor="#93375A" style={{ alignSelf: 'center' }} />
          <Text style={{ fontSize: 21, color: COLORS.ink, fontWeight: '900', textAlign: 'center', marginTop: 9 }}>Добро пожаловать в клуб!</Text>
          <Text style={{ color: COLORS.muted, fontSize: 13, lineHeight: 19, textAlign: 'center', marginTop: 4 }}>Создай клуб, выбери первую участницу и собирай остальных в Радио клуба.</Text>
        </View>
        <Text style={{ color: COLORS.ink, fontSize: 14, fontWeight: '900', marginBottom: 7 }}>Как тебя зовут?</Text>
        <TextInput value={nickname} onChangeText={(v) => { setNickname(v); setError(''); }} placeholder="Player" maxLength={20} style={{ backgroundColor: '#FFFFFF', borderWidth: 2, borderColor: '#8E7A90', borderRadius: 13, paddingHorizontal: 14, paddingVertical: 12, color: COLORS.ink, fontSize: 16 }} />
        {error ? <Text style={{ color: '#A33F50', fontSize: 13, marginTop: 5 }}>{error}</Text> : null}
        <View style={{ marginTop: 17 }}>
          <Text style={{ color: COLORS.ink, fontSize: 14, fontWeight: '900', marginBottom: 4 }}>Выбери первую участницу</Text>
          <Text style={{ color: COLORS.muted, fontSize: 12, lineHeight: 17, marginBottom: 9 }}>Это будет твоя стартовая героиня. Остальных можно получить из круток.</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 }}>
            {MEMBERS.map((member) => {
              const selected = memberId === member.id;
              return (
                <View key={member.id} style={{ width: '30.5%' }}>
                  <Pressable onPress={() => setMemberId(member.id)} style={{ borderRadius: 13, borderWidth: 2, borderBottomWidth: 4, borderColor: selected ? COLORS.plumDark : '#CDB9C6', backgroundColor: selected ? '#FFF1CC' : '#FFFDF8', paddingVertical: 7, alignItems: 'center' }}>
                    <PixelCharacter memberId={member.id} state={selected ? 'happy' : 'idle'} size={74} reduceMotion />
                    <Text style={{ color: COLORS.ink, fontSize: 13, fontWeight: '900' }}>{member.shortName}</Text>
                    <Text style={{ color: COLORS.muted, fontSize: 11, marginTop: 1 }}>{member.instrument}</Text>
                    {selected ? <Ionicons name="checkmark-circle" size={19} color="#5E9A6F" style={{ position: 'absolute', right: 5, top: 5 }} /> : null}
                  </Pressable>
                </View>
              );
            })}
          </View>
        </View>
        <View style={{ marginTop: 19 }}>
          <GameButton large title="Начать приключение" icon="notes" onPress={start} loading={busy} />
        </View>
        <Text style={{ color: COLORS.muted, fontSize: 12, lineHeight: 17, textAlign: 'center', marginTop: 10 }}>Прогресс хранится только на этом устройстве. Интернет не требуется.</Text>
      </Card>
    </ScrollView>
    </SafeAreaView>
  );
}
