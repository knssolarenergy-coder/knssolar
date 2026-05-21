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
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/context/AuthContext";
import { useColors } from "@/hooks/useColors";

const hapticNotify = (type: Haptics.NotificationFeedbackType) => {
  if (Platform.OS !== "web") Haptics.notificationAsync(type);
};
const hapticSelection = () => {
  if (Platform.OS !== "web") Haptics.selectionAsync();
};

const BOOKING_STATUS_COLORS: Record<string, string> = {
  pending: "#F59E0B",
  confirmed: "#3B82F6",
  completed: "#10B981",
  cancelled: "#EF4444",
};

const COMPLAINT_STATUS_COLORS: Record<string, string> = {
  open: "#EF4444",
  in_review: "#F59E0B",
  resolved: "#10B981",
  closed: "#64748B",
};

const BOOKING_STATUSES = ["all", "pending", "confirmed", "completed", "cancelled"] as const;
const COMPLAINT_STATUSES = ["all", "open", "in_review", "resolved", "closed"] as const;

type BookingFilter = (typeof BOOKING_STATUSES)[number];
type ComplaintFilter = (typeof COMPLAINT_STATUSES)[number];

function formatDate(iso: string) {
  try {
    return new Date(iso).toLocaleDateString("en-PK", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return iso;
  }
}

function InfoRow({ icon, label, value, colors }: {
  icon: keyof typeof Feather.glyphMap;
  label: string;
  value: string;
  colors: ReturnType<typeof useColors>;
}) {
  return (
    <View style={infoStyles.row}>
      <View style={[infoStyles.iconWrap, { backgroundColor: colors.secondary + "18" }]}>
        <Feather name={icon} size={13} color={colors.secondary} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[infoStyles.label, { color: colors.mutedForeground }]}>{label}</Text>
        <Text style={[infoStyles.value, { color: colors.foreground }]}>{value}</Text>
      </View>
    </View>
  );
}

const infoStyles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "flex-start", gap: 8, marginBottom: 8 },
  iconWrap: { width: 26, height: 26, borderRadius: 8, alignItems: "center", justifyContent: "center", marginTop: 1 },
  label: { fontSize: 10, fontFamily: "Inter_400Regular", marginBottom: 1 },
  value: { fontSize: 13, fontFamily: "Inter_500Medium", flexShrink: 1 },
});

export default function AdminScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;
  const { user } = useAuth();

  const [tab, setTab] = useState<"bookings" | "complaints">("bookings");
  const [bookingFilter, setBookingFilter] = useState<BookingFilter>("all");
  const [complaintFilter, setComplaintFilter] = useState<ComplaintFilter>("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const {
    data: bookings,
    refetch: refetchBookings,
    isRefetching: refetchingBookings,
  } = useGetBookings();

  const {
    data: complaints,
    refetch: refetchComplaints,
    isRefetching: refetchingComplaints,
  } = useGetComplaints();

  const { mutate: updateBookingStatus } = useUpdateBookingStatus({
    mutation: {
      onSuccess: () => {
        hapticNotify(Haptics.NotificationFeedbackType.Success);
        refetchBookings();
      },
      onError: () => Alert.alert("Error", "Could not update booking status"),
    },
  });

  const { mutate: updateComplaintStatus } = useUpdateComplaintStatus({
    mutation: {
      onSuccess: () => {
        hapticNotify(Haptics.NotificationFeedbackType.Success);
        refetchComplaints();
      },
      onError: () => Alert.alert("Error", "Could not update complaint status"),
    },
  });

  const filteredBookings = (bookings ?? []).filter(
    (b) => bookingFilter === "all" || b.status === bookingFilter,
  );

  const filteredComplaints = (complaints ?? []).filter(
    (c) => complaintFilter === "all" || c.status === complaintFilter,
  );

  function toggleExpand(id: string) {
    hapticSelection();
    setExpandedId((prev) => (prev === id ? null : id));
  }

  function confirmBookingStatus(id: string, status: string) {
    Alert.alert(
      "Change Status",
      `Set to "${status}"?`,
      [
        { text: "Cancel", style: "cancel" },
        { text: "Confirm", onPress: () => updateBookingStatus({ id, data: { status } }) },
      ],
    );
  }

  function confirmComplaintStatus(id: string, status: string) {
    Alert.alert(
      "Change Status",
      `Set to "${status === "in_review" ? "In Review" : status}"?`,
      [
        { text: "Cancel", style: "cancel" },
        { text: "Confirm", onPress: () => updateComplaintStatus({ id, data: { status } }) },
      ],
    );
  }

  if (!user?.isAdmin) {
    return (
      <View
        style={[
          styles.container,
          { backgroundColor: colors.background, alignItems: "center", justifyContent: "center" },
        ]}
      >
        <Feather name="shield-off" size={48} color={colors.mutedForeground} />
        <Text style={[styles.noAccessText, { color: colors.foreground }]}>Admin access only</Text>
      </View>
    );
  }

  const totalPending = (bookings ?? []).filter((b) => b.status === "pending").length;
  const totalOpenComplaints = (complaints ?? []).filter((c) => c.status === "open").length;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* ── Header ── */}
      <View style={[styles.header, { paddingTop: topPad + 10, backgroundColor: colors.secondary }]}>
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.headerTitle}>Admin Panel</Text>
            <Text style={styles.headerSub}>Full control · K&S Solar Energy</Text>
          </View>
          <View style={[styles.adminBadge, { backgroundColor: "#FFFFFF22" }]}>
            <Feather name="shield" size={14} color="#FFFFFF" />
            <Text style={styles.adminBadgeText}>ADMIN</Text>
          </View>
        </View>

        {/* Stats */}
        <View style={styles.statsRow}>
          <View style={[styles.statPill, { backgroundColor: "#FFFFFF18" }]}>
            <Text style={styles.statNum}>{bookings?.length ?? 0}</Text>
            <Text style={styles.statLabel}>Total Bookings</Text>
          </View>
          <View style={[styles.statPill, { backgroundColor: "#F59E0B33" }]}>
            <Text style={styles.statNum}>{totalPending}</Text>
            <Text style={styles.statLabel}>Pending</Text>
          </View>
          <View style={[styles.statPill, { backgroundColor: "#FFFFFF18" }]}>
            <Text style={styles.statNum}>{complaints?.length ?? 0}</Text>
            <Text style={styles.statLabel}>Complaints</Text>
          </View>
          <View style={[styles.statPill, { backgroundColor: "#EF444433" }]}>
            <Text style={styles.statNum}>{totalOpenComplaints}</Text>
            <Text style={styles.statLabel}>Open</Text>
          </View>
        </View>
      </View>

      {/* ── Tab Switcher ── */}
      <View style={[styles.segmentRow, { backgroundColor: colors.card, borderColor: colors.border }]}>
        {(["bookings", "complaints"] as const).map((t) => (
          <TouchableOpacity
            key={t}
            style={[styles.segBtn, tab === t && { backgroundColor: colors.secondary }]}
            onPress={() => {
              hapticSelection();
              setTab(t);
              setExpandedId(null);
            }}
          >
            <Feather
              name={t === "bookings" ? "list" : "alert-circle"}
              size={15}
              color={tab === t ? "#FFFFFF" : colors.mutedForeground}
            />
            <Text style={[styles.segBtnText, { color: tab === t ? "#FFFFFF" : colors.mutedForeground }]}>
              {t === "bookings"
                ? `Bookings${bookings ? ` (${bookings.length})` : ""}`
                : `Complaints${complaints ? ` (${complaints.length})` : ""}`}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* ── Status Filter Chips ── */}
      {tab === "bookings" ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
          style={{ maxHeight: 48 }}
        >
          {BOOKING_STATUSES.map((s) => {
            const active = bookingFilter === s;
            const color = s === "all" ? colors.secondary : BOOKING_STATUS_COLORS[s];
            const count = s === "all"
              ? (bookings?.length ?? 0)
              : (bookings ?? []).filter((b) => b.status === s).length;
            return (
              <TouchableOpacity
                key={s}
                style={[
                  styles.filterChip,
                  {
                    backgroundColor: active ? color : color + "18",
                    borderColor: active ? color : color + "44",
                  },
                ]}
                onPress={() => {
                  hapticSelection();
                  setBookingFilter(s);
                }}
              >
                <Text style={[styles.filterChipText, { color: active ? "#FFFFFF" : color }]}>
                  {s === "all" ? "All" : s.charAt(0).toUpperCase() + s.slice(1)} ({count})
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
          style={{ maxHeight: 48 }}
        >
          {COMPLAINT_STATUSES.map((s) => {
            const active = complaintFilter === s;
            const color = s === "all" ? colors.secondary : COMPLAINT_STATUS_COLORS[s];
            const count = s === "all"
              ? (complaints?.length ?? 0)
              : (complaints ?? []).filter((c) => c.status === s).length;
            const label =
              s === "all" ? "All" : s === "in_review" ? "In Review" : s.charAt(0).toUpperCase() + s.slice(1);
            return (
              <TouchableOpacity
                key={s}
                style={[
                  styles.filterChip,
                  {
                    backgroundColor: active ? color : color + "18",
                    borderColor: active ? color : color + "44",
                  },
                ]}
                onPress={() => {
                  hapticSelection();
                  setComplaintFilter(s);
                }}
              >
                <Text style={[styles.filterChipText, { color: active ? "#FFFFFF" : color }]}>
                  {label} ({count})
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}

      {/* ── Booking List ── */}
      {tab === "bookings" && (
        <FlatList
          data={filteredBookings}
          keyExtractor={(item) => item.id}
          contentContainerStyle={[styles.listContent, { paddingBottom: bottomPad + 100 }]}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refetchingBookings}
              onRefresh={refetchBookings}
              tintColor={colors.secondary}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Feather name="inbox" size={40} color={colors.mutedForeground} />
              <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>No bookings found</Text>
            </View>
          }
          renderItem={({ item }) => {
            const sc = BOOKING_STATUS_COLORS[item.status] ?? "#64748B";
            const isExpanded = expandedId === item.id;
            return (
              <View style={[styles.itemCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                {/* Card Header */}
                <TouchableOpacity
                  style={styles.cardHeader}
                  onPress={() => toggleExpand(item.id)}
                  activeOpacity={0.7}
                >
                  <View style={[styles.cardIconWrap, { backgroundColor: sc + "18" }]}>
                    <Feather name="droplet" size={18} color={sc} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.cardTitle, { color: colors.foreground }]}>{item.customerName}</Text>
                    <Text style={[styles.cardSub, { color: colors.mutedForeground }]}>
                      {item.city} · {item.panelCount} panels · {item.preferredDate}
                    </Text>
                  </View>
                  <View style={{ alignItems: "flex-end", gap: 6 }}>
                    <View style={[styles.statusBadge, { backgroundColor: sc + "18", borderColor: sc + "44" }]}>
                      <View style={[styles.statusDot, { backgroundColor: sc }]} />
                      <Text style={[styles.statusBadgeText, { color: sc }]}>
                        {item.status.charAt(0).toUpperCase() + item.status.slice(1)}
                      </Text>
                    </View>
                    <Feather
                      name={isExpanded ? "chevron-up" : "chevron-down"}
                      size={14}
                      color={colors.mutedForeground}
                    />
                  </View>
                </TouchableOpacity>

                {/* Expanded Details */}
                {isExpanded && (
                  <View style={[styles.expandedSection, { borderTopColor: colors.border }]}>
                    <Text style={[styles.sectionLabel, { color: colors.secondary }]}>Customer Details</Text>
                    <InfoRow icon="user" label="Full Name" value={item.customerName} colors={colors} />
                    <InfoRow icon="phone" label="Phone" value={item.phone} colors={colors} />
                    <InfoRow icon="map-pin" label="Address" value={item.address} colors={colors} />
                    <InfoRow icon="map" label="City" value={item.city} colors={colors} />

                    <Text style={[styles.sectionLabel, { color: colors.secondary, marginTop: 8 }]}>Service Details</Text>
                    <InfoRow icon="grid" label="Panel Count" value={`${item.panelCount} panels`} colors={colors} />
                    <InfoRow
                      icon="home"
                      label="Panel Type"
                      value={item.panelType.charAt(0).toUpperCase() + item.panelType.slice(1)}
                      colors={colors}
                    />
                    <InfoRow icon="calendar" label="Preferred Date" value={item.preferredDate} colors={colors} />
                    <InfoRow
                      icon="clock"
                      label="Preferred Time"
                      value={item.preferredTime.charAt(0).toUpperCase() + item.preferredTime.slice(1)}
                      colors={colors}
                    />
                    {item.notes ? (
                      <InfoRow icon="file-text" label="Notes" value={item.notes} colors={colors} />
                    ) : null}
                    <InfoRow icon="calendar" label="Booked On" value={formatDate(item.createdAt)} colors={colors} />
                  </View>
                )}

                {/* Quick Action Buttons */}
                <View style={[styles.actionRow, { borderTopColor: colors.border }]}>
                  {(["pending", "confirmed", "completed", "cancelled"] as const).map((s) => {
                    const c = BOOKING_STATUS_COLORS[s];
                    const isCurrent = item.status === s;
                    return (
                      <TouchableOpacity
                        key={s}
                        style={[
                          styles.actionBtn,
                          {
                            backgroundColor: isCurrent ? c : c + "18",
                            borderColor: isCurrent ? c : c + "44",
                          },
                        ]}
                        onPress={() => {
                          if (!isCurrent) confirmBookingStatus(item.id, s);
                        }}
                        disabled={isCurrent}
                      >
                        <Text style={[styles.actionBtnText, { color: isCurrent ? "#FFFFFF" : c }]}>
                          {s.charAt(0).toUpperCase() + s.slice(1)}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            );
          }}
        />
      )}

      {/* ── Complaint List ── */}
      {tab === "complaints" && (
        <FlatList
          data={filteredComplaints}
          keyExtractor={(item) => item.id}
          contentContainerStyle={[styles.listContent, { paddingBottom: bottomPad + 100 }]}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refetchingComplaints}
              onRefresh={refetchComplaints}
              tintColor={colors.secondary}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Feather name="check-circle" size={40} color={colors.mutedForeground} />
              <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>No complaints found</Text>
            </View>
          }
          renderItem={({ item }) => {
            const sc = COMPLAINT_STATUS_COLORS[item.status] ?? "#64748B";
            const isExpanded = expandedId === item.id;
            const statusLabel =
              item.status === "in_review"
                ? "In Review"
                : item.status.charAt(0).toUpperCase() + item.status.slice(1);

            return (
              <View style={[styles.itemCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                {/* Card Header */}
                <TouchableOpacity
                  style={styles.cardHeader}
                  onPress={() => toggleExpand(item.id)}
                  activeOpacity={0.7}
                >
                  <View style={[styles.cardIconWrap, { backgroundColor: sc + "18" }]}>
                    <Feather name="alert-circle" size={18} color={sc} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.cardTitle, { color: colors.foreground }]}>{item.subject}</Text>
                    <Text style={[styles.cardSub, { color: colors.mutedForeground }]}>
                      {item.customerName} · {formatDate(item.createdAt)}
                    </Text>
                  </View>
                  <View style={{ alignItems: "flex-end", gap: 6 }}>
                    <View style={[styles.statusBadge, { backgroundColor: sc + "18", borderColor: sc + "44" }]}>
                      <View style={[styles.statusDot, { backgroundColor: sc }]} />
                      <Text style={[styles.statusBadgeText, { color: sc }]}>{statusLabel}</Text>
                    </View>
                    <Feather
                      name={isExpanded ? "chevron-up" : "chevron-down"}
                      size={14}
                      color={colors.mutedForeground}
                    />
                  </View>
                </TouchableOpacity>

                {/* Expanded Details */}
                {isExpanded && (
                  <View style={[styles.expandedSection, { borderTopColor: colors.border }]}>
                    <Text style={[styles.sectionLabel, { color: colors.secondary }]}>Customer Details</Text>
                    <InfoRow icon="user" label="Full Name" value={item.customerName} colors={colors} />
                    <InfoRow icon="phone" label="Phone" value={item.phone} colors={colors} />
                    <InfoRow icon="map-pin" label="Address" value={item.address} colors={colors} />

                    <Text style={[styles.sectionLabel, { color: colors.secondary, marginTop: 8 }]}>Complaint Details</Text>
                    <InfoRow icon="zap" label="System Type" value={item.subject} colors={colors} />
                    <InfoRow icon="calendar" label="Submitted On" value={formatDate(item.createdAt)} colors={colors} />

                    {/* Full complaint message */}
                    <View style={[styles.messageBox, { backgroundColor: colors.muted, borderColor: colors.border }]}>
                      <Text style={[styles.messageLabel, { color: colors.mutedForeground }]}>
                        <Feather name="message-square" size={11} /> Complaint Message
                      </Text>
                      <Text style={[styles.messageText, { color: colors.foreground }]}>{item.message}</Text>
                    </View>
                  </View>
                )}

                {/* Quick Action Buttons */}
                <View style={[styles.actionRow, { borderTopColor: colors.border }]}>
                  {(
                    [
                      { v: "open", l: "Open" },
                      { v: "in_review", l: "In Review" },
                      { v: "resolved", l: "Resolved" },
                      { v: "closed", l: "Closed" },
                    ] as const
                  ).map((s) => {
                    const c = COMPLAINT_STATUS_COLORS[s.v];
                    const isCurrent = item.status === s.v;
                    return (
                      <TouchableOpacity
                        key={s.v}
                        style={[
                          styles.actionBtn,
                          {
                            backgroundColor: isCurrent ? c : c + "18",
                            borderColor: isCurrent ? c : c + "44",
                          },
                        ]}
                        onPress={() => {
                          if (!isCurrent) confirmComplaintStatus(item.id, s.v);
                        }}
                        disabled={isCurrent}
                      >
                        <Text style={[styles.actionBtnText, { color: isCurrent ? "#FFFFFF" : c }]}>{s.l}</Text>
                      </TouchableOpacity>
                    );
                  })}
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
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 12,
  },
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
  statPill: { flex: 1, borderRadius: 10, padding: 10, alignItems: "center" },
  statNum: { color: "#FFFFFF", fontSize: 20, fontFamily: "Inter_700Bold" },
  statLabel: { color: "#FFFFFFBB", fontSize: 10, fontFamily: "Inter_400Regular", textAlign: "center" },
  segmentRow: {
    flexDirection: "row",
    margin: 16,
    marginBottom: 8,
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
  filterRow: { paddingHorizontal: 16, gap: 8, alignItems: "center", paddingBottom: 10 },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
  },
  filterChipText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  listContent: { paddingHorizontal: 16, paddingTop: 10, gap: 12 },
  itemCard: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
  },
  cardIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  cardTitle: { fontSize: 15, fontFamily: "Inter_600SemiBold", marginBottom: 2 },
  cardSub: { fontSize: 12, fontFamily: "Inter_400Regular" },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 20,
    borderWidth: 1,
  },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusBadgeText: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  expandedSection: {
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 4,
    borderTopWidth: 1,
  },
  sectionLabel: {
    fontSize: 11,
    fontFamily: "Inter_700Bold",
    letterSpacing: 0.8,
    textTransform: "uppercase",
    marginBottom: 10,
  },
  messageBox: {
    borderRadius: 10,
    borderWidth: 1,
    padding: 12,
    marginBottom: 12,
    gap: 6,
  },
  messageLabel: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  messageText: { fontSize: 13, fontFamily: "Inter_400Regular", lineHeight: 20 },
  actionRow: {
    flexDirection: "row",
    gap: 6,
    padding: 10,
    borderTopWidth: 1,
  },
  actionBtn: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
  },
  actionBtnText: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  emptyState: { alignItems: "center", paddingTop: 60, gap: 10 },
  emptyText: { fontSize: 15, fontFamily: "Inter_400Regular" },
  noAccessText: { fontSize: 18, fontFamily: "Inter_600SemiBold", marginTop: 12 },
});
