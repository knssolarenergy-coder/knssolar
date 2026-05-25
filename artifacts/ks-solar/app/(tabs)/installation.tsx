import { Feather } from "@expo/vector-icons";
import { useGetSettings } from "@workspace/api-client-react";
import * as Haptics from "expo-haptics";
import React, { useState } from "react";
import {
  Alert,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColors } from "@/hooks/useColors";

const hapticSelection = () => { if (Platform.OS !== "web") Haptics.selectionAsync(); };
const hapticSuccess = () => { if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); };

type InstallationType = {
  id: string;
  label: string;
  shortLabel: string;
  icon: keyof typeof Feather.glyphMap;
  color: string;
  desc: string;
};

const INSTALLATION_TYPES: InstallationType[] = [
  {
    id: "Hybrid Solar System",
    label: "Hybrid Solar\nInstallation",
    shortLabel: "Hybrid Solar",
    icon: "zap",
    color: "#8B5CF6",
    desc: "Grid + battery backup for 24/7 power",
  },
  {
    id: "ON-GRID Solar System",
    label: "ON-GRID Solar\nInstallation",
    shortLabel: "ON-GRID Solar",
    icon: "sun",
    color: "#F59E0B",
    desc: "Grid-tied system, reduce electricity bills",
  },
  {
    id: "OFF-GRID Solar System",
    label: "OFF-GRID Solar\nInstallation",
    shortLabel: "OFF-GRID Solar",
    icon: "battery",
    color: "#10B981",
    desc: "Fully independent from the grid",
  },
  {
    id: "Only Day Time Solar System",
    label: "Only Day Time\nSolar Installation",
    shortLabel: "Day Time Solar",
    icon: "clock",
    color: "#0EA5E9",
    desc: "Daytime-only solar power, no battery needed",
  },
  {
    id: "Agri Solar System",
    label: "Agri Solar\nInstallation",
    shortLabel: "Agri Solar",
    icon: "droplet",
    color: "#3B82F6",
    desc: "Tubewell & agricultural power solutions",
  },
  {
    id: "Commercial Solar System",
    label: "Commercial Solar\nInstallation",
    shortLabel: "Commercial Solar",
    icon: "briefcase",
    color: "#EF4444",
    desc: "Large-scale commercial & industrial setups",
  },
];

const KW_PRESETS = ["3", "5", "7", "10", "15", "20", "25", "30", "50", "100"];

export default function InstallationScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [selectedType, setSelectedType] = useState<InstallationType | null>(null);
  const [kilowatt, setKilowatt] = useState("");
  const [customKw, setCustomKw] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");

  const { data: settingsData } = useGetSettings();
  const installationWA = settingsData?.find((s) => s.key === "whatsapp_installation")?.value ?? "";

  function goBack() {
    hapticSelection();
    if (step === 2) setStep(1);
    else if (step === 3) setStep(2);
  }

  function handleTypeSelect(type: InstallationType) {
    hapticSelection();
    setSelectedType(type);
    setTimeout(() => setStep(2), 200);
  }

  function handleKwNext() {
    const kw = customKw.trim() || kilowatt;
    if (!kw) {
      Alert.alert("Required", "Please select or enter your required system size in kW");
      return;
    }
    hapticSelection();
    if (customKw.trim()) setKilowatt(customKw.trim());
    setStep(3);
  }

  function handleSubmit() {
    if (!customerName.trim()) {
      Alert.alert("Required", "Please enter your full name");
      return;
    }
    if (!phone.trim()) {
      Alert.alert("Required", "Please enter your phone number");
      return;
    }
    if (!address.trim()) {
      Alert.alert("Required", "Please enter your address");
      return;
    }
    if (!installationWA) {
      Alert.alert("Unavailable", "WhatsApp contact is not configured yet. Please contact us directly.");
      return;
    }

    hapticSuccess();

    const kw = customKw.trim() || kilowatt;
    const clean = installationWA.replace(/\D/g, "");
    const msg =
      `Hello K&S Solar Energy! ☀️\n\nSolar Installation Inquiry:\n` +
      `• System Type: ${selectedType?.id}\n` +
      `• System Size: ${kw} kW\n` +
      `• Name: ${customerName.trim()}\n` +
      `• Phone: ${phone.trim()}\n` +
      `• Address: ${address.trim()}\n\n` +
      `Please provide a quotation. Thank you!`;

    Linking.openURL(`https://wa.me/${clean}?text=${encodeURIComponent(msg)}`).catch(() =>
      Alert.alert("Error", "Could not open WhatsApp. Please try again."),
    );
  }

  function handleReset() {
    hapticSelection();
    setStep(1);
    setSelectedType(null);
    setKilowatt("");
    setCustomKw("");
    setCustomerName("");
    setPhone("");
    setAddress("");
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* ── Header ── */}
      <View style={[styles.header, { paddingTop: topPad + 10, backgroundColor: colors.primary }]}>
        <View style={styles.headerRow}>
          {step > 1 ? (
            <TouchableOpacity style={styles.backBtn} onPress={goBack} activeOpacity={0.7}>
              <Feather name="arrow-left" size={20} color="#FFFFFF" />
            </TouchableOpacity>
          ) : (
            <View style={styles.backBtn} />
          )}
          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle}>Solar Installation</Text>
            <Text style={styles.headerSub}>
              {step === 1
                ? "Select your installation type"
                : step === 2
                  ? "System size (kW)"
                  : "Contact details"}
            </Text>
          </View>
          <View style={[styles.stepBadge, { backgroundColor: "#FFFFFF22" }]}>
            <Text style={styles.stepBadgeText}>{step}/3</Text>
          </View>
        </View>

        {/* Progress bar */}
        <View style={[styles.progressBar, { backgroundColor: "#FFFFFF22" }]}>
          <View style={[styles.progressFill, { width: `${(step / 3) * 100}%`, backgroundColor: "#FFFFFF" }]} />
        </View>
      </View>

      {/* ── Step 1: Installation Type ── */}
      {step === 1 && (
        <ScrollView
          contentContainerStyle={[styles.stepContent, { paddingBottom: bottomPad + 32 }]}
          showsVerticalScrollIndicator={false}
        >
          <Text style={[styles.stepTitle, { color: colors.foreground }]}>
            What type of solar system do you need?
          </Text>
          <Text style={[styles.stepHint, { color: colors.mutedForeground }]}>
            Tap to select and proceed to the next step.
          </Text>
          <View style={styles.typeGrid}>
            {INSTALLATION_TYPES.map((type) => (
              <TouchableOpacity
                key={type.id}
                style={[
                  styles.typeCard,
                  {
                    backgroundColor: colors.card,
                    borderColor: selectedType?.id === type.id ? type.color : colors.border,
                    borderWidth: selectedType?.id === type.id ? 2 : 1,
                  },
                ]}
                onPress={() => handleTypeSelect(type)}
                activeOpacity={0.8}
              >
                <View style={[styles.typeIconWrap, { backgroundColor: type.color + "18" }]}>
                  <Feather name={type.icon} size={26} color={type.color} />
                </View>
                <Text style={[styles.typeLabel, { color: colors.foreground }]}>{type.label}</Text>
                <Text style={[styles.typeDesc, { color: colors.mutedForeground }]}>{type.desc}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>
      )}

      {/* ── Step 2: Kilowatt ── */}
      {step === 2 && (
        <KeyboardAwareScrollView
          contentContainerStyle={[styles.stepContent, { paddingBottom: bottomPad + 32 }]}
          showsVerticalScrollIndicator={false}
        >
          {/* Selected type recap */}
          {selectedType && (
            <View style={[styles.recapPill, { backgroundColor: selectedType.color + "18", borderColor: selectedType.color + "44" }]}>
              <Feather name={selectedType.icon} size={14} color={selectedType.color} />
              <Text style={[styles.recapPillText, { color: selectedType.color }]}>{selectedType.shortLabel}</Text>
              <TouchableOpacity onPress={() => setStep(1)}>
                <Text style={[styles.recapChange, { color: selectedType.color }]}>Change</Text>
              </TouchableOpacity>
            </View>
          )}

          <Text style={[styles.stepTitle, { color: colors.foreground }]}>
            How many kilowatts (kW) do you need?
          </Text>
          <Text style={[styles.stepHint, { color: colors.mutedForeground }]}>
            Tap a preset or enter a custom value below.
          </Text>

          {/* Preset buttons */}
          <View style={styles.kwGrid}>
            {KW_PRESETS.map((kw) => {
              const active = kilowatt === kw && !customKw;
              return (
                <TouchableOpacity
                  key={kw}
                  style={[
                    styles.kwBtn,
                    {
                      backgroundColor: active ? colors.primary : colors.card,
                      borderColor: active ? colors.primary : colors.border,
                    },
                  ]}
                  onPress={() => {
                    hapticSelection();
                    setKilowatt(kw);
                    setCustomKw("");
                  }}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.kwBtnText, { color: active ? "#FFFFFF" : colors.foreground }]}>
                    {kw} kW
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Custom kW input */}
          <View style={[styles.customKwCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.fieldLabel, { color: colors.foreground }]}>Custom Size</Text>
            <View style={[styles.inputRow, { backgroundColor: colors.muted, borderColor: colors.border }]}>
              <Feather name="sliders" size={16} color={colors.mutedForeground} />
              <TextInput
                style={[styles.input, { color: colors.foreground }]}
                value={customKw}
                onChangeText={(v) => {
                  setCustomKw(v);
                  if (v) setKilowatt("");
                }}
                placeholder="e.g. 12"
                placeholderTextColor={colors.mutedForeground}
                keyboardType="numeric"
                maxLength={6}
              />
              <Text style={[styles.kwUnit, { color: colors.mutedForeground }]}>kW</Text>
            </View>
          </View>

          {/* Selected indicator */}
          {(kilowatt || customKw.trim()) ? (
            <View style={[styles.selectedKwPill, { backgroundColor: colors.primary + "15", borderColor: colors.primary + "40" }]}>
              <Feather name="check-circle" size={14} color={colors.primary} />
              <Text style={[styles.selectedKwText, { color: colors.primary }]}>
                Selected: <Text style={{ fontFamily: "Inter_700Bold" }}>{customKw.trim() || kilowatt} kW</Text>
              </Text>
            </View>
          ) : null}

          <TouchableOpacity
            style={[styles.nextBtn, { backgroundColor: colors.primary }]}
            onPress={handleKwNext}
            activeOpacity={0.85}
          >
            <Text style={styles.nextBtnText}>Continue</Text>
            <Feather name="arrow-right" size={18} color="#FFFFFF" />
          </TouchableOpacity>
        </KeyboardAwareScrollView>
      )}

      {/* ── Step 3: Contact Details ── */}
      {step === 3 && (
        <KeyboardAwareScrollView
          contentContainerStyle={[styles.stepContent, { paddingBottom: bottomPad + 32 }]}
          showsVerticalScrollIndicator={false}
        >
          {/* Recap pills */}
          <View style={styles.recapRow}>
            {selectedType && (
              <View style={[styles.recapPill, { backgroundColor: selectedType.color + "18", borderColor: selectedType.color + "44", flex: 0 }]}>
                <Feather name={selectedType.icon} size={13} color={selectedType.color} />
                <Text style={[styles.recapPillText, { color: selectedType.color }]}>{selectedType.shortLabel}</Text>
              </View>
            )}
            <View style={[styles.recapPill, { backgroundColor: colors.primary + "15", borderColor: colors.primary + "40", flex: 0 }]}>
              <Feather name="sliders" size={13} color={colors.primary} />
              <Text style={[styles.recapPillText, { color: colors.primary }]}>
                {customKw.trim() || kilowatt} kW
              </Text>
            </View>
          </View>

          <Text style={[styles.stepTitle, { color: colors.foreground }]}>
            Your contact details
          </Text>
          <Text style={[styles.stepHint, { color: colors.mutedForeground }]}>
            We'll use these details to prepare your quotation.
          </Text>

          {/* Form */}
          <View style={[styles.formCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            {/* Name */}
            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: colors.foreground }]}>Full Name</Text>
              <View style={[styles.inputRow, { backgroundColor: colors.muted, borderColor: colors.border }]}>
                <Feather name="user" size={16} color={colors.mutedForeground} />
                <TextInput
                  style={[styles.input, { color: colors.foreground }]}
                  value={customerName}
                  onChangeText={setCustomerName}
                  placeholder="Muhammad Ali"
                  placeholderTextColor={colors.mutedForeground}
                  autoCapitalize="words"
                />
              </View>
            </View>

            {/* Phone */}
            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: colors.foreground }]}>Phone Number</Text>
              <View style={[styles.inputRow, { backgroundColor: colors.muted, borderColor: colors.border }]}>
                <Feather name="phone" size={16} color={colors.mutedForeground} />
                <TextInput
                  style={[styles.input, { color: colors.foreground }]}
                  value={phone}
                  onChangeText={setPhone}
                  placeholder="0300-0000000"
                  placeholderTextColor={colors.mutedForeground}
                  keyboardType="phone-pad"
                />
              </View>
            </View>

            {/* Address */}
            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: colors.foreground }]}>Address / City</Text>
              <View style={[styles.inputRow, { backgroundColor: colors.muted, borderColor: colors.border }]}>
                <Feather name="map-pin" size={16} color={colors.mutedForeground} />
                <TextInput
                  style={[styles.input, { color: colors.foreground }]}
                  value={address}
                  onChangeText={setAddress}
                  placeholder="House No, Street, City"
                  placeholderTextColor={colors.mutedForeground}
                  autoCapitalize="words"
                />
              </View>
            </View>
          </View>

          {/* WhatsApp info box */}
          <View style={[styles.waInfoBox, { backgroundColor: "#25D36614", borderColor: "#25D36640" }]}>
            <Feather name="message-circle" size={16} color="#25D366" />
            <Text style={[styles.waInfoText, { color: colors.mutedForeground }]}>
              Tapping "Get Quotation" will open{" "}
              <Text style={{ color: "#25D366", fontFamily: "Inter_600SemiBold" }}>WhatsApp</Text>{" "}
              with your inquiry pre-filled. Our team will respond within 24 hours.
            </Text>
          </View>

          {/* Submit button */}
          <TouchableOpacity
            style={[styles.submitBtn, { backgroundColor: "#25D366" }]}
            onPress={handleSubmit}
            activeOpacity={0.85}
          >
            <Feather name="message-circle" size={18} color="#FFFFFF" />
            <Text style={styles.submitBtnText}>Get Quotation via WhatsApp</Text>
          </TouchableOpacity>

          {/* Reset link */}
          <TouchableOpacity style={styles.resetLink} onPress={handleReset}>
            <Text style={[styles.resetLinkText, { color: colors.mutedForeground }]}>
              Start over
            </Text>
          </TouchableOpacity>
        </KeyboardAwareScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 20, paddingBottom: 16 },
  headerRow: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 14 },
  backBtn: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  headerTitle: { color: "#FFFFFF", fontSize: 20, fontFamily: "Inter_700Bold" },
  headerSub: { color: "#FFFFFFCC", fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 1 },
  stepBadge: {
    paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20,
  },
  stepBadgeText: { color: "#FFFFFF", fontSize: 12, fontFamily: "Inter_700Bold" },
  progressBar: {
    height: 4, borderRadius: 2, overflow: "hidden",
  },
  progressFill: { height: "100%", borderRadius: 2 },
  stepContent: { padding: 20, gap: 16 },
  stepTitle: { fontSize: 20, fontFamily: "Inter_700Bold", lineHeight: 28 },
  stepHint: { fontSize: 13, fontFamily: "Inter_400Regular", marginTop: -8 },
  // Step 1 - Type grid
  typeGrid: { gap: 12 },
  typeCard: {
    borderRadius: 16, borderWidth: 1, padding: 16,
    flexDirection: "row", alignItems: "center", gap: 14,
    shadowColor: "#000", shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05, shadowRadius: 6, elevation: 2,
  },
  typeIconWrap: {
    width: 54, height: 54, borderRadius: 16,
    alignItems: "center", justifyContent: "center",
  },
  typeLabel: {
    fontSize: 14, fontFamily: "Inter_700Bold", lineHeight: 20, flex: 1,
  },
  typeDesc: {
    fontSize: 11, fontFamily: "Inter_400Regular", lineHeight: 16, flex: 1,
  },
  // Step 2 - kW
  recapRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 4 },
  recapPill: {
    flexDirection: "row", alignItems: "center", gap: 6,
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, borderWidth: 1,
  },
  recapPillText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  recapChange: { fontSize: 12, fontFamily: "Inter_600SemiBold", marginLeft: 4, opacity: 0.8 },
  kwGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  kwBtn: {
    paddingHorizontal: 16, paddingVertical: 10,
    borderRadius: 12, borderWidth: 1, minWidth: 72,
    alignItems: "center",
  },
  kwBtnText: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  customKwCard: {
    borderRadius: 14, borderWidth: 1, padding: 14, gap: 10,
  },
  fieldGroup: { gap: 8 },
  fieldLabel: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  inputRow: {
    flexDirection: "row", alignItems: "center", borderRadius: 12,
    borderWidth: 1, paddingHorizontal: 12, paddingVertical: 12, gap: 10,
  },
  input: { flex: 1, fontSize: 14, fontFamily: "Inter_400Regular", padding: 0 },
  kwUnit: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  selectedKwPill: {
    flexDirection: "row", alignItems: "center", gap: 6,
    paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, borderWidth: 1,
    alignSelf: "flex-start",
  },
  selectedKwText: { fontSize: 13, fontFamily: "Inter_400Regular" },
  nextBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 8, paddingVertical: 15, borderRadius: 14, marginTop: 4,
  },
  nextBtnText: { color: "#FFFFFF", fontSize: 16, fontFamily: "Inter_700Bold" },
  // Step 3 - Contact
  formCard: {
    borderRadius: 18, borderWidth: 1, padding: 16, gap: 16,
    shadowColor: "#000", shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04, shadowRadius: 8, elevation: 2,
  },
  waInfoBox: {
    flexDirection: "row", alignItems: "flex-start", gap: 10,
    borderRadius: 12, borderWidth: 1, padding: 12,
  },
  waInfoText: { flex: 1, fontSize: 13, fontFamily: "Inter_400Regular", lineHeight: 20 },
  submitBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 10, paddingVertical: 16, borderRadius: 14,
  },
  submitBtnText: { color: "#FFFFFF", fontSize: 16, fontFamily: "Inter_700Bold" },
  resetLink: { alignItems: "center", paddingVertical: 8 },
  resetLinkText: { fontSize: 13, fontFamily: "Inter_400Regular" },
});
