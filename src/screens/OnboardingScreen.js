import React, { useState } from 'react';
import { ImageBackground, ScrollView, Text, TextInput, View, Alert, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import PixelCharacter from '../components/PixelCharacter';
import { Card, GameButton, Pill } from '../components/ui';
import { COLORS, MEMBERS } from '../utils/constants';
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
    catch (e) { Alert.alert('Не удалось создать профиль', e.message || 'Попробуйте ещё раз.'); }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.bg }} edges={['top']}>
    <ScrollView style={{ flex: 1, backgroundColor: COLORS.bg }} contentContainerStyle={{ padding: 18, paddingBottom: 36 }} showsVerticalScrollIndicator={false}>
      <View style={{ alignItems: 'center', marginTop: 18, marginBottom: 18 }}>
        <View style={{ backgroundColor: COLORS.plum, paddingHorizontal: 18, paddingVertical: 8, borderRadius: 12, transform: [{ rotate: '-2deg' }] }}>
          <Text style={{ color: '#FFF8EE', fontSize: 11, fontWeight: '900', letterSpacing: 2 }}>LIGHT MUSIC CLUB</Text>
        </View>
        <Text style={{ color: COLORS.plumDark, fontSize: 31, fontWeight: '900', letterSpacing: -1, marginTop: 12 }}>After School</Text>
        <Text style={{ color: COLORS.rose, fontSize: 35, fontWeight: '900', letterSpacing: -1, marginTop: -8 }}>Quest ♫</Text>
        <Text style={{ color: COLORS.muted, fontSize: 12, marginTop: 3 }}>Маленькие дела — большие клубные победы</Text>
      </View>

      <ImageBackground source={require('../../assets/room/clubroom_bg.png')} imageStyle={{ borderRadius: 22 }} style={{ height: 178, borderRadius: 22, overflow: 'hidden', justifyContent: 'flex-end', padding: 8, marginBottom: 18 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-around', alignItems: 'flex-end' }}>
          {MEMBERS.map((m) => <PixelCharacter key={m.id} memberId={m.id} state="happy" size={58} />)}
        </View>
      </ImageBackground>

      <Card padding={18}>
        <View style={{ alignItems: 'center', marginBottom: 17 }}>
          <Pill label="НОВАЯ ИГРА" color={COLORS.roseLight} textColor={COLORS.plum} />
          <Text style={{ fontSize: 21, color: COLORS.ink, fontWeight: '900', marginTop: 9 }}>Добро пожаловать в клуб!</Text>
          <Text style={{ color: COLORS.muted, fontSize: 12, textAlign: 'center', marginTop: 4 }}>Создай свой клуб, выбери первую участницу и открывай остальных по мере развития музыкальной группы.</Text>
        </View>
        <Text style={{ color: COLORS.ink, fontSize: 12, fontWeight: '900', marginBottom: 7 }}>Как тебя зовут?</Text>
        <TextInput value={nickname} onChangeText={(v) => { setNickname(v); setError(''); }} placeholder="Player" maxLength={20} style={{ backgroundColor: '#F8F2EC', borderWidth: 1, borderColor: COLORS.line, borderRadius: 13, paddingHorizontal: 14, paddingVertical: 12, color: COLORS.ink, fontSize: 14 }} />
        {error ? <Text style={{ color: COLORS.danger, fontSize: 11, marginTop: 5 }}>{error}</Text> : null}
        <View style={{ marginTop: 17 }}>
          <Text style={{ color: COLORS.ink, fontSize: 12, fontWeight: '900', marginBottom: 4 }}>Выбери первую участницу</Text>
          <Text style={{ color: COLORS.muted, fontSize: 10, marginBottom: 9 }}>Остальные героини будут открываться с новыми уровнями клуба.</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {MEMBERS.map((member) => {
              const selected = memberId === member.id;
              return (
                <View key={member.id} style={{ width: '31.8%' }}>
                  <Pressable onPress={() => setMemberId(member.id)} style={{ borderRadius: 15, borderWidth: selected ? 2 : 1, borderColor: selected ? COLORS.rose : COLORS.line, backgroundColor: selected ? COLORS.roseLight : '#FBF7F1', paddingVertical: 7, alignItems: 'center' }}>
                    <PixelCharacter memberId={member.id} state={selected ? 'happy' : 'idle'} size={74} reduceMotion />
                    <Text style={{ color: COLORS.ink, fontSize: 11, fontWeight: '900' }}>{member.shortName}</Text>
                    <Text style={{ color: COLORS.muted, fontSize: 9, marginTop: 2 }}>{member.instrument}</Text>
                    {selected ? <Ionicons name="checkmark-circle" size={16} color={COLORS.rose} style={{ position: 'absolute', right: 7, top: 7 }} /> : null}
                  </Pressable>
                </View>
              );
            })}
          </View>
        </View>
        <View style={{ marginTop: 19 }}>
          <GameButton title="Начать приключение" icon="♫" onPress={start} loading={busy} />
        </View>
        <Text style={{ color: COLORS.muted, fontSize: 10, textAlign: 'center', marginTop: 10 }}>Прогресс хранится только на этом устройстве. Интернет не требуется.</Text>
      </Card>
    </ScrollView>
    </SafeAreaView>
  );
}
