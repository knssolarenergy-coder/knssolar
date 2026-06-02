import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import * as Clipboard from "expo-clipboard";
import { router } from "expo-router";
import React, { useState } from "react";
import {
  Alert,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColors } from "@/hooks/useColors";

const BASE =
  Platform.OS === "web" && typeof window !== "undefined"
    ? `${window.location.origin}/api`
    : `https://${process.env.EXPO_PUBLIC_DOMAIN}/api`;

export default function ForgotPasswordScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === "web" ? 60 : insets.top;

  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ tempPassword: string; name: string } | null>(null);
  const [copied, setCopied] = useState(false);

  async function handleReset() {
    if (!email.trim() || !phone.trim()) {
      Alert.alert("Required", "Please enter your registered email and phone number");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`${BASE}/auth/forgot-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim().toLowerCase(), phone: phone.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Could not reset password");
      if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setResult(data);
    } catch (err: any) {
      if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert("Error", err.message ?? "Could not reset password");
    } finally {
      setLoading(false);
    }
  }

  async function handleCopy() {
    if (!result) return;
    await Clipboard.setStringAsync(result.tempPassword);
    setCopied(true);
    if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setTimeout(() => setCopied(false), 2500);
  }

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.scrollContent}
      keyboardShouldPersistTaps="handled"
    >
      {/* Header */}
      <View style={[styles.header, { paddingTop: topPad + 20 }]}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()} activeOpacity={0.8}>
          <Feather name="arrow-left" size={20} color="#FFFFFF" />
        </TouchableOpacity>
        <View style={[styles.iconCircle, { backgroundColor: "#FFFFFF22" }]}>
          <Feather name="unlock" size={32} color="#FFFFFF" />
        </View>
        <Text style={styles.headerTitle}>Forgot Password</Text>
        <Text style={styles.headerSub}>
          {result
            ? "Your temporary password is ready"
            : "Enter your email to receive a temporary password"}
        </Text>
      </View>

      <View style={styles.body}>
        {!result ? (
          /* Step 1 — Enter email */
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.cardTitle, { color: colors.foreground }]}>Reset Password</Text>
            <Text style={[styles.cardSub, { color: colors.mutedForeground }]}>
              Enter your registered email <Text style={{ fontFamily: "Inter_600SemiBold", color: colors.foreground }}>and</Text> phone number. Both must match your account.
            </Text>

            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: colors.foreground }]}>Registered Email</Text>
              <View style={[styles.inputRow, { backgroundColor: colors.muted, borderColor: colors.border }]}>
                <Feather name="mail" size={16} color={colors.mutedForeground} />
                <TextInput
                  style={[styles.input, { color: colors.foreground }]}
                  value={email}
                  onChangeText={setEmail}
                  placeholder="your@email.com"
                  placeholderTextColor={colors.mutedForeground}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoFocus
                />
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: colors.foreground }]}>Registered Phone Number</Text>
              <View style={[styles.inputRow, { backgroundColor: colors.muted, borderColor: colors.border }]}>
                <Feather name="phone" size={16} color={colors.mutedForeground} />
                <TextInput
                  style={[styles.input, { color: colors.foreground }]}
                  value={phone}
                  onChangeText={setPhone}
                  placeholder="03XX-XXXXXXX"
                  placeholderTextColor={colors.mutedForeground}
                  keyboardType="phone-pad"
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              </View>
            </View>

            <TouchableOpacity
              style={[styles.btn, { backgroundColor: loading ? colors.mutedForeground : "#1E3A5F" }]}
              onPress={handleReset}
              disabled={loading}
              activeOpacity={0.85}
            >
              <Feather name={loading ? "loader" : "key"} size={17} color="#FFFFFF" />
              <Text style={styles.btnText}>{loading ? "Generating..." : "Generate Temp Password"}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.backLink]}
              onPress={() => router.back()}
              activeOpacity={0.75}
            >
              <Text style={[styles.backLinkText, { color: colors.mutedForeground }]}>
                Remember your password?{" "}
                <Text style={{ color: "#1E3A5F", fontFamily: "Inter_600SemiBold" }}>Sign In</Text>
              </Text>
            </TouchableOpacity>
          </View>
        ) : (
          /* Step 2 — Show temp password */
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={[styles.successIcon, { backgroundColor: "#10B98118" }]}>
              <Feather name="check-circle" size={32} color="#10B981" />
            </View>

            <Text style={[styles.cardTitle, { color: colors.foreground, textAlign: "center" }]}>
              Password Reset!
            </Text>
            <Text style={[styles.cardSub, { color: colors.mutedForeground, textAlign: "center" }]}>
              Hello <Text style={{ fontFamily: "Inter_600SemiBold", color: colors.foreground }}>{result.name}</Text>! Your temporary password is:
            </Text>

            <View style={[styles.passwordBox, { backgroundColor: "#1E3A5F12", borderColor: "#1E3A5F33" }]}>
              <Text style={[styles.tempPassword, { color: "#1E3A5F" }]} selectable>
                {result.tempPassword}
              </Text>
              <TouchableOpacity onPress={handleCopy} activeOpacity={0.7} style={styles.copyBtn}>
                <Feather name={copied ? "check" : "copy"} size={18} color={copied ? "#10B981" : "#1E3A5F"} />
              </TouchableOpacity>
            </View>

            {copied && (
              <Text style={[styles.copiedText, { color: "#10B981" }]}>✓ Copied to clipboard</Text>
            )}

            <View style={[styles.infoBox, { backgroundColor: "#F59E0B12", borderColor: "#F59E0B33" }]}>
              <Feather name="alert-triangle" size={15} color="#F59E0B" />
              <Text style={[styles.infoText, { color: colors.mutedForeground }]}>
                Use this password to login, then go to <Text style={{ fontFamily: "Inter_600SemiBold" }}>Account → Change Password</Text> to set a new one.
              </Text>
            </View>

            <TouchableOpacity
              style={[styles.btn, { backgroundColor: "#1E3A5F" }]}
              onPress={() => router.replace("/(auth)/login")}
              activeOpacity={0.85}
            >
              <Feather name="log-in" size={17} color="#FFFFFF" />
              <Text style={styles.btnText}>Go to Login</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { flexGrow: 1 },
  header: {
    backgroundColor: "#1E3A5F",
    paddingHorizontal: 24,
    paddingBottom: 32,
    alignItems: "center",
    gap: 10,
  },
  backBtn: {
    alignSelf: "flex-start",
    padding: 4,
    marginBottom: 4,
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  headerTitle: { color: "#FFFFFF", fontSize: 22, fontFamily: "Inter_700Bold" },
  headerSub: {
    color: "#FFFFFFCC",
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    lineHeight: 20,
  },
  body: { flex: 1, padding: 20 },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 24,
    gap: 16,
  },
  cardTitle: { fontSize: 20, fontFamily: "Inter_700Bold" },
  cardSub: { fontSize: 13, fontFamily: "Inter_400Regular", lineHeight: 20 },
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
  btn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    borderRadius: 14,
  },
  btnText: { color: "#FFFFFF", fontSize: 16, fontFamily: "Inter_700Bold" },
  backLink: { alignItems: "center", paddingVertical: 4 },
  backLinkText: { fontSize: 14, fontFamily: "Inter_400Regular" },
  successIcon: { alignSelf: "center", padding: 16, borderRadius: 50, marginBottom: 4 },
  passwordBox: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  tempPassword: {
    fontSize: 24,
    fontFamily: "Inter_700Bold",
    letterSpacing: 3,
  },
  copyBtn: { padding: 4 },
  copiedText: { textAlign: "center", fontSize: 13, fontFamily: "Inter_500Medium" },
  infoBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
  },
  infoText: { flex: 1, fontSize: 13, fontFamily: "Inter_400Regular", lineHeight: 19 },
});
