import { Redirect, Tabs } from "expo-router";
import { Feather } from "@expo/vector-icons";
import React from "react";
import { ActivityIndicator, Platform, View } from "react-native";
import { useAuth } from "@/context/AuthContext";
import { useColors } from "@/hooks/useColors";

function AuthGuard({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator size="large" color="#E8700A" />
      </View>
    );
  }

  if (!user) {
    return <Redirect href="/(auth)/login" />;
  }

  return <>{children}</>;
}

function TabIcon({ name, color }: { name: React.ComponentProps<typeof Feather>["name"]; color: string }) {
  return <Feather name={name} size={22} color={color} />;
}

function TabsInner() {
  const colors = useColors();
  const { user } = useAuth();
  const isWeb = Platform.OS === "web";

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.mutedForeground,
        headerShown: false,
        tabBarStyle: {
          backgroundColor: colors.background,
          borderTopWidth: 1,
          borderTopColor: colors.border,
          elevation: 0,
          shadowOpacity: 0,
          height: isWeb ? 84 : undefined,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Home",
          tabBarIcon: ({ color }) => <TabIcon name="home" color={color} />,
        }}
      />
      <Tabs.Screen
        name="inverter"
        options={{
          title: "Inverter",
          tabBarIcon: ({ color }) => <TabIcon name="activity" color={color} />,
        }}
      />
      <Tabs.Screen
        name="booking"
        options={{
          href: null,
          title: "Book Wash",
          tabBarIcon: ({ color }) => <TabIcon name="droplet" color={color} />,
        }}
      />
      <Tabs.Screen
        name="bookings"
        options={{
          title: "My Orders",
          tabBarIcon: ({ color }) => <TabIcon name="list" color={color} />,
        }}
      />
      <Tabs.Screen
        name="installation"
        options={{
          href: null,
          title: "Installation",
          tabBarIcon: ({ color }) => <TabIcon name="tool" color={color} />,
        }}
      />
      <Tabs.Screen
        name="complaint"
        options={{
          href: null,
          title: "Complaint",
          tabBarIcon: ({ color }) => <TabIcon name="alert-circle" color={color} />,
        }}
      />
      <Tabs.Screen
        name="chat"
        options={{
          href: null,
          title: "Support",
          tabBarIcon: ({ color }) => <TabIcon name="message-circle" color={color} />,
        }}
      />
      <Tabs.Screen
        name="admin"
        options={{
          title: "Admin",
          href: user?.isAdmin ? undefined : null,
          tabBarIcon: ({ color }) => <TabIcon name="shield" color={color} />,
        }}
      />
    </Tabs>
  );
}

export default function TabLayout() {
  return (
    <AuthGuard>
      <TabsInner />
    </AuthGuard>
  );
}
