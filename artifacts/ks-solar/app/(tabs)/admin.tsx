import { Feather } from "@expo/vector-icons";
import {
  getGetAdminConversationsQueryKey,
  getGetAdminUserMessagesQueryKey,
  useGetAdminConversations,
  useGetAdminUserMessages,
  useGetBookings,
  useGetComplaints,
  useGetSettings,
  useSendAdminReply,
  useUpdateBookingStatus,
  useUpdateComplaintStatus,
  useUpdateSetting,
} from "@workspace/api-client-react";
import * as Haptics from "expo-haptics";
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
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
type Tab = "bookings" | "complaints" | "chat" | "settings";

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

function formatTime(iso: string) {
  try {
    return new Date(iso).toLocaleTimeString("en-PK", { hour: "2-digit", minute: "2-digit" });
  } catch { return ""; }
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
  const threadRef = useRef<FlatList>(null);

  const [tab, setTab] = useState<Tab>("bookings");
  const [bookingFilter, setBookingFilter] = useState<BookingFilter>("all");
  const [complaintFilter, setComplaintFilter] = useState<ComplaintFilter>("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // Chat state
  const [selectedChatUser, setSelectedChatUser] = useState<{ userId: string; userName: string } | null>(null);
  const [replyText, setReplyText] = useState("");

  // Settings state
  const [bookingWA, setBookingWA] = useState("");
  const [complaintWA, setComplaintWA] = useState("");
  const [installationWA, setInstallationWA] = useState("");
  const [savingBookingWA, setSavingBookingWA] = useState(false);
  const [savingComplaintWA, setSavingComplaintWA] = useState(false);
  const [savingInstallationWA, setSavingInstallationWA] = useState(false);

  // Data hooks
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

  const { data: conversations, refetch: refetchConversations } = useGetAdminConversations({
    query: {
      queryKey: getGetAdminConversationsQueryKey(),
      enabled: tab === "chat" && !selectedChatUser,
      refetchInterval: 5000,
    },
  });

  const chatUserId = selectedChatUser?.userId ?? "";
  const { data: threadMessages, refetch: refetchThread } = useGetAdminUserMessages(
    chatUserId,
    {
      query: {
        queryKey: getGetAdminUserMessagesQueryKey(chatUserId),
        enabled: tab === "chat" && !!selectedChatUser,
        refetchInterval: 5000,
      },
    },
  );

  const { data: settingsData, refetch: refetchSettings } = useGetSettings();

  // Mutations
  const { mutate: updateBookingStatus } = useUpdateBookingStatus({
    mutation: {
      onSuccess: () => { hapticNotify(Haptics.NotificationFeedbackType.Success); refetchBookings(); },
      onError: () => Alert.alert("Error", "Could not update booking status"),
    },
  });

  const { mutate: updateComplaintStatus } = useUpdateComplaintStatus({
    mutation: {
      onSuccess: () => { hapticNotify(Haptics.NotificationFeedbackType.Success); refetchComplaints(); },
      onError: () => Alert.alert("Error", "Could not update complaint status"),
    },
  });

  const { mutate: sendAdminReply, isPending: sendingReply } = useSendAdminReply({
    mutation: {
      onSuccess: () => {
        hapticSelection();
        setReplyText("");
        refetchThread();
        setTimeout(() => threadRef.current?.scrollToEnd({ animated: true }), 200);
      },
      onError: () => Alert.alert("Error", "Could not send reply"),
    },
  });

  const { mutate: updateSetting } = useUpdateSetting({
    mutation: {
      onSuccess: () => {
        hapticNotify(Haptics.NotificationFeedbackType.Success);
        setSavingBookingWA(false);
        setSavingComplaintWA(false);
        refetchSettings();
      },
      onError: () => {
        setSavingBookingWA(false);
        setSavingComplaintWA(false);
        Alert.alert("Error", "Could not update setting");
      },
    },
  });

  // Sync settings into local state once loaded
  useEffect(() => {
    if (settingsData) {
      setBookingWA(settingsData.find((s) => s.key === "whatsapp_booking")?.value ?? "");
      setComplaintWA(settingsData.find((s) => s.key === "whatsapp_complaint")?.value ?? "");
      setInstallationWA(settingsData.find((s) => s.key === "whatsapp_installation")?.value ?? "");
    }
  }, [settingsData]);

  // Auto-scroll thread to bottom when messages load
  useEffect(() => {
    if (threadMessages && threadMessages.length > 0) {
      setTimeout(() => threadRef.current?.scrollToEnd({ animated: false }), 150);
    }
  }, [threadMessages?.length]);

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
    Alert.alert("Change Status", `Set to "${status}"?`, [
      { text: "Cancel", style: "cancel" },
      { text: "Confirm", onPress: () => updateBookingStatus({ id, data: { status } }) },
    ]);
  }

  function confirmComplaintStatus(id: string, status: string) {
    Alert.alert("Change Status", `Set to "${status === "in_review" ? "In Review" : status}"?`, [
      { text: "Cancel", style: "cancel" },
      { text: "Confirm", onPress: () => updateComplaintStatus({ id, data: { status } }) },
    ]);
  }

  if (!user?.isAdmin) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background, alignItems: "center", justifyContent: "center" }]}>
        <Feather name="shield-off" size={48} color={colors.mutedForeground} />
        <Text style={[styles.noAccessText, { color: colors.foreground }]}>Admin access only</Text>
      </View>
    );
  }

  const totalPending = (bookings ?? []).filter((b) => b.status === "pending").length;
  const totalOpenComplaints = (complaints ?? []).filter((c) => c.status === "open").length;
  const totalUnreadChats = (conversations ?? []).reduce((acc, c) => acc + c.unreadCount, 0);

  const TAB_CONFIG: { id: Tab; icon: keyof typeof Feather.glyphMap; label: string; badge?: number }[] = [
    { id: "bookings", icon: "list", label: `Bookings${bookings ? ` (${bookings.length})` : ""}` },
    { id: "complaints", icon: "alert-circle", label: `Complaints${complaints ? ` (${complaints.length})` : ""}` },
    { id: "chat", icon: "message-circle", label: "Chat", badge: totalUnreadChats },
    { id: "settings", icon: "settings", label: "Settings" },
  ];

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
        <View style={styles.statsRow}>
          <View style={[styles.statPill, { backgroundColor: "#FFFFFF18" }]}>
            <Text style={styles.statNum}>{bookings?.length ?? 0}</Text>
            <Text style={styles.statLabel}>Bookings</Text>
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
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={[styles.tabScrollWrap, { backgroundColor: colors.card, borderBottomColor: colors.border }]}
        contentContainerStyle={styles.tabScrollContent}
      >
        {TAB_CONFIG.map((t) => {
          const active = tab === t.id;
          return (
            <TouchableOpacity
              key={t.id}
              style={[styles.tabBtn, active && { borderBottomColor: colors.secondary }]}
              onPress={() => { hapticSelection(); setTab(t.id); setExpandedId(null); }}
            >
              <View style={{ position: "relative" }}>
                <Feather name={t.icon} size={15} color={active ? colors.secondary : colors.mutedForeground} />
                {t.badge && t.badge > 0 ? (
                  <View style={[styles.tabBadge, { backgroundColor: "#EF4444" }]}>
                    <Text style={styles.tabBadgeText}>{t.badge > 9 ? "9+" : t.badge}</Text>
                  </View>
                ) : null}
              </View>
              <Text style={[styles.tabBtnText, { color: active ? colors.secondary : colors.mutedForeground }]}>
                {t.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* ── Booking Filter + List ── */}
      {tab === "bookings" && (
        <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow} style={{ maxHeight: 48 }}>
            {BOOKING_STATUSES.map((s) => {
              const active = bookingFilter === s;
              const color = s === "all" ? colors.secondary : BOOKING_STATUS_COLORS[s];
              const count = s === "all" ? (bookings?.length ?? 0) : (bookings ?? []).filter((b) => b.status === s).length;
              return (
                <TouchableOpacity key={s} style={[styles.filterChip, { backgroundColor: active ? color : color + "18", borderColor: active ? color : color + "44" }]} onPress={() => { hapticSelection(); setBookingFilter(s); }}>
                  <Text style={[styles.filterChipText, { color: active ? "#FFFFFF" : color }]}>
                    {s === "all" ? "All" : s.charAt(0).toUpperCase() + s.slice(1)} ({count})
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
          <FlatList
            data={filteredBookings}
            keyExtractor={(item) => item.id}
            contentContainerStyle={[styles.listContent, { paddingBottom: bottomPad + 100 }]}
            showsVerticalScrollIndicator={false}
            refreshControl={<RefreshControl refreshing={refetchingBookings} onRefresh={refetchBookings} tintColor={colors.secondary} />}
            ListEmptyComponent={<View style={styles.emptyState}><Feather name="inbox" size={40} color={colors.mutedForeground} /><Text style={[styles.emptyText, { color: colors.mutedForeground }]}>No bookings found</Text></View>}
            renderItem={({ item }) => {
              const sc = BOOKING_STATUS_COLORS[item.status] ?? "#64748B";
              const isExpanded = expandedId === item.id;
              return (
                <View style={[styles.itemCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                  <TouchableOpacity style={styles.cardHeader} onPress={() => toggleExpand(item.id)} activeOpacity={0.7}>
                    <View style={[styles.cardIconWrap, { backgroundColor: sc + "18" }]}>
                      <Feather name="droplet" size={18} color={sc} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.cardTitle, { color: colors.foreground }]}>{item.customerName}</Text>
                      <Text style={[styles.cardSub, { color: colors.mutedForeground }]}>{item.city} · {item.panelCount} panels · {item.preferredDate}</Text>
                    </View>
                    <View style={{ alignItems: "flex-end", gap: 6 }}>
                      <View style={[styles.statusBadge, { backgroundColor: sc + "18", borderColor: sc + "44" }]}>
                        <View style={[styles.statusDot, { backgroundColor: sc }]} />
                        <Text style={[styles.statusBadgeText, { color: sc }]}>{item.status.charAt(0).toUpperCase() + item.status.slice(1)}</Text>
                      </View>
                      <Feather name={isExpanded ? "chevron-up" : "chevron-down"} size={14} color={colors.mutedForeground} />
                    </View>
                  </TouchableOpacity>
                  {isExpanded && (
                    <View style={[styles.expandedSection, { borderTopColor: colors.border }]}>
                      <Text style={[styles.sectionLabel, { color: colors.secondary }]}>Customer Details</Text>
                      <InfoRow icon="user" label="Full Name" value={item.customerName} colors={colors} />
                      <InfoRow icon="phone" label="Phone" value={item.phone} colors={colors} />
                      <InfoRow icon="map-pin" label="Address" value={item.address} colors={colors} />
                      <InfoRow icon="map" label="City" value={item.city} colors={colors} />
                      <Text style={[styles.sectionLabel, { color: colors.secondary, marginTop: 8 }]}>Service Details</Text>
                      <InfoRow icon="grid" label="Panel Count" value={`${item.panelCount} panels`} colors={colors} />
                      <InfoRow icon="home" label="Panel Type" value={item.panelType.charAt(0).toUpperCase() + item.panelType.slice(1)} colors={colors} />
                      <InfoRow icon="calendar" label="Preferred Date" value={item.preferredDate} colors={colors} />
                      <InfoRow icon="clock" label="Preferred Time" value={item.preferredTime.charAt(0).toUpperCase() + item.preferredTime.slice(1)} colors={colors} />
                      {item.notes ? <InfoRow icon="file-text" label="Notes" value={item.notes} colors={colors} /> : null}
                      <InfoRow icon="calendar" label="Booked On" value={formatDate(item.createdAt)} colors={colors} />
                    </View>
                  )}
                  <View style={[styles.actionRow, { borderTopColor: colors.border }]}>
                    {(["pending", "confirmed", "completed", "cancelled"] as const).map((s) => {
                      const c = BOOKING_STATUS_COLORS[s];
                      const isCurrent = item.status === s;
                      return (
                        <TouchableOpacity key={s} style={[styles.actionBtn, { backgroundColor: isCurrent ? c : c + "18", borderColor: isCurrent ? c : c + "44" }]} onPress={() => { if (!isCurrent) confirmBookingStatus(item.id, s); }} disabled={isCurrent}>
                          <Text style={[styles.actionBtnText, { color: isCurrent ? "#FFFFFF" : c }]}>{s.charAt(0).toUpperCase() + s.slice(1)}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              );
            }}
          />
        </>
      )}

      {/* ── Complaint Filter + List ── */}
      {tab === "complaints" && (
        <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow} style={{ maxHeight: 48 }}>
            {COMPLAINT_STATUSES.map((s) => {
              const active = complaintFilter === s;
              const color = s === "all" ? colors.secondary : COMPLAINT_STATUS_COLORS[s];
              const count = s === "all" ? (complaints?.length ?? 0) : (complaints ?? []).filter((c) => c.status === s).length;
              const label = s === "all" ? "All" : s === "in_review" ? "In Review" : s.charAt(0).toUpperCase() + s.slice(1);
              return (
                <TouchableOpacity key={s} style={[styles.filterChip, { backgroundColor: active ? color : color + "18", borderColor: active ? color : color + "44" }]} onPress={() => { hapticSelection(); setComplaintFilter(s); }}>
                  <Text style={[styles.filterChipText, { color: active ? "#FFFFFF" : color }]}>{label} ({count})</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
          <FlatList
            data={filteredComplaints}
            keyExtractor={(item) => item.id}
            contentContainerStyle={[styles.listContent, { paddingBottom: bottomPad + 100 }]}
            showsVerticalScrollIndicator={false}
            refreshControl={<RefreshControl refreshing={refetchingComplaints} onRefresh={refetchComplaints} tintColor={colors.secondary} />}
            ListEmptyComponent={<View style={styles.emptyState}><Feather name="check-circle" size={40} color={colors.mutedForeground} /><Text style={[styles.emptyText, { color: colors.mutedForeground }]}>No complaints found</Text></View>}
            renderItem={({ item }) => {
              const sc = COMPLAINT_STATUS_COLORS[item.status] ?? "#64748B";
              const isExpanded = expandedId === item.id;
              const statusLabel = item.status === "in_review" ? "In Review" : item.status.charAt(0).toUpperCase() + item.status.slice(1);
              return (
                <View style={[styles.itemCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                  <TouchableOpacity style={styles.cardHeader} onPress={() => toggleExpand(item.id)} activeOpacity={0.7}>
                    <View style={[styles.cardIconWrap, { backgroundColor: sc + "18" }]}>
                      <Feather name="alert-circle" size={18} color={sc} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.cardTitle, { color: colors.foreground }]}>{item.subject}</Text>
                      <Text style={[styles.cardSub, { color: colors.mutedForeground }]}>{item.customerName} · {formatDate(item.createdAt)}</Text>
                    </View>
                    <View style={{ alignItems: "flex-end", gap: 6 }}>
                      <View style={[styles.statusBadge, { backgroundColor: sc + "18", borderColor: sc + "44" }]}>
                        <View style={[styles.statusDot, { backgroundColor: sc }]} />
                        <Text style={[styles.statusBadgeText, { color: sc }]}>{statusLabel}</Text>
                      </View>
                      <Feather name={isExpanded ? "chevron-up" : "chevron-down"} size={14} color={colors.mutedForeground} />
                    </View>
                  </TouchableOpacity>
                  {isExpanded && (
                    <View style={[styles.expandedSection, { borderTopColor: colors.border }]}>
                      <Text style={[styles.sectionLabel, { color: colors.secondary }]}>Customer Details</Text>
                      <InfoRow icon="user" label="Full Name" value={item.customerName} colors={colors} />
                      <InfoRow icon="phone" label="Phone" value={item.phone} colors={colors} />
                      <InfoRow icon="map-pin" label="Address" value={item.address} colors={colors} />
                      <Text style={[styles.sectionLabel, { color: colors.secondary, marginTop: 8 }]}>Complaint Details</Text>
                      <InfoRow icon="zap" label="System Type" value={item.subject} colors={colors} />
                      <InfoRow icon="calendar" label="Submitted On" value={formatDate(item.createdAt)} colors={colors} />
                      <View style={[styles.messageBox, { backgroundColor: colors.muted, borderColor: colors.border }]}>
                        <Text style={[styles.messageLabel, { color: colors.mutedForeground }]}>Complaint Message</Text>
                        <Text style={[styles.messageText, { color: colors.foreground }]}>{item.message}</Text>
                      </View>
                    </View>
                  )}
                  <View style={[styles.actionRow, { borderTopColor: colors.border }]}>
                    {([{ v: "open", l: "Open" }, { v: "in_review", l: "In Review" }, { v: "resolved", l: "Resolved" }, { v: "closed", l: "Closed" }] as const).map((s) => {
                      const c = COMPLAINT_STATUS_COLORS[s.v];
                      const isCurrent = item.status === s.v;
                      return (
                        <TouchableOpacity key={s.v} style={[styles.actionBtn, { backgroundColor: isCurrent ? c : c + "18", borderColor: isCurrent ? c : c + "44" }]} onPress={() => { if (!isCurrent) confirmComplaintStatus(item.id, s.v); }} disabled={isCurrent}>
                          <Text style={[styles.actionBtnText, { color: isCurrent ? "#FFFFFF" : c }]}>{s.l}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              );
            }}
          />
        </>
      )}

      {/* ── Chat Tab ── */}
      {tab === "chat" && !selectedChatUser && (
        <FlatList
          data={conversations ?? []}
          keyExtractor={(item) => item.userId}
          contentContainerStyle={[styles.listContent, { paddingBottom: bottomPad + 80 }]}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={false} onRefresh={refetchConversations} tintColor={colors.secondary} />}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Feather name="message-circle" size={40} color={colors.mutedForeground} />
              <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>No chat conversations yet</Text>
            </View>
          }
          renderItem={({ item }) => (
            <TouchableOpacity
              style={[styles.chatConvoCard, { backgroundColor: colors.card, borderColor: colors.border }]}
              onPress={() => { hapticSelection(); setSelectedChatUser({ userId: item.userId, userName: item.userName ?? "Customer" }); }}
              activeOpacity={0.8}
            >
              <View style={[styles.chatAvatar, { backgroundColor: colors.secondary + "22" }]}>
                <Feather name="user" size={18} color={colors.secondary} />
              </View>
              <View style={{ flex: 1, gap: 3 }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                  <Text style={[styles.chatConvoName, { color: colors.foreground }]}>{item.userName ?? "Customer"}</Text>
                  <Text style={[styles.chatConvoTime, { color: colors.mutedForeground }]}>{formatTime(item.lastAt)}</Text>
                </View>
                <Text style={[styles.chatConvoPreview, { color: colors.mutedForeground }]} numberOfLines={1}>{item.lastMessage}</Text>
              </View>
              {item.unreadCount > 0 && (
                <View style={[styles.unreadBadge, { backgroundColor: "#EF4444" }]}>
                  <Text style={styles.unreadBadgeText}>{item.unreadCount > 9 ? "9+" : item.unreadCount}</Text>
                </View>
              )}
              <Feather name="chevron-right" size={16} color={colors.mutedForeground} />
            </TouchableOpacity>
          )}
        />
      )}

      {/* ── Chat Thread View ── */}
      {tab === "chat" && !!selectedChatUser && (
        <View style={{ flex: 1 }}>
          {/* Thread header */}
          <View style={[styles.threadHeader, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
            <TouchableOpacity style={styles.backBtn} onPress={() => { setSelectedChatUser(null); refetchConversations(); }}>
              <Feather name="arrow-left" size={20} color={colors.foreground} />
            </TouchableOpacity>
            <View style={[styles.chatAvatar, { backgroundColor: colors.secondary + "22" }]}>
              <Feather name="user" size={14} color={colors.secondary} />
            </View>
            <Text style={[styles.threadTitle, { color: colors.foreground }]}>{selectedChatUser.userName ?? "Customer"}</Text>
          </View>

          <FlatList
            ref={threadRef}
            data={threadMessages ?? []}
            keyExtractor={(item) => item.id}
            contentContainerStyle={[styles.chatList, { paddingBottom: 12 }]}
            showsVerticalScrollIndicator={false}
            renderItem={({ item }) => {
              const isAdmin = item.isAdminSender;
              return (
                <View style={[styles.bubbleRow, isAdmin ? styles.bubbleRight : styles.bubbleLeft]}>
                  <View style={[styles.bubble, isAdmin ? [styles.bubbleAdminShape, { backgroundColor: colors.secondary }] : [styles.bubbleCustShape, { backgroundColor: colors.card, borderColor: colors.border }]]}>
                    <Text style={[styles.bubbleText, { color: isAdmin ? "#FFFFFF" : colors.foreground }]}>{item.message}</Text>
                    <Text style={[styles.bubbleTime, { color: isAdmin ? "#FFFFFFAA" : colors.mutedForeground }]}>{formatTime(item.createdAt)}</Text>
                  </View>
                </View>
              );
            }}
          />

          <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined}>
            <View style={[styles.replyBar, { backgroundColor: colors.card, borderTopColor: colors.border, paddingBottom: bottomPad + 8 }]}>
              <TextInput
                style={[styles.replyInput, { backgroundColor: colors.muted, color: colors.foreground, borderColor: colors.border }]}
                value={replyText}
                onChangeText={setReplyText}
                placeholder="Reply to customer..."
                placeholderTextColor={colors.mutedForeground}
                multiline
                maxLength={500}
              />
              <TouchableOpacity
                style={[styles.replySendBtn, { backgroundColor: replyText.trim() ? colors.secondary : colors.muted }]}
                onPress={() => {
                  if (!replyText.trim() || !selectedChatUser) return;
                  sendAdminReply({ userId: selectedChatUser.userId, data: { message: replyText.trim() } });
                }}
                disabled={!replyText.trim() || sendingReply}
                activeOpacity={0.8}
              >
                {sendingReply ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Feather name="send" size={16} color={replyText.trim() ? "#FFFFFF" : colors.mutedForeground} />
                )}
              </TouchableOpacity>
            </View>
          </KeyboardAvoidingView>
        </View>
      )}

      {/* ── Settings Tab ── */}
      {tab === "settings" && (
        <ScrollView contentContainerStyle={[styles.settingsContent, { paddingBottom: bottomPad + 40 }]} showsVerticalScrollIndicator={false}>
          <Text style={[styles.settingsSection, { color: colors.secondary }]}>WhatsApp Contact Numbers</Text>
          <Text style={[styles.settingsHint, { color: colors.mutedForeground }]}>
            These numbers open in WhatsApp when customers tap the follow-up button after submitting a booking or complaint.
            Use international format without + (e.g. 923001234567).
          </Text>

          {/* Booking WhatsApp */}
          <View style={[styles.settingCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={[styles.settingIconWrap, { backgroundColor: "#25D36622" }]}>
              <Feather name="calendar" size={18} color="#25D366" />
            </View>
            <View style={{ flex: 1, gap: 10 }}>
              <Text style={[styles.settingLabel, { color: colors.foreground }]}>Booking WhatsApp Number</Text>
              <TextInput
                style={[styles.settingInput, { backgroundColor: colors.muted, color: colors.foreground, borderColor: colors.border }]}
                value={bookingWA}
                onChangeText={setBookingWA}
                placeholder="e.g. 923001234567"
                placeholderTextColor={colors.mutedForeground}
                keyboardType="phone-pad"
                maxLength={20}
              />
              <TouchableOpacity
                style={[styles.saveBtn, { backgroundColor: "#25D366" }]}
                onPress={() => {
                  setSavingBookingWA(true);
                  updateSetting({ key: "whatsapp_booking", data: { value: bookingWA.trim() } });
                }}
                disabled={savingBookingWA}
                activeOpacity={0.85}
              >
                {savingBookingWA ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Feather name="save" size={15} color="#FFFFFF" />
                    <Text style={styles.saveBtnText}>Save Booking Number</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>

          {/* Complaint WhatsApp */}
          <View style={[styles.settingCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={[styles.settingIconWrap, { backgroundColor: "#25D36622" }]}>
              <Feather name="alert-circle" size={18} color="#25D366" />
            </View>
            <View style={{ flex: 1, gap: 10 }}>
              <Text style={[styles.settingLabel, { color: colors.foreground }]}>Complaint WhatsApp Number</Text>
              <TextInput
                style={[styles.settingInput, { backgroundColor: colors.muted, color: colors.foreground, borderColor: colors.border }]}
                value={complaintWA}
                onChangeText={setComplaintWA}
                placeholder="e.g. 923001234567"
                placeholderTextColor={colors.mutedForeground}
                keyboardType="phone-pad"
                maxLength={20}
              />
              <TouchableOpacity
                style={[styles.saveBtn, { backgroundColor: "#25D366" }]}
                onPress={() => {
                  setSavingComplaintWA(true);
                  updateSetting({ key: "whatsapp_complaint", data: { value: complaintWA.trim() } });
                }}
                disabled={savingComplaintWA}
                activeOpacity={0.85}
              >
                {savingComplaintWA ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Feather name="save" size={15} color="#FFFFFF" />
                    <Text style={styles.saveBtnText}>Save Complaint Number</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>

          {/* Installation WhatsApp */}
          <View style={[styles.settingCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={[styles.settingIconWrap, { backgroundColor: "#25D36622" }]}>
              <Feather name="tool" size={18} color="#25D366" />
            </View>
            <View style={{ flex: 1, gap: 10 }}>
              <Text style={[styles.settingLabel, { color: colors.foreground }]}>Installation WhatsApp Number</Text>
              <TextInput
                style={[styles.settingInput, { backgroundColor: colors.muted, color: colors.foreground, borderColor: colors.border }]}
                value={installationWA}
                onChangeText={setInstallationWA}
                placeholder="e.g. 923001234567"
                placeholderTextColor={colors.mutedForeground}
                keyboardType="phone-pad"
                maxLength={20}
              />
              <TouchableOpacity
                style={[styles.saveBtn, { backgroundColor: "#25D366" }]}
                onPress={() => {
                  setSavingInstallationWA(true);
                  updateSetting({ key: "whatsapp_installation", data: { value: installationWA.trim() } });
                }}
                disabled={savingInstallationWA}
                activeOpacity={0.85}
              >
                {savingInstallationWA ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Feather name="save" size={15} color="#FFFFFF" />
                    <Text style={styles.saveBtnText}>Save Installation Number</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 20, paddingBottom: 16 },
  headerRow: {
    flexDirection: "row", justifyContent: "space-between",
    alignItems: "flex-start", marginBottom: 12,
  },
  headerTitle: { color: "#FFFFFF", fontSize: 24, fontFamily: "Inter_700Bold", marginBottom: 2 },
  headerSub: { color: "#FFFFFFCC", fontSize: 13, fontFamily: "Inter_400Regular" },
  adminBadge: {
    flexDirection: "row", alignItems: "center", gap: 4,
    paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20,
  },
  adminBadgeText: { color: "#FFFFFF", fontSize: 11, fontFamily: "Inter_700Bold" },
  statsRow: { flexDirection: "row", gap: 8 },
  statPill: { flex: 1, borderRadius: 10, padding: 10, alignItems: "center" },
  statNum: { color: "#FFFFFF", fontSize: 20, fontFamily: "Inter_700Bold" },
  statLabel: { color: "#FFFFFFBB", fontSize: 10, fontFamily: "Inter_400Regular", textAlign: "center" },
  tabScrollWrap: { borderBottomWidth: 1, maxHeight: 48 },
  tabScrollContent: { paddingHorizontal: 8, alignItems: "center", gap: 0 },
  tabBtn: {
    flexDirection: "row", alignItems: "center", gap: 6,
    paddingHorizontal: 14, paddingVertical: 12,
    borderBottomWidth: 2, borderBottomColor: "transparent",
  },
  tabBtnText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  tabBadge: {
    position: "absolute", top: -4, right: -6,
    minWidth: 14, height: 14, borderRadius: 7,
    alignItems: "center", justifyContent: "center",
    paddingHorizontal: 2,
  },
  tabBadgeText: { color: "#FFFFFF", fontSize: 9, fontFamily: "Inter_700Bold" },
  filterRow: { paddingHorizontal: 16, gap: 8, alignItems: "center", paddingBottom: 10 },
  filterChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, borderWidth: 1 },
  filterChipText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  listContent: { paddingHorizontal: 16, paddingTop: 10, gap: 12 },
  itemCard: {
    borderRadius: 16, borderWidth: 1, overflow: "hidden",
    shadowColor: "#000", shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05, shadowRadius: 8, elevation: 3,
  },
  cardHeader: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14 },
  cardIconWrap: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  cardTitle: { fontSize: 15, fontFamily: "Inter_600SemiBold", marginBottom: 2 },
  cardSub: { fontSize: 12, fontFamily: "Inter_400Regular" },
  statusBadge: {
    flexDirection: "row", alignItems: "center", gap: 4,
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20, borderWidth: 1,
  },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusBadgeText: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  expandedSection: { paddingHorizontal: 14, paddingTop: 12, paddingBottom: 4, borderTopWidth: 1 },
  sectionLabel: {
    fontSize: 11, fontFamily: "Inter_700Bold",
    letterSpacing: 0.8, textTransform: "uppercase", marginBottom: 10,
  },
  messageBox: { borderRadius: 10, borderWidth: 1, padding: 12, marginBottom: 12, gap: 6 },
  messageLabel: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  messageText: { fontSize: 13, fontFamily: "Inter_400Regular", lineHeight: 20 },
  actionRow: { flexDirection: "row", gap: 6, padding: 10, borderTopWidth: 1 },
  actionBtn: { flex: 1, alignItems: "center", paddingVertical: 7, borderRadius: 8, borderWidth: 1 },
  actionBtnText: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  emptyState: { alignItems: "center", paddingTop: 60, gap: 10 },
  emptyText: { fontSize: 15, fontFamily: "Inter_400Regular" },
  noAccessText: { fontSize: 18, fontFamily: "Inter_600SemiBold", marginTop: 12 },
  // Chat - Conversation list
  chatConvoCard: {
    flexDirection: "row", alignItems: "center", gap: 12,
    padding: 14, borderRadius: 14, borderWidth: 1,
    shadowColor: "#000", shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04, shadowRadius: 4, elevation: 2,
  },
  chatAvatar: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  chatConvoName: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
  chatConvoTime: { fontSize: 11, fontFamily: "Inter_400Regular" },
  chatConvoPreview: { fontSize: 13, fontFamily: "Inter_400Regular" },
  unreadBadge: {
    minWidth: 20, height: 20, borderRadius: 10,
    alignItems: "center", justifyContent: "center", paddingHorizontal: 4,
  },
  unreadBadgeText: { color: "#FFFFFF", fontSize: 11, fontFamily: "Inter_700Bold" },
  // Chat - Thread
  threadHeader: {
    flexDirection: "row", alignItems: "center", gap: 10,
    padding: 14, borderBottomWidth: 1,
  },
  backBtn: { padding: 4 },
  threadTitle: { fontSize: 16, fontFamily: "Inter_600SemiBold", flex: 1 },
  chatList: { padding: 12, gap: 6 },
  bubbleRow: { flexDirection: "row", marginBottom: 2 },
  bubbleLeft: { justifyContent: "flex-start" },
  bubbleRight: { justifyContent: "flex-end" },
  bubble: { maxWidth: "75%", padding: 10, gap: 3 },
  bubbleAdminShape: { borderRadius: 16, borderBottomRightRadius: 4 },
  bubbleCustShape: { borderRadius: 16, borderBottomLeftRadius: 4, borderWidth: 1 },
  bubbleText: { fontSize: 14, fontFamily: "Inter_400Regular", lineHeight: 20 },
  bubbleTime: { fontSize: 10, fontFamily: "Inter_400Regular", alignSelf: "flex-end" },
  replyBar: {
    flexDirection: "row", alignItems: "flex-end", gap: 10,
    paddingHorizontal: 12, paddingTop: 10, borderTopWidth: 1,
  },
  replyInput: {
    flex: 1, borderRadius: 20, borderWidth: 1,
    paddingHorizontal: 14, paddingVertical: 10,
    fontSize: 14, fontFamily: "Inter_400Regular", maxHeight: 100,
  },
  replySendBtn: {
    width: 40, height: 40, borderRadius: 20,
    alignItems: "center", justifyContent: "center",
  },
  // Settings
  settingsContent: { padding: 16, gap: 12 },
  settingsSection: {
    fontSize: 12, fontFamily: "Inter_700Bold",
    letterSpacing: 1, textTransform: "uppercase", marginTop: 8,
  },
  settingsHint: {
    fontSize: 13, fontFamily: "Inter_400Regular", lineHeight: 20, marginBottom: 4,
  },
  settingCard: {
    flexDirection: "row", gap: 14, borderRadius: 16, borderWidth: 1,
    padding: 16, shadowColor: "#000", shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05, shadowRadius: 8, elevation: 2,
  },
  settingIconWrap: {
    width: 40, height: 40, borderRadius: 12,
    alignItems: "center", justifyContent: "center", marginTop: 2,
  },
  settingLabel: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  settingInput: {
    borderRadius: 10, borderWidth: 1,
    paddingHorizontal: 12, paddingVertical: 10,
    fontSize: 14, fontFamily: "Inter_400Regular",
  },
  saveBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 8, paddingVertical: 12, borderRadius: 12,
  },
  saveBtnText: { color: "#FFFFFF", fontSize: 14, fontFamily: "Inter_700Bold" },
});
