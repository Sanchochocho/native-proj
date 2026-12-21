import React, { useEffect } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import Icon, { IconText } from '../components/Icon';
import RootNavigator from '../navigation/RootNavigator';
import { GameButton, SoundProvider } from '../components/ui';
import DialogHost from '../components/GameDialog';
import MissionToast from '../components/MissionToast';
import { QuestClock } from '../quests/useQuestClock';
import { useGameStore } from '../store/gameStore';
import { COLORS, LOOK } from '../utils/constants';

const navigationTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: COLORS.bg,
    card: COLORS.paper,
    text: COLORS.ink,
    border: COLORS.line,
    primary: COLORS.plum,
  },
};

function AppContent() {
  const boot = useGameStore((s) => s.boot);
  const booting = useGameStore((s) => s.booting);
  const error = useGameStore((s) => s.error);
  const profile = useGameStore((s) => s.profile);

  useEffect(() => { boot(); }, [boot]);

  if (booting) {
    return (
      <View style={{ flex: 1, backgroundColor: LOOK.dark, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: '#FFF7EC', fontSize: 32, fontWeight: '900' }}>After School</Text>
        <IconText icon="fx_notes" after tint={COLORS.roseLight} size={24} gap={8} containerStyle={{ marginTop: -4 }} style={{ color: COLORS.roseLight, fontSize: 25, fontWeight: '900' }}>Quest</IconText>
        <ActivityIndicator color="#F6D9D9" style={{ marginTop: 25 }} />
        <Text style={{ color: '#EADFE5', fontSize: 13, marginTop: 10 }}>Загружаем игровой мир...</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={{ flex: 1, backgroundColor: COLORS.bg, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <Icon name="note" size={48} />
        <Text style={{ color: COLORS.ink, fontWeight: '900', fontSize: 18, marginTop: 10 }}>Не удалось загрузить игру</Text>
        <Text style={{ color: COLORS.muted, fontSize: 13, lineHeight: 19, textAlign: 'center', marginTop: 8 }}>{error}</Text>
        <GameButton title="Повторить" onPress={boot} style={{ marginTop: 18, minWidth: 160 }} />
      </View>
    );
  }

  return (
    <SoundProvider>
      <NavigationContainer theme={navigationTheme}>
        <RootNavigator profile={profile} />
      </NavigationContainer>
      <QuestClock />
      <DialogHost />
      <MissionToast />
    </SoundProvider>
  );
}

export default function AppBootstrap() {
  return (
    <View style={{ flex: 1, backgroundColor: COLORS.bg }}>
      <SafeAreaProvider>
        <StatusBar style="dark" backgroundColor={COLORS.bg} translucent={false} />
        <AppContent />
      </SafeAreaProvider>
    </View>
  );
}
