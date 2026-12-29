// TripSync navigation: five bottom tabs wrapped in a root stack for trip details,
// the trip form and the pages that are still to come.
import React from 'react';
import { ActivityIndicator, StatusBar, StyleSheet, Text, View } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import AppFonts from './theme/fonts';
import { AppProvider, useApp } from './contexts/AppContext';
import AppTabBar from './components/AppTabBar';
import DashboardPage from './screens/DashboardPage';
import TripsPage from './screens/TripsPage';
import AiAssistantPage from './screens/AiAssistantPage';
import ExplorePage from './screens/ExplorePage';
import ProfilePage from './screens/ProfilePage';
import TripDetailScreen from './screens/TripDetailScreen';
import TripFormScreen from './screens/TripFormScreen';
import GroupTravelPage from './screens/GroupTravelPage';
import NotificationsPage from './screens/NotificationsPage';
import TripMapPage from './screens/TripMapPage';
import BudgetReportsPage from './screens/BudgetReportsPage';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

function tabIcon(name: string) {
  return ({ focused, color, size }: { focused: boolean; color: string; size: number }) => (
    <Ionicons name={(focused ? name : `${name}-outline`) as any} size={size} color={color} />
  );
}

function TabsNavigator() {
  return (
    <Tab.Navigator
      tabBar={(props) => <AppTabBar {...props} />}
      screenOptions={{ headerShown: false }}
    >
      <Tab.Screen name="Dashboard" component={DashboardPage} options={{ title: 'Dashboard', tabBarLabel: 'Dashboard', tabBarIcon: tabIcon('home') }} />
      <Tab.Screen name="Trips" component={TripsPage} options={{ title: 'My Trips', tabBarLabel: 'My Trips', tabBarIcon: tabIcon('airplane') }} />
      <Tab.Screen name="AI" component={AiAssistantPage} options={{ title: 'AI Assistant', tabBarLabel: 'AI Assistant', tabBarIcon: tabIcon('sparkles') }} />
      <Tab.Screen name="Explore" component={ExplorePage} options={{ title: 'Explore', tabBarLabel: 'Explore', tabBarIcon: tabIcon('compass') }} />
      <Tab.Screen name="Profile" component={ProfilePage} options={{ title: 'Profile', tabBarLabel: 'Profile', tabBarIcon: tabIcon('person') }} />
    </Tab.Navigator>
  );
}

function RootNavigator() {
  const { c } = useApp();
  return (
    <Stack.Navigator screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.background } }}>
      <Stack.Screen name="Tabs" component={TabsNavigator} />
      <Stack.Screen name="TripDetail" component={TripDetailScreen} options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="TripForm" component={TripFormScreen} options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
      <Stack.Screen name="GroupTravel" component={GroupTravelPage} options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="Notifications" component={NotificationsPage} options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="TripMap" component={TripMapPage} options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="BudgetReports" component={BudgetReportsPage} options={{ animation: 'slide_from_right' }} />
    </Stack.Navigator>
  );
}

function AppShell() {
  const { c, resolvedMode, loaded } = useApp();
  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <StatusBar barStyle={resolvedMode === 'light' ? 'dark-content' : 'light-content'} backgroundColor={c.background} />
      <NavigationContainer>
        <RootNavigator />
      </NavigationContainer>
      {!loaded ? (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: c.background, alignItems: 'center', justifyContent: 'center', gap: 12 }]}>
          <ActivityIndicator size="large" color={c.primary} />
          <Text style={{ color: c.textSecondary, fontSize: 14 }}>Loading TripSync...</Text>
        </View>
      ) : null}
    </View>
  );
}

export default function App() {
  return (
    <AppFonts>
      <SafeAreaProvider>
        <AppProvider>
          <AppShell />
        </AppProvider>
      </SafeAreaProvider>
    </AppFonts>
  );
}
