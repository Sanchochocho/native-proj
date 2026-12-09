import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import MainTabs from './MainTabs';
import OnboardingScreen from '../screens/OnboardingScreen';
import MemberDetailsScreen from '../screens/MemberDetailsScreen';
import InventoryScreen from '../screens/InventoryScreen';
import SettingsScreen from '../screens/SettingsScreen';
import AchievementsScreen from '../screens/AchievementsScreen';
import LeaderboardScreen from '../screens/LeaderboardScreen';
import MoodGamesScreen from '../screens/MoodGamesScreen';
import { COLORS } from '../utils/constants';

const Stack = createNativeStackNavigator();

export default function RootNavigator({ profile }) {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false, contentStyle: { backgroundColor: COLORS.bg }, animation: 'fade_from_bottom' }}>
      {!profile ? (
        <Stack.Screen name="Onboarding" component={OnboardingScreen} />
      ) : (
        <>
          <Stack.Screen name="MainTabs" component={MainTabs} />
          <Stack.Screen name="MemberDetails" component={MemberDetailsScreen} options={{ presentation: 'card' }} />
          <Stack.Screen name="Inventory" component={InventoryScreen} options={{ presentation: 'card' }} />
          <Stack.Screen name="Settings" component={SettingsScreen} options={{ presentation: 'card' }} />
          <Stack.Screen name="Achievements" component={AchievementsScreen} options={{ presentation: 'card' }} />
          <Stack.Screen name="Leaderboard" component={LeaderboardScreen} options={{ presentation: 'card' }} />
          <Stack.Screen name="MoodGames" component={MoodGamesScreen} options={{ presentation: 'card' }} />
        </>
      )}
    </Stack.Navigator>
  );
}
