import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from '../utils/constants';
import ClubRoomScreen from '../screens/ClubRoomScreen';
import MissionsScreen from '../screens/MissionsScreen';
import ArcadeScreen from '../screens/ArcadeScreen';
import MembersScreen from '../screens/MembersScreen';
import ShopScreen from '../screens/ShopScreen';
import ProfileScreen from '../screens/ProfileScreen';

const Tab = createBottomTabNavigator();
const ICONS = {
  ClubRoom: 'home', Missions: 'document-text', Arcade: 'game-controller', Members: 'people', Shop: 'storefront', Profile: 'grid',
};
const TITLES = {
  ClubRoom: 'Клуб', Missions: 'Миссии', Arcade: 'Аркада', Members: 'Герои', Shop: 'Магазин', Profile: 'Ещё',
};

export default function MainTabs() {
  const insets = useSafeAreaInsets();
  return (
    <Tab.Navigator
      initialRouteName="ClubRoom"
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarShowLabel: true,
        tabBarHideOnKeyboard: true,
        tabBarActiveTintColor: COLORS.plumDark,
        tabBarInactiveTintColor: '#8E7F90',
        tabBarLabel: TITLES[route.name],
        tabBarLabelStyle: { fontSize: 10, lineHeight: 14, fontWeight: '900', marginTop: 2 },
        tabBarStyle: {
          height: 68 + insets.bottom,
          paddingTop: 5,
          paddingBottom: Math.max(5, insets.bottom),
          backgroundColor: COLORS.paper,
          borderTopColor: COLORS.plumDark,
          borderTopWidth: 2,
        },
        tabBarIcon: ({ color, focused }) => (
          <View style={{ width: 40, height: 27, borderWidth: focused ? 2 : 0, borderColor: COLORS.plumDark, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: focused ? '#F2CF7E' : 'transparent' }}>
            <Ionicons name={`${ICONS[route.name]}${focused ? '' : '-outline'}`} size={19} color={color} />
          </View>
        ),
      })}
    >
      <Tab.Screen name="ClubRoom" component={ClubRoomScreen} />
      <Tab.Screen name="Missions" component={MissionsScreen} />
      <Tab.Screen name="Arcade" component={ArcadeScreen} />
      <Tab.Screen name="Members" component={MembersScreen} />
      <Tab.Screen name="Shop" component={ShopScreen} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
}
