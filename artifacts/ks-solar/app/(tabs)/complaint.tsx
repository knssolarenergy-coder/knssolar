import { Feather } from "@expo/vector-icons";
import { useCreateComplaint, useGetComplaints } from "@workspace/api-client-react";
import * as Haptics from "expo-haptics";
import React, { useState } from "react";
import {
  Alert,
  FlatList,
  Platform,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColors } from "@/hooks/useColors";

const hapticNotify = (type: Haptics.NotificationFeedbackType) => { if (Platform.OS !== "web") Haptics.notificationAsync(type); };

const STATUS_COLORS: Record<string, string> = {
  open: "#F59E0B",
  in_review: "#3B82F6",
  resolved: "#10B981",
  closed: "#64748B",
};

const STATUS_LABELS: Record<string, string> = {
  open: "Open",
  in_review: "In Review",
  resolved: "Resolved",
  closed: "Closed",
};

export default function ComplaintScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  const [view, setView] = useState<"form" | "list">("form");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");

  const { data: complaints, isLoading, refetch, isRefetching } = useGetComplaints();

  const { mutate: submitComplaint, isPending } = useCreateComplaint({
    mutation: {
      onSuccess: () => {
        hapticNotify(Haptics.NotificationFeedbackType.Success);
        setSubject("");
        setMessage("");
        setView("list");
        refetch();
      },
      onError: (err: any) => {
        hapticNotify(Haptics.NotificationFeedbackType.Error);
        Alert.alert("Error", err?.message ?? "Could not submit complaint");
      },
    },
  });

  function handleSubmit() {
    if (!subject.trim() || !message.trim()) {
      Alert.alert("Error", "Please enter subject and message");
      return;
    }
    submitComplaint({ data: { subject: subject.trim(), message: message.trim() } });
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 10, backgroundColor: colors.destructive }]}>
        <Text style={styles.headerTitle}>Complaints</Text>
        <Text style={styles.headerSub}>Submit or track your complaints</Text>
      </View>

      <View style={[styles.segmentRow, { backgroundColor: colors.card, borderColor: colors.border }]}>
        {(["form", "list"] as const).map((tab) => (
          <TouchableOpacity
            key={tab}
            style={[
              styles.segBtn,
              view === tab && { backgroundColor: colors.destructive },
            ]}
            onPress={() => setView(tab)}
          >
            <Feather
              name={tab === "form" ? "edit-3" : "list"}
              size={15}
              color={view === tab ? "#FFFFFF" : colors.mutedForeground}
            />
            <Text style={[styles.segBtnText, { color: view === tab ? "#FFFFFF" : colors.mutedForeground }]}>
              {tab === "form" ? "New Complaint" : "My Complaints"}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {view === "form" ? (
        <KeyboardAwareScrollView
          contentContainerStyle={[styles.formContent, { paddingBottom: bottomPad + 100 }]}
          bottomOffset={20}
          keyboardShouldPersistTaps="handled"
        >
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={[styles.warningBox, { backgroundColor: colors.destructive + "12" }]}>
              <Feather name="alert-triangle" size={16} color={colors.destructive} />
              <Text style={[styles.warningText, { color: colors.destructive }]}>
                Please describe your issue clearly so we can help you faster.
              </Text>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: colors.foreground }]}>Subject</Text>
              <View style={[styles.inputRow, { backgroundColor: colors.muted, borderColor: colors.border }]}>
                <Feather name="tag" size={16} color={colors.mutedForeground} />
                <TextInput
                  style={[styles.input, { color: colors.foreground }]}
                  value={subject}
                  onChangeText={setSubject}
                  placeholder="e.g. Booking not confirmed"
                  placeholderTextColor={colors.mutedForeground}
                />
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: colors.foreground }]}>Complaint Details</Text>
              <TextInput
                style={[
                  styles.textArea,
                  { backgroundColor: colors.muted, borderColor: colors.border, color: colors.foreground },
                ]}
                value={message}
                onChangeText={setMessage}
                placeholder="Describe your issue in detail..."
                placeholderTextColor={colors.mutedForeground}
                multiline
                numberOfLines={6}
                textAlignVertical="top"
              />
            </View>

            <TouchableOpacity
              style={[styles.submitBtn, { backgroundColor: isPending ? colors.mutedForeground : colors.destructive }]}
              onPress={handleSubmit}
              disabled={isPending}
              activeOpacity={0.85}
            >
              <Feather name="send" size={18} color="#FFFFFF" />
              <Text style={styles.submitBtnText}>{isPending ? "Submitting..." : "Submit Complaint"}</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAwareScrollView>
      ) : (
        <FlatList
          data={complaints ?? []}
          keyExtractor={(item) => item.id}
          contentContainerStyle={[styles.listContent, { paddingBottom: bottomPad + 100 }]}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={colors.destructive} />
          }
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <View style={[styles.emptyIcon, { backgroundColor: colors.muted }]}>
                <Feather name="check-circle" size={36} color={colors.mutedForeground} />
              </View>
              <Text style={[styles.emptyTitle, { color: colors.foreground }]}>
                {isLoading ? "Loading..." : "No complaints yet"}
              </Text>
              <Text style={[styles.emptySub, { color: colors.mutedForeground }]}>
                All good! No complaints submitted.
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const statusColor = STATUS_COLORS[item.status] ?? "#64748B";
            return (
              <View style={[styles.complaintCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <View style={styles.complaintHeader}>
                  <Text style={[styles.complaintSubject, { color: colors.foreground }]} numberOfLines={2}>
                    {item.subject}
                  </Text>
                  <View style={[styles.badge, { backgroundColor: statusColor + "18" }]}>
                    <View style={[styles.badgeDot, { backgroundColor: statusColor }]} />
                    <Text style={[styles.badgeText, { color: statusColor }]}>
                      {STATUS_LABELS[item.status]}
                    </Text>
                  </View>
                </View>
                <Text style={[styles.complaintMsg, { color: colors.mutedForeground }]} numberOfLines={3}>
                  {item.message}
                </Text>
                <Text style={[styles.complaintDate, { color: colors.mutedForeground }]}>
                  {new Date(item.createdAt).toLocaleDateString("en-PK", {
                    year: "numeric",
                    month: "short",
                    day: "numeric",
                  })}
                </Text>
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
  header: { paddingHorizontal: 20, paddingBottom: 20 },
  headerTitle: { color: "#FFFFFF", fontSize: 26, fontFamily: "Inter_700Bold", marginBottom: 4 },
  headerSub: { color: "#FFFFFFCC", fontSize: 13, fontFamily: "Inter_400Regular" },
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
  formContent: { padding: 16, paddingTop: 0 },
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 20,
    gap: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  warningBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    borderRadius: 10,
    padding: 12,
  },
  warningText: { flex: 1, fontSize: 13, fontFamily: "Inter_400Regular", lineHeight: 20 },
  fieldGroup: { gap: 6 },
  label: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 12,
    gap: 10,
  },
  input: { flex: 1, fontSize: 14, fontFamily: "Inter_400Regular", padding: 0 },
  textArea: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    minHeight: 120,
  },
  submitBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    borderRadius: 14,
  },
  submitBtnText: { color: "#FFFFFF", fontSize: 16, fontFamily: "Inter_700Bold" },
  listContent: { padding: 16, paddingTop: 0, gap: 10 },
  complaintCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  complaintHeader: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 8 },
  complaintSubject: { flex: 1, fontSize: 15, fontFamily: "Inter_600SemiBold" },
  badge: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20 },
  badgeDot: { width: 6, height: 6, borderRadius: 3 },
  badgeText: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  complaintMsg: { fontSize: 13, fontFamily: "Inter_400Regular", lineHeight: 20 },
  complaintDate: { fontSize: 11, fontFamily: "Inter_400Regular" },
  emptyState: { alignItems: "center", paddingTop: 60, gap: 12 },
  emptyIcon: { width: 80, height: 80, borderRadius: 24, alignItems: "center", justifyContent: "center", marginBottom: 8 },
  emptyTitle: { fontSize: 18, fontFamily: "Inter_700Bold" },
  emptySub: { fontSize: 14, fontFamily: "Inter_400Regular", textAlign: "center" },
});
