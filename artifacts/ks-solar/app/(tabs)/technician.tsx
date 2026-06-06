import { Feather } from "@expo/vector-icons";
import { useGetBookings, useGetComplaints, useGetSites, useUpdateBookingStatus, useUpdateComplaint } from "@workspace/api-client-react";
import * as Haptics from "expo-haptics";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/context/AuthContext";
import { useColors } from "@/hooks/useColors";
import { confirmAction } from "@/utils/confirm";

const hapticSelection = () => { if (Platform.OS !== "web") Haptics.selectionAsync(); };
const hapticNotify = (t: Haptics.NotificationFeedbackType) => { if (Platform.OS !== "web") Haptics.notificationAsync(t); };

const BOOKING_STATUS_COLORS: Record<string, string> = {
  pending: "#F59E0B",
  confirmed: "#3B82F6",
  in_progress: "#8B5CF6",
  completed: "#10B981",
  cancelled: "#EF4444",
};

const COMPLAINT_STATUS_COLORS: Record<string, string> = {
  submitted: "#3B82F6",
  in_progress: "#F59E0B",
  resolved: "#10B981",
  closed: "#64748B",
};

function formatDate(iso: string) {
  try {
    return new Date(iso).toLocaleDateString("en-PK", { day: "2-digit", month: "short", year: "numeric" });
  } catch { return iso; }
}

const SITE_STATUS_COLORS: Record<string, string> = {
  active: "#10B981",
  in_progress: "#8B5CF6",
  completed: "#3B82F6",
  closed: "#64748B",
  cancelled: "#EF4444",
};

const SITE_STATUS_LABELS: Record<string, string> = {
  active: "Active",
  in_progress: "In Progress",
  completed: "Completed",
  closed: "Closed",
  cancelled: "Cancelled",
};

type JobTab = "bookings" | "complaints" | "sites";

export default function TechnicianScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;
  const { user } = useAuth();

  const [jobTab, setJobTab] = useState<JobTab>("bookings");

  const { data: bookings, refetch: refetchBookings, isRefetching: refetchingBookings } = useGetBookings();
  const { data: complaints, refetch: refetchComplaints, isRefetching: refetchingComplaints } = useGetComplaints();
  const { data: sites, refetch: refetchSites, isRefetching: refetchingSites } = useGetSites();

  const { mutate: updateBookingStatus } = useUpdateBookingStatus({
    mutation: {
      onSuccess: () => { hapticNotify(Haptics.NotificationFeedbackType.Success); refetchBookings(); },
      onError: (err: any) => Alert.alert("Error", err?.response?.data?.error ?? "Could not update booking status"),
    },
  });

  const { mutate: updateComplaint } = useUpdateComplaint({
    mutation: {
      onSuccess: () => { hapticNotify(Haptics.NotificationFeedbackType.Success); refetchComplaints(); },
      onError: (err: any) => Alert.alert("Error", err?.response?.data?.error ?? "Could not update complaint status"),
    },
  });

  function changeBookingStatus(id: string, status: string) {
    const label = status === "in_progress" ? "In Progress" : "Completed";
    confirmAction("Update Status", `Mark as "${label}"?`, () =>
      updateBookingStatus({ id, data: { status } })
    );
  }

  function changeComplaintStatus(id: string, status: "in_progress" | "resolved") {
    const label = status === "in_progress" ? "In Progress" : "Resolved";
    confirmAction("Update Status", `Mark as "${label}"?`, () =>
      updateComplaint({ id, data: { status } })
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: topPad + 10, backgroundColor: colors.secondary }]}>
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.headerTitle}>My Jobs</Text>
            <Text style={styles.headerSub}>Welcome, {user?.name ?? "Technician"}</Text>
          </View>
          <View style={[styles.badge, { backgroundColor: "#FFFFFF22" }]}>
            <Feather name="tool" size={14} color="#FFFFFF" />
            <Text style={styles.badgeText}>TECH</Text>
          </View>
        </View>
        <View style={styles.statsRow}>
          <View style={[styles.statPill, { backgroundColor: "#FFFFFF18" }]}>
            <Text style={styles.statNum}>{bookings?.length ?? 0}</Text>
            <Text style={styles.statLabel}>Bookings</Text>
          </View>
          <View style={[styles.statPill, { backgroundColor: "#FFFFFF18" }]}>
            <Text style={styles.statNum}>{complaints?.length ?? 0}</Text>
            <Text style={styles.statLabel}>Complaints</Text>
          </View>
          <View style={[styles.statPill, { backgroundColor: "#10B98133" }]}>
            <Text style={styles.statNum}>{(sites ?? []).filter(s => s.status === "active").length}</Text>
            <Text style={styles.statLabel}>Sites</Text>
          </View>
          <View style={[styles.statPill, { backgroundColor: "#8B5CF633" }]}>
            <Text style={styles.statNum}>{(bookings ?? []).filter(b => b.status === "in_progress").length}</Text>
            <Text style={styles.statLabel}>In Progress</Text>
          </View>
        </View>
      </View>

      {/* Tab switcher */}
      <View style={[styles.tabRow, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        {([
          { id: "bookings" as const, icon: "droplet" as const, label: `Bookings (${bookings?.length ?? 0})` },
          { id: "complaints" as const, icon: "alert-circle" as const, label: `Complaints (${complaints?.length ?? 0})` },
          { id: "sites" as const, icon: "map-pin" as const, label: `Sites (${sites?.length ?? 0})` },
        ]).map(t => {
          const active = jobTab === t.id;
          return (
            <TouchableOpacity
              key={t.id}
              style={[styles.tabBtn, active && { borderBottomColor: colors.secondary }]}
              onPress={() => { hapticSelection(); setJobTab(t.id); }}
            >
              <Feather name={t.icon} size={15} color={active ? colors.secondary : colors.mutedForeground} />
              <Text style={[styles.tabBtnText, { color: active ? colors.secondary : colors.mutedForeground }]}>{t.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Booking jobs */}
      {jobTab === "bookings" && (
        <FlatList
          data={bookings ?? []}
          keyExtractor={item => item.id}
          contentContainerStyle={[styles.list, { paddingBottom: bottomPad + 100 }]}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refetchingBookings} onRefresh={refetchBookings} tintColor={colors.secondary} />}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Feather name="inbox" size={40} color={colors.mutedForeground} />
              <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>No assigned bookings yet</Text>
            </View>
          }
          renderItem={({ item }) => {
            const sc = BOOKING_STATUS_COLORS[item.status] ?? "#64748B";
            const statusLabel = item.status.charAt(0).toUpperCase() + item.status.slice(1);
            return (
              <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <View style={styles.cardTop}>
                  <View style={[styles.iconWrap, { backgroundColor: sc + "18" }]}>
                    <Feather name="droplet" size={18} color={sc} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.cardTitle, { color: colors.foreground }]}>{item.customerName}</Text>
                    <Text style={[styles.cardSub, { color: colors.mutedForeground }]}>{item.city} · {item.panelCount} panels</Text>
                    <Text style={[styles.cardSub, { color: colors.mutedForeground }]}>{item.preferredDate} · {item.preferredTime}</Text>
                    <Text style={[styles.cardSub, { color: colors.mutedForeground }]}>{item.address}</Text>
                  </View>
                  <View style={[styles.statusBadge, { backgroundColor: sc + "18", borderColor: sc + "44" }]}>
                    <View style={[styles.statusDot, { backgroundColor: sc }]} />
                    <Text style={[styles.statusBadgeText, { color: sc }]}>{statusLabel}</Text>
                  </View>
                </View>
                <View style={[styles.actionRow, { borderTopColor: colors.border }]}>
                  {item.status !== "in_progress" && item.status !== "completed" && item.status !== "cancelled" && (
                    <TouchableOpacity
                      style={[styles.actionBtn, { backgroundColor: "#8B5CF618", borderColor: "#8B5CF644" }]}
                      onPress={() => changeBookingStatus(item.id, "in_progress")}
                      activeOpacity={0.85}
                    >
                      <Feather name="play" size={13} color="#8B5CF6" />
                      <Text style={[styles.actionBtnText, { color: "#8B5CF6" }]}>Start Job</Text>
                    </TouchableOpacity>
                  )}
                  {item.status !== "completed" && item.status !== "cancelled" && (
                    <TouchableOpacity
                      style={[styles.actionBtn, { backgroundColor: "#10B98118", borderColor: "#10B98144" }]}
                      onPress={() => changeBookingStatus(item.id, "completed")}
                      activeOpacity={0.85}
                    >
                      <Feather name="check-circle" size={13} color="#10B981" />
                      <Text style={[styles.actionBtnText, { color: "#10B981" }]}>Mark Done</Text>
                    </TouchableOpacity>
                  )}
                  {(item.status === "completed" || item.status === "cancelled") && (
                    <View style={{ flex: 1, alignItems: "center", paddingVertical: 8 }}>
                      <Text style={[styles.actionBtnText, { color: colors.mutedForeground }]}>{statusLabel}</Text>
                    </View>
                  )}
                </View>
              </View>
            );
          }}
        />
      )}

      {/* Sites */}
      {jobTab === "sites" && (
        <FlatList
          data={sites ?? []}
          keyExtractor={item => item.id}
          contentContainerStyle={[styles.list, { paddingBottom: bottomPad + 100 }]}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refetchingSites} onRefresh={refetchSites} tintColor={colors.secondary} />}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Feather name="map-pin" size={40} color={colors.mutedForeground} />
              <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>No assigned sites yet</Text>
            </View>
          }
          renderItem={({ item }) => {
            const sc = SITE_STATUS_COLORS[item.status] ?? "#64748B";
            const statusLabel = SITE_STATUS_LABELS[item.status] ?? item.status;
            return (
              <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <View style={styles.cardTop}>
                  <View style={[styles.iconWrap, { backgroundColor: sc + "18" }]}>
                    <Feather name="map-pin" size={18} color={sc} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.cardTitle, { color: colors.foreground }]}>{item.name}</Text>
                    <Text style={[styles.cardSub, { color: colors.mutedForeground }]}>{item.clientName} · {item.clientPhone}</Text>
                    <Text style={[styles.cardSub, { color: colors.mutedForeground }]}>{item.address}, {item.city}</Text>
                    {item.notes ? <Text style={[styles.cardSub, { color: colors.mutedForeground }]}>{item.notes}</Text> : null}
                  </View>
                  <View style={[styles.statusBadge, { backgroundColor: sc + "18", borderColor: sc + "44" }]}>
                    <View style={[styles.statusDot, { backgroundColor: sc }]} />
                    <Text style={[styles.statusBadgeText, { color: sc }]}>{statusLabel}</Text>
                  </View>
                </View>
              </View>
            );
          }}
        />
      )}

      {/* Complaint jobs */}
      {jobTab === "complaints" && (
        <FlatList
          data={complaints ?? []}
          keyExtractor={item => item.id}
          contentContainerStyle={[styles.list, { paddingBottom: bottomPad + 100 }]}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refetchingComplaints} onRefresh={refetchComplaints} tintColor={colors.secondary} />}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Feather name="inbox" size={40} color={colors.mutedForeground} />
              <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>No assigned complaints yet</Text>
            </View>
          }
          renderItem={({ item }) => {
            const sc = COMPLAINT_STATUS_COLORS[item.status] ?? "#64748B";
            const statusLabel = item.status === "in_progress" ? "In Progress" : item.status.charAt(0).toUpperCase() + item.status.slice(1);
            return (
              <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <View style={styles.cardTop}>
                  <View style={[styles.iconWrap, { backgroundColor: sc + "18" }]}>
                    <Feather name="alert-circle" size={18} color={sc} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.cardTitle, { color: colors.foreground }]}>{item.subject}</Text>
                    <Text style={[styles.cardSub, { color: colors.mutedForeground }]}>{item.customerName} · {formatDate(item.createdAt)}</Text>
                    <Text style={[styles.cardSub, { color: colors.mutedForeground }]}>{item.address}</Text>
                  </View>
                  <View style={[styles.statusBadge, { backgroundColor: sc + "18", borderColor: sc + "44" }]}>
                    <View style={[styles.statusDot, { backgroundColor: sc }]} />
                    <Text style={[styles.statusBadgeText, { color: sc }]}>{statusLabel}</Text>
                  </View>
                </View>
                <ScrollView style={{ maxHeight: 80, paddingHorizontal: 14 }} scrollEnabled={false}>
                  <Text style={[styles.messageText, { color: colors.mutedForeground }]} numberOfLines={3}>{item.message}</Text>
                </ScrollView>
                <View style={[styles.actionRow, { borderTopColor: colors.border }]}>
                  {item.status !== "in_progress" && item.status !== "resolved" && item.status !== "closed" && (
                    <TouchableOpacity
                      style={[styles.actionBtn, { backgroundColor: "#F59E0B18", borderColor: "#F59E0B44" }]}
                      onPress={() => changeComplaintStatus(item.id, "in_progress")}
                      activeOpacity={0.85}
                    >
                      <Feather name="play" size={13} color="#F59E0B" />
                      <Text style={[styles.actionBtnText, { color: "#F59E0B" }]}>Start Work</Text>
                    </TouchableOpacity>
                  )}
                  {item.status !== "resolved" && item.status !== "closed" && (
                    <TouchableOpacity
                      style={[styles.actionBtn, { backgroundColor: "#10B98118", borderColor: "#10B98144" }]}
                      onPress={() => changeComplaintStatus(item.id, "resolved")}
                      activeOpacity={0.85}
                    >
                      <Feather name="check-circle" size={13} color="#10B981" />
                      <Text style={[styles.actionBtnText, { color: "#10B981" }]}>Mark Resolved</Text>
                    </TouchableOpacity>
                  )}
                  {(item.status === "resolved" || item.status === "closed") && (
                    <View style={{ flex: 1, alignItems: "center", paddingVertical: 8 }}>
                      <Text style={[styles.actionBtnText, { color: colors.mutedForeground }]}>{statusLabel}</Text>
                    </View>
                  )}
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
  badge: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  badgeText: { color: "#FFFFFF", fontSize: 11, fontFamily: "Inter_700Bold" },
  statsRow: { flexDirection: "row", gap: 8 },
  statPill: { flex: 1, borderRadius: 10, padding: 10, alignItems: "center" },
  statNum: { color: "#FFFFFF", fontSize: 20, fontFamily: "Inter_700Bold" },
  statLabel: { color: "#FFFFFFBB", fontSize: 10, fontFamily: "Inter_400Regular", textAlign: "center" },
  tabRow: { flexDirection: "row", borderBottomWidth: 1 },
  tabBtn: {
    flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 6, paddingVertical: 12, borderBottomWidth: 2, borderBottomColor: "transparent",
  },
  tabBtnText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  list: { padding: 16, gap: 12 },
  card: {
    borderRadius: 16, borderWidth: 1, overflow: "hidden",
    shadowColor: "#000", shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05, shadowRadius: 8, elevation: 3,
  },
  cardTop: { flexDirection: "row", alignItems: "flex-start", gap: 12, padding: 14 },
  iconWrap: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  cardTitle: { fontSize: 15, fontFamily: "Inter_600SemiBold", marginBottom: 2 },
  cardSub: { fontSize: 12, fontFamily: "Inter_400Regular", marginBottom: 1 },
  statusBadge: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20, borderWidth: 1 },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusBadgeText: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  actionRow: { flexDirection: "row", gap: 8, padding: 10, borderTopWidth: 1 },
  actionBtn: {
    flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 6, paddingVertical: 8, borderRadius: 10, borderWidth: 1,
  },
  actionBtnText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  messageText: { fontSize: 13, fontFamily: "Inter_400Regular", lineHeight: 19, paddingBottom: 10 },
  empty: { alignItems: "center", paddingTop: 60, gap: 10 },
  emptyText: { fontSize: 15, fontFamily: "Inter_400Regular" },
});
