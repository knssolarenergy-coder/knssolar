import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import * as WebBrowser from "expo-web-browser";
import React, { useState } from "react";
import {
  Alert,
  FlatList,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BrandCard, Brand } from "@/components/BrandCard";
import { useColors } from "@/hooks/useColors";
import { useAuth } from "@/context/AuthContext";

const hapticLight = () => { if (Platform.OS !== "web") Haptics.selectionAsync(); };
const hapticSuccess = () => { if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); };

const ALL_INVERTER_BRANDS: Brand[] = [
  {
    id: "livoltek",
    name: "Livoltek",
    country: "China",
    portalUrl: "https://www.livoltek-portal.com/#/",
    iconName: "zap",
    color: "#F59E0B",
  },
  {
    id: "solarman",
    name: "Solarman Smart",
    country: "Deye · Sunsynk · KStar · Sol-Ark · Hinen · LuxPower",
    portalUrl: "https://home.solarmanpv.com/login",
    iconName: "sun",
    color: "#EF4444",
  },
  {
    id: "goodwe",
    name: "GoodWe (SEMS+)",
    country: "China",
    portalUrl: "https://semsplus.goodwe.com/#/login",
    iconName: "cpu",
    color: "#3B82F6",
  },
  {
    id: "solarmax",
    name: "Solar Max",
    country: "Cloud Inverter",
    portalUrl: "https://www.cloudinverter.net/dist/#/login/index",
    iconName: "cloud",
    color: "#0EA5E9",
  },
  {
    id: "solarmax-hybrid",
    name: "Solarmax Hybrid",
    country: "Inteless",
    portalUrl: "https://pv.inteless.com/login",
    iconName: "battery-charging",
    color: "#10B981",
  },
  {
    id: "auxol",
    name: "Auxol",
    country: "China",
    portalUrl: "https://www.auxsolcloud.com/#/login?redirect=%2Findex",
    iconName: "shield",
    color: "#8B5CF6",
  },
  {
    id: "sigenergy",
    name: "Sigenergy",
    country: "EU Cloud",
    portalUrl: "https://web-eu.sigencloud.com/user/login",
    iconName: "radio",
    color: "#F97316",
  },
  {
    id: "huawei",
    name: "Huawei FusionSolar",
    country: "China",
    portalUrl: "https://intl.fusionsolar.huawei.com/",
    iconName: "globe",
    color: "#EF4444",
  },
  {
    id: "growatt",
    name: "Growatt",
    country: "China",
    portalUrl: "https://server.growatt.com/",
    iconName: "trending-up",
    color: "#10B981",
  },
  {
    id: "solaredge",
    name: "SolarEdge",
    country: "Israel",
    portalUrl: "https://monitoring.solaredge.com/",
    iconName: "bar-chart-2",
    color: "#6366F1",
  },
  {
    id: "fronius",
    name: "Fronius",
    country: "Austria",
    portalUrl: "https://www.solarweb.com/",
    iconName: "monitor",
    color: "#EC4899",
  },
  {
    id: "itel",
    name: "iTeL Energy Hybrid",
    country: "Pakistan",
    portalUrl: "https://ims.itelenergy.net/",
    iconName: "zap-off",
    color: "#06B6D4",
  },
  {
    id: "inverex",
    name: "Inverex",
    country: "Pakistan",
    portalUrl: "https://ive.inverex.pk/",
    iconName: "activity",
    color: "#14B8A6",
  },
];

function PortalLaunchScreen({
  brand,
  onBack,
  showBack,
}: {
  brand: Brand;
  onBack: () => void;
  showBack: boolean;
}) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  async function openPortal() {
    hapticSuccess();
    try {
      await WebBrowser.openBrowserAsync(brand.portalUrl, {
        presentationStyle: WebBrowser.WebBrowserPresentationStyle.FULL_SCREEN,
        toolbarColor: brand.color,
        controlsColor: "#FFFFFF",
        enableBarCollapsing: true,
      });
    } catch {
      Alert.alert("Error", "Could not open the monitoring portal. Please try again.");
    }
  }

  return (
    <View style={[styles.launchContainer, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[styles.launchHeader, { paddingTop: topPad + 10, backgroundColor: brand.color }]}>
        <View style={styles.launchHeaderRow}>
          {showBack && (
            <TouchableOpacity
              style={[styles.backBtn, { backgroundColor: "#FFFFFF22" }]}
              onPress={() => { hapticLight(); onBack(); }}
              activeOpacity={0.7}
            >
              <Feather name="arrow-left" size={20} color="#FFFFFF" />
            </TouchableOpacity>
          )}
          <View style={{ flex: 1 }}>
            <Text style={styles.launchHeaderTitle}>Inverter Status</Text>
            <Text style={styles.launchHeaderSub}>Monitoring Portal</Text>
          </View>
          <View style={[styles.liveDot, { backgroundColor: "#FFFFFF" }]}>
            <View style={styles.liveDotInner} />
          </View>
        </View>
      </View>

      {/* Portal card */}
      <View style={[styles.launchBody, { paddingBottom: bottomPad + 40 }]}>
        {/* Brand identity */}
        <View style={[styles.brandHeroCard, { backgroundColor: brand.color + "12", borderColor: brand.color + "30" }]}>
          <View style={[styles.brandIconLarge, { backgroundColor: brand.color + "22" }]}>
            <Feather name={brand.iconName as keyof typeof Feather.glyphMap} size={52} color={brand.color} />
          </View>
          <Text style={[styles.brandHeroName, { color: colors.foreground }]}>{brand.name}</Text>
          <Text style={[styles.brandHeroCountry, { color: colors.mutedForeground }]}>{brand.country}</Text>
          <View style={[styles.brandUrlPill, { backgroundColor: brand.color + "18", borderColor: brand.color + "30" }]}>
            <Feather name="link" size={12} color={brand.color} />
            <Text style={[styles.brandUrlText, { color: brand.color }]} numberOfLines={1}>
              {brand.portalUrl.replace("https://", "").replace("http://", "").split("/")[0]}
            </Text>
          </View>
        </View>

        {/* How it works */}
        <View style={[styles.infoCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.infoCardTitle, { color: colors.foreground }]}>How it works</Text>
          <View style={styles.stepsList}>
            {[
              { icon: "external-link" as const, text: `Tap the button below to open the official ${brand.name} portal in your browser.` },
              { icon: "key" as const, text: "Log in with your inverter manufacturer account (registered with your installer)." },
              { icon: "bar-chart-2" as const, text: "View real-time power generation, battery status, and system health." },
            ].map((step, i) => (
              <View key={i} style={styles.stepItem}>
                <View style={[styles.stepNum, { backgroundColor: brand.color + "18" }]}>
                  <Feather name={step.icon} size={14} color={brand.color} />
                </View>
                <Text style={[styles.stepText, { color: colors.foreground }]}>{step.text}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Browser note */}
        <View style={[styles.browserNote, { backgroundColor: "#3B82F618", borderColor: "#3B82F630" }]}>
          <Feather name="info" size={14} color="#3B82F6" />
          <Text style={[styles.browserNoteText, { color: colors.mutedForeground }]}>
            The portal opens in your{" "}
            <Text style={{ color: "#3B82F6", fontFamily: "Inter_600SemiBold" }}>device browser</Text>
            {" "}— this gives the best experience and your saved passwords will work automatically.
          </Text>
        </View>

        {/* Launch button */}
        <TouchableOpacity
          style={[styles.launchBtn, { backgroundColor: brand.color }]}
          onPress={openPortal}
          activeOpacity={0.85}
        >
          <Feather name="external-link" size={20} color="#FFFFFF" />
          <Text style={styles.launchBtnText}>Open {brand.name} Portal</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

export default function InverterScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [selectedBrand, setSelectedBrand] = useState<Brand | null>(null);

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  const showAll = user?.isAdmin || user?.isMaster;
  const visibleBrands = showAll
    ? ALL_INVERTER_BRANDS
    : ALL_INVERTER_BRANDS.filter((b) => b.id === user?.inverterBrand);

  const singleBrand = !showAll && visibleBrands.length === 1 ? visibleBrands[0] : null;
  const activeBrand = selectedBrand ?? singleBrand ?? null;

  if (activeBrand) {
    return (
      <PortalLaunchScreen
        brand={activeBrand}
        onBack={() => setSelectedBrand(null)}
        showBack={showAll || !singleBrand}
      />
    );
  }

  if (!showAll && visibleBrands.length === 0) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={[styles.header, { paddingTop: topPad + 10, backgroundColor: colors.secondary }]}>
          <Text style={styles.headerTitle}>Inverter Status</Text>
          <Text style={styles.headerSub}>Your inverter monitoring portal</Text>
        </View>
        <View style={styles.emptyState}>
          <Feather name="zap-off" size={52} color={colors.mutedForeground} />
          <Text style={[styles.emptyTitle, { color: colors.foreground }]}>No Inverter Linked</Text>
          <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
            No inverter brand was selected during signup. Please contact support to update your account.
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 10, backgroundColor: colors.secondary }]}>
        <Text style={styles.headerTitle}>Inverter Status</Text>
        <Text style={[styles.headerSub, { color: "#FFFFFFCC" }]}>
          {showAll
            ? "Select an inverter brand to open its monitoring portal"
            : "Tap below to open your inverter monitoring portal"}
        </Text>
      </View>

      <FlatList
        data={visibleBrands}
        keyExtractor={(item) => item.id}
        numColumns={showAll ? 2 : 1}
        contentContainerStyle={[styles.listContent, { paddingBottom: bottomPad + 100 }]}
        columnWrapperStyle={showAll ? styles.columnWrapper : undefined}
        renderItem={({ item }) => (
          <BrandCard
            brand={item}
            onPress={(b) => { hapticLight(); setSelectedBrand(b); }}
          />
        )}
        ListHeaderComponent={
          <View style={[styles.infoBox, { backgroundColor: colors.accent + "18", borderColor: colors.accent + "44" }]}>
            <Feather name="external-link" size={16} color={colors.accent} />
            <Text style={[styles.infoText, { color: colors.foreground }]}>
              {showAll
                ? "Master/Admin view — all inverter brands visible. Tap a brand to open its official portal in your browser."
                : `Your registered inverter: ${visibleBrands[0]?.name ?? ""}. Tap to open the monitoring portal in your browser.`}
            </Text>
          </View>
        }
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 20, paddingBottom: 20 },
  headerTitle: { color: "#FFFFFF", fontSize: 26, fontFamily: "Inter_700Bold", marginBottom: 4 },
  headerSub: { color: "#FFFFFFCC", fontSize: 13, fontFamily: "Inter_400Regular" },
  listContent: { padding: 16, gap: 12 },
  columnWrapper: { justifyContent: "space-between" },
  infoBox: {
    flexDirection: "row", alignItems: "flex-start", gap: 10,
    borderRadius: 12, borderWidth: 1, padding: 12, marginBottom: 16,
  },
  infoText: { flex: 1, fontSize: 13, fontFamily: "Inter_400Regular", lineHeight: 20 },
  emptyState: { flex: 1, alignItems: "center", justifyContent: "center", padding: 40, gap: 14 },
  emptyTitle: { fontSize: 20, fontFamily: "Inter_700Bold" },
  emptyText: { fontSize: 14, fontFamily: "Inter_400Regular", textAlign: "center", lineHeight: 22 },
  // Portal launch screen
  launchContainer: { flex: 1 },
  launchHeader: { paddingHorizontal: 20, paddingBottom: 18 },
  launchHeaderRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  backBtn: {
    width: 36, height: 36, borderRadius: 10,
    alignItems: "center", justifyContent: "center",
  },
  launchHeaderTitle: { color: "#FFFFFF", fontSize: 20, fontFamily: "Inter_700Bold" },
  launchHeaderSub: { color: "#FFFFFFBB", fontSize: 12, fontFamily: "Inter_400Regular" },
  liveDot: {
    width: 18, height: 18, borderRadius: 9,
    alignItems: "center", justifyContent: "center", opacity: 0.9,
  },
  liveDotInner: { width: 8, height: 8, borderRadius: 4, backgroundColor: "#10B981" },
  launchBody: {
    flex: 1, padding: 20, gap: 16,
  },
  brandHeroCard: {
    borderRadius: 20, borderWidth: 1, padding: 24,
    alignItems: "center", gap: 10,
    shadowColor: "#000", shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06, shadowRadius: 10, elevation: 3,
  },
  brandIconLarge: {
    width: 96, height: 96, borderRadius: 28,
    alignItems: "center", justifyContent: "center", marginBottom: 4,
  },
  brandHeroName: { fontSize: 24, fontFamily: "Inter_700Bold" },
  brandHeroCountry: { fontSize: 13, fontFamily: "Inter_400Regular", textAlign: "center" },
  brandUrlPill: {
    flexDirection: "row", alignItems: "center", gap: 6,
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, borderWidth: 1, marginTop: 4,
  },
  brandUrlText: { fontSize: 12, fontFamily: "Inter_500Medium" },
  infoCard: {
    borderRadius: 16, borderWidth: 1, padding: 16, gap: 12,
    shadowColor: "#000", shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04, shadowRadius: 6, elevation: 2,
  },
  infoCardTitle: { fontSize: 15, fontFamily: "Inter_700Bold" },
  stepsList: { gap: 12 },
  stepItem: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  stepNum: {
    width: 32, height: 32, borderRadius: 10,
    alignItems: "center", justifyContent: "center", flexShrink: 0,
  },
  stepText: { flex: 1, fontSize: 13, fontFamily: "Inter_400Regular", lineHeight: 20, paddingTop: 6 },
  browserNote: {
    flexDirection: "row", alignItems: "flex-start", gap: 10,
    borderRadius: 12, borderWidth: 1, padding: 12,
  },
  browserNoteText: { flex: 1, fontSize: 13, fontFamily: "Inter_400Regular", lineHeight: 20 },
  launchBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 10, paddingVertical: 16, borderRadius: 14,
    shadowColor: "#000", shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2, shadowRadius: 10, elevation: 5,
  },
  launchBtnText: { color: "#FFFFFF", fontSize: 16, fontFamily: "Inter_700Bold" },
});
