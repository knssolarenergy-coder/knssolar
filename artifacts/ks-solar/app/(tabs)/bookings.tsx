import { Feather } from "@expo/vector-icons";
import { useGetBookings } from "@workspace/api-client-react";
import { router } from "expo-router";
import React, { useState } from "react";
import {
  FlatList,
  Platform,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BookingCard } from "@/components/BookingCard";
import { LoginPrompt } from "@/components/LoginPrompt";
import { useAuth } from "@/context/AuthContext";
import { useColors } from "@/hooks/useColors";

const STATUS_FILTERS = ["all", "pending", "confirmed", "completed", "cancelled"] as const;
type FilterType = (typeof STATUS_FILTERS)[number];

export default function BookingsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  const { user } = useAuth();
  const [filter, setFilter] = useState<FilterType>("all");
  const { data: bookings, isLoading, refetch, isRefetching } = useGetBookings();

  if (!user) {
    return (
      <LoginPrompt
        icon="list"
        title="My Orders"
        message="Login to view your booking history and track the status of your service requests."
      />
    );
  }

  const filtered = (bookings ?? []).filter(
    (b) => filter === "all" || b.status === filter
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 10, backgroundColor: colors.secondary }]}>
        <Text style={styles.headerTitle}>My Bookings</Text>
        <Text style={styles.headerSub}>Track all your washing service requests</Text>
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: bottomPad + 100 },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={refetch}
            tintColor={colors.primary}
          />
        }
        ListHeaderComponent={
          <View>
            <FlatList
              horizontal
              data={STATUS_FILTERS}
              keyExtractor={(item) => item}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterRow}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[
                    styles.filterChip,
                    {
                      backgroundColor: filter === item ? colors.primary : colors.muted,
                      borderColor: filter === item ? colors.primary : colors.border,
                    },
                  ]}
                  onPress={() => setFilter(item)}
                >
                  <Text
                    style={[
                      styles.filterChipText,
                      { color: filter === item ? "#FFFFFF" : colors.mutedForeground },
                    ]}
                  >
                    {item.charAt(0).toUpperCase() + item.slice(1)}
                  </Text>
                </TouchableOpacity>
              )}
            />
          </View>
        }
        ListEmptyComponent={
          <View style={styles.emptyState}>
            {isLoading ? (
              <>
                <Feather name="loader" size={40} color={colors.mutedForeground} />
                <Text style={[styles.emptyTitle, { color: colors.foreground }]}>Loading...</Text>
              </>
            ) : (
              <>
                <View style={[styles.emptyIconCircle, { backgroundColor: colors.muted }]}>
                  <Feather name="calendar" size={36} color={colors.mutedForeground} />
                </View>
                <Text style={[styles.emptyTitle, { color: colors.foreground }]}>
                  No bookings yet
                </Text>
                <Text style={[styles.emptySub, { color: colors.mutedForeground }]}>
                  {filter !== "all"
                    ? `No ${filter} bookings found`
                    : "Book your first solar panel washing service"}
                </Text>
                {filter === "all" && (
                  <TouchableOpacity
                    style={[styles.bookNowBtn, { backgroundColor: colors.primary }]}
                    onPress={() => router.push("/(tabs)/booking")}
                  >
                    <Feather name="plus" size={16} color="#FFFFFF" />
                    <Text style={styles.bookNowText}>Book Now</Text>
                  </TouchableOpacity>
                )}
              </>
            )}
          </View>
        }
        renderItem={({ item }) => <BookingCard booking={item as any} />}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  headerTitle: {
    color: "#FFFFFF",
    fontSize: 26,
    fontFamily: "Inter_700Bold",
    marginBottom: 4,
  },
  headerSub: {
    color: "#FFFFFFCC",
    fontSize: 13,
    fontFamily: "Inter_400Regular",
  },
  listContent: {
    padding: 16,
  },
  filterRow: {
    gap: 8,
    paddingBottom: 16,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1.5,
    marginRight: 0,
  },
  filterChipText: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
  },
  emptyState: {
    alignItems: "center",
    paddingTop: 60,
    gap: 12,
  },
  emptyIconCircle: {
    width: 80,
    height: 80,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  emptyTitle: {
    fontSize: 18,
    fontFamily: "Inter_700Bold",
  },
  emptySub: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    paddingHorizontal: 32,
  },
  bookNowBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
    marginTop: 8,
  },
  bookNowText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontFamily: "Inter_700Bold",
  },
});
