import { Feather } from "@expo/vector-icons";
import {
  useGetBookings,
  useGetComplaints,
  useUpdateBookingStatus,
  useUpdateComplaintStatus,
} from "@workspace/api-client-react";
import * as Haptics from "expo-haptics";
import React, { useState } from "react";
import {
  Alert,
  FlatList,
  Platform,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/context/AuthContext";
import { useColors } from "@/hooks/useColors";

const hapticNotify = (type: Haptics.NotificationFeedbackType) => { if (Platform.OS !== "web") Haptics.notificationAsync(type); };

const BOOKING_STATUS_COLORS: Record<string, string> = {
  pending: "#F59E0B",
  confirmed: "#3B82F6",
  completed: "#10B981",
  cancelled: "#EF4444",
};

const COMPLAINT_STATUS_COLORS: Record<string, string> = {
  open: "#F59E0B",
  in_review: "#3B82F6",
  resolved: "#10B981",
  closed: "#64748B",
};

export default function AdminScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;
  const { user } = useAuth();

  const [tab, setTab] = useState<"bookings" | "complaints">("bookings");

  const { data: bookings, refetch: refetchBookings, isRefetching: refetchingBookings } = useGetBookings();
  const { data: complaints, refetch: refetchComplaints, isRefetching: refetchingComplaints } = useGetComplaints();

  const { mutate: updateBookingStatus } = useUpdateBookingStatus({
    mutation: {
      onSuccess: () => {
        hapticNotify(Haptics.NotificationFeedbackType.Success);
        refetchBookings();
      },
      onError: () => Alert.alert("Error", "Could not update status"),
    },
  });

  const { mutate: updateComplaintStatus } = useUpdateComplaintStatus({
    mutation: {
      onSuccess: () => {
        hapticNotify(Haptics.NotificationFeedbackType.Success);
        refetchComplaints();
      },
      onError: () => Alert.alert("Error", "Could not update status"),
    },
  });

  function changeBookingStatus(id: string, currentStatus: string) {
    const options = ["pending", "confirmed", "completed", "cancelled"].filter((s) => s !== currentStatus);
    Alert.alert(
      "Update Booking Status",
      `Current: ${currentStatus}`,
      options.map((s) => ({
        text: s.charAt(0).toUpperCase() + s.slice(1),
        onPress: () => updateBookingStatus({ id, data: { status: s } }),
      })).concat([{ text: "Cancel", onPress: () => {} }] as any),
    );
  }

  function changeComplaintStatus(id: string, currentStatus: string) {
    const options = ["open", "in_review", "resolved", "closed"].filter((s) => s !== currentStatus);
    Alert.alert(
      "Update Complaint Status",
      `Current: ${currentStatus}`,
      options.map((s) => ({
        text: s === "in_review" ? "In Review" : s.charAt(0).toUpperCase() + s.slice(1),
        onPress: () => updateComplaintStatus({ id, data: { status: s } }),
      })).concat([{ text: "Cancel", onPress: () => {} }] as any),
    );
  }

  if (!user?.isAdmin) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background, alignItems: "center", justifyContent: "center" }]}>
        <Feather name="shield-off" size={48} color={colors.mutedForeground} />
        <Text style={[styles.noAccessText, { color: colors.foreground }]}>Admin access only</Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 10, backgroundColor: colors.secondary }]}>
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.headerTitle}>Admin Panel</Text>
            <Text style={styles.headerSub}>Manage bookings and complaints</Text>
          </View>
          <View style={[styles.adminBadge, { backgroundColor: "#FFFFFF22" }]}>
            <Feather name="shield" size={14} color="#FFFFFF" />
            <Text style={styles.adminBadgeText}>ADMIN</Text>
          </View>
        </View>

        <View style={[styles.statsRow]}>
          <View style={[styles.statPill, { backgroundColor: "#FFFFFF18" }]}>
            <Text style={styles.statNum}>{bookings?.length ?? 0}</Text>
            <Text style={styles.statLabel}>Bookings</Text>
          </View>
          <View style={[styles.statPill, { backgroundColor: "#FFFFFF18" }]}>
            <Text style={styles.statNum}>
              {bookings?.filter((b) => b.status === "pending").length ?? 0}
            </Text>
            <Text style={styles.statLabel}>Pending</Text>
          </View>
          <View style={[styles.statPill, { backgroundColor: "#FFFFFF18" }]}>
            <Text style={styles.statNum}>{complaints?.length ?? 0}</Text>
            <Text style={styles.statLabel}>Complaints</Text>
          </View>
          <View style={[styles.statPill, { backgroundColor: "#FFFFFF18" }]}>
            <Text style={styles.statNum}>
              {complaints?.filter((c) => c.status === "open").length ?? 0}
            </Text>
            <Text style={styles.statLabel}>Open</Text>
          </View>
        </View>
      </View>

      <View style={[styles.segmentRow, { backgroundColor: colors.card, borderColor: colors.border }]}>
        {(["bookings", "complaints"] as const).map((t) => (
          <TouchableOpacity
            key={t}
            style={[styles.segBtn, tab === t && { backgroundColor: colors.secondary }]}
            onPress={() => setTab(t)}
          >
            <Feather
              name={t === "bookings" ? "list" : "alert-circle"}
              size={15}
              color={tab === t ? "#FFFFFF" : colors.mutedForeground}
            />
            <Text style={[styles.segBtnText, { color: tab === t ? "#FFFFFF" : colors.mutedForeground }]}>
              {t === "bookings" ? "All Bookings" : "All Complaints"}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {tab === "bookings" ? (
        <FlatList
          data={bookings ?? []}
          keyExtractor={(item) => item.id}
          contentContainerStyle={[styles.listContent, { paddingBottom: bottomPad + 100 }]}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refetchingBookings} onRefresh={refetchBookings} tintColor={colors.secondary} />
          }
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Feather name="inbox" size={40} color={colors.mutedForeground} />
              <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>No bookings yet</Text>
            </View>
          }
          renderItem={({ item }) => {
            const sc = BOOKING_STATUS_COLORS[item.status] ?? "#64748B";
            return (
              <View style={[styles.itemCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <View style={styles.itemHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.itemTitle, { color: colors.foreground }]}>{item.customerName}</Text>
                    <Text style={[styles.itemSub, { color: colors.mutedForeground }]}>
                      {item.city} · {item.panelCount} panels · {item.preferredDate}
                    </Text>
                    <Text style={[styles.itemSub, { color: colors.mutedForeground }]}>{item.phone}</Text>
                  </View>
                  <TouchableOpacity
                    style={[styles.statusPill, { backgroundColor: sc + "18", borderColor: sc + "44" }]}
                    onPress={() => changeBookingStatus(item.id, item.status)}
                  >
                    <View style={[styles.statusDot, { backgroundColor: sc }]} />
                    <Text style={[styles.statusText, { color: sc }]}>
                      {item.status.charAt(0).toUpperCase() + item.status.slice(1)}
                    </Text>
                    <Feather name="chevron-down" size={12} color={sc} />
                  </TouchableOpacity>
                </View>
                <View style={[styles.actionRow]}>
                  {["confirmed", "completed", "cancelled"].map((s) => (
                    <TouchableOpacity
                      key={s}
                      style={[
                        styles.actionBtn,
                        {
                          backgroundColor: BOOKING_STATUS_COLORS[s] + "18",
                          borderColor: BOOKING_STATUS_COLORS[s] + "44",
                          opacity: item.status === s ? 0.4 : 1,
                        },
                      ]}
                      onPress={() => {
                        if (item.status !== s) updateBookingStatus({ id: item.id, data: { status: s } });
                      }}
                      disabled={item.status === s}
                    >
                      <Text style={[styles.actionBtnText, { color: BOOKING_STATUS_COLORS[s] }]}>
                        {s.charAt(0).toUpperCase() + s.slice(1)}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            );
          }}
        />
      ) : (
        <FlatList
          data={complaints ?? []}
          keyExtractor={(item) => item.id}
          contentContainerStyle={[styles.listContent, { paddingBottom: bottomPad + 100 }]}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refetchingComplaints} onRefresh={refetchComplaints} tintColor={colors.secondary} />
          }
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Feather name="check-circle" size={40} color={colors.mutedForeground} />
              <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>No complaints yet</Text>
            </View>
          }
          renderItem={({ item }) => {
            const sc = COMPLAINT_STATUS_COLORS[item.status] ?? "#64748B";
            return (
              <View style={[styles.itemCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <View style={styles.itemHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.itemTitle, { color: colors.foreground }]}>{item.subject}</Text>
                    {item.customerName ? (
                      <Text style={[styles.itemSub, { color: colors.mutedForeground }]}>
                        👤 {item.customerName}
                      </Text>
                    ) : null}
                    {item.phone ? (
                      <Text style={[styles.itemSub, { color: colors.mutedForeground }]}>
                        📞 {item.phone}
                      </Text>
                    ) : null}
                    {item.address ? (
                      <Text style={[styles.itemSub, { color: colors.mutedForeground }]} numberOfLines={1}>
                        📍 {item.address}
                      </Text>
                    ) : null}
                    <Text style={[styles.itemSub, { color: colors.mutedForeground, marginTop: 2 }]} numberOfLines={2}>
                      {item.message}
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={[styles.statusPill, { backgroundColor: sc + "18", borderColor: sc + "44" }]}
                    onPress={() => changeComplaintStatus(item.id, item.status)}
                  >
                    <View style={[styles.statusDot, { backgroundColor: sc }]} />
                    <Text style={[styles.statusText, { color: sc }]}>
                      {item.status === "in_review" ? "In Review" : item.status.charAt(0).toUpperCase() + item.status.slice(1)}
                    </Text>
                    <Feather name="chevron-down" size={12} color={sc} />
                  </TouchableOpacity>
                </View>
                <View style={styles.actionRow}>
                  {[
                    { v: "in_review", l: "In Review" },
                    { v: "resolved", l: "Resolved" },
                    { v: "closed", l: "Closed" },
                  ].map((s) => (
                    <TouchableOpacity
                      key={s.v}
                      style={[
                        styles.actionBtn,
                        {
                          backgroundColor: COMPLAINT_STATUS_COLORS[s.v] + "18",
                          borderColor: COMPLAINT_STATUS_COLORS[s.v] + "44",
                          opacity: item.status === s.v ? 0.4 : 1,
                        },
                      ]}
                      onPress={() => {
                        if (item.status !== s.v) updateComplaintStatus({ id: item.id, data: { status: s.v } });
                      }}
                      disabled={item.status === s.v}
                    >
                      <Text style={[styles.actionBtnText, { color: COMPLAINT_STATUS_COLORS[s.v] }]}>{s.l}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            );
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 20, paddingBottom: 16 },
  headerRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 12 },
  headerTitle: { color: "#FFFFFF", fontSize: 24, fontFamily: "Inter_700Bold", marginBottom: 2 },
  headerSub: { color: "#FFFFFFCC", fontSize: 13, fontFamily: "Inter_400Regular" },
  adminBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  adminBadgeText: { color: "#FFFFFF", fontSize: 11, fontFamily: "Inter_700Bold" },
  statsRow: { flexDirection: "row", gap: 8 },
  statPill: {
    flex: 1,
    borderRadius: 10,
    padding: 10,
    alignItems: "center",
  },
  statNum: { color: "#FFFFFF", fontSize: 20, fontFamily: "Inter_700Bold" },
  statLabel: { color: "#FFFFFFBB", fontSize: 11, fontFamily: "Inter_400Regular" },
  segmentRow: {
    flexDirection: "row",
    margin: 16,
    borderRadius: 14,
    borderWidth: 1,
    overflow: "hidden",
  },
  segBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 12,
  },
  segBtnText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  listContent: { paddingHorizontal: 16, paddingTop: 0, gap: 10 },
  itemCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  itemHeader: { flexDirection: "row", gap: 10, alignItems: "flex-start" },
  itemTitle: { fontSize: 15, fontFamily: "Inter_600SemiBold", marginBottom: 2 },
  itemSub: { fontSize: 12, fontFamily: "Inter_400Regular", lineHeight: 18 },
  statusPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1,
  },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusText: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  actionRow: { flexDirection: "row", gap: 8 },
  actionBtn: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
  },
  actionBtnText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  emptyState: { alignItems: "center", paddingTop: 60, gap: 10 },
  emptyText: { fontSize: 15, fontFamily: "Inter_400Regular" },
  noAccessText: { fontSize: 18, fontFamily: "Inter_600SemiBold", marginTop: 12 },
});
