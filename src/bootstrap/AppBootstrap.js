import React, { useEffect } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import * as Notifications from 'expo-notifications';
import RootNavigator from '../navigation/RootNavigator';
import { SoundProvider } from '../components/ui';
import { useGameStore } from '../store/gameStore';
import { COLORS } from '../utils/constants';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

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
      <View style={{ flex: 1, backgroundColor: COLORS.plum, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: '#FFF7EC', fontSize: 32, fontWeight: '900' }}>After School</Text>
        <Text style={{ color: COLORS.roseLight, fontSize: 25, fontWeight: '900', marginTop: -4 }}>Quest ♫</Text>
        <ActivityIndicator color="#F6D9D9" style={{ marginTop: 25 }} />
        <Text style={{ color: '#EADFE5', fontSize: 11, marginTop: 10 }}>Загружаем игровой мир...</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={{ flex: 1, backgroundColor: COLORS.bg, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <Text style={{ fontSize: 36 }}>🎵</Text>
        <Text style={{ color: COLORS.ink, fontWeight: '900', fontSize: 18, marginTop: 10 }}>Не удалось загрузить игру</Text>
        <Text style={{ color: COLORS.muted, fontSize: 12, textAlign: 'center', marginTop: 8 }}>{error}</Text>
        <Text onPress={boot} style={{ marginTop: 18, backgroundColor: COLORS.plum, color: '#FFF', paddingHorizontal: 20, paddingVertical: 12, borderRadius: 4, overflow: 'hidden', fontWeight: '900' }}>Повторить</Text>
      </View>
    );
  }

  return (
    <SoundProvider>
      <NavigationContainer theme={navigationTheme}>
        <RootNavigator profile={profile} />
      </NavigationContainer>
    </SoundProvider>
  );
}

export default function AppBootstrap() {
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: COLORS.bg }}>
      <SafeAreaProvider>
        <StatusBar style="dark" backgroundColor={COLORS.bg} translucent={false} />
        <AppContent />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
