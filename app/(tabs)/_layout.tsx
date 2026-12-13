import { Tabs } from 'expo-router';
import { DashboardShell } from '@/components';

export default function TabsLayout() {
  return (
    <DashboardShell>
      <Tabs
        tabBar={() => null}
        screenOptions={{
          headerShown: false,
          tabBarStyle: { display: 'none' },
        }}
      >
        <Tabs.Screen name="discover" options={{ title: 'Discover' }} />
        <Tabs.Screen name="listings" options={{ title: 'Rooms' }} />
        <Tabs.Screen name="favorites" options={{ title: 'Favorites' }} />
        <Tabs.Screen name="messages" options={{ title: 'Messages' }} />
        <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
      </Tabs>
    </DashboardShell>
  );
}
