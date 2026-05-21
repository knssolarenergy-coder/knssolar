import { Feather } from "@expo/vector-icons";
import React, { useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { WebView } from "react-native-webview";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BrandCard, Brand } from "@/components/BrandCard";
import { useColors } from "@/hooks/useColors";
import { useAuth } from "@/context/AuthContext";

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

export default function InverterScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [selectedBrand, setSelectedBrand] = useState<Brand | null>(null);
  const [webViewLoading, setWebViewLoading] = useState(true);

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  // Admins and master accounts see all brands.
  // Regular customers see only their registered inverter brand.
  const showAll = user?.isAdmin || user?.isMaster;
  const visibleBrands = showAll
    ? ALL_INVERTER_BRANDS
    : ALL_INVERTER_BRANDS.filter((b) => b.id === user?.inverterBrand);

  // If the user has a brand set and it's only one, auto-open it if selectedBrand is null
  const singleBrand = !showAll && visibleBrands.length === 1 ? visibleBrands[0] : null;
  const activeBrand = selectedBrand ?? (singleBrand ?? null);

  if (activeBrand) {
    return (
      <View style={[styles.webViewContainer, { backgroundColor: colors.background }]}>
        <View style={[styles.webViewHeader, { backgroundColor: colors.secondary, paddingTop: topPad + 10 }]}>
          {(showAll || !singleBrand) && (
            <TouchableOpacity
              onPress={() => { setSelectedBrand(null); setWebViewLoading(true); }}
              style={styles.backBtn}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Feather name="arrow-left" size={22} color="#FFFFFF" />
            </TouchableOpacity>
          )}
          <View style={styles.webViewTitleArea}>
            <Text style={styles.webViewTitle}>{activeBrand.name}</Text>
            <Text style={styles.webViewSub}>Monitoring Portal</Text>
          </View>
          <View style={[styles.liveDot, { backgroundColor: "#10B981" }]} />
        </View>

        {Platform.OS === "web" ? (
          <View style={styles.webPlaceholder}>
            <Feather name="monitor" size={48} color={colors.mutedForeground} />
            <Text style={[styles.webPlaceholderTitle, { color: colors.foreground }]}>Open in Mobile App</Text>
            <Text style={[styles.webPlaceholderText, { color: colors.mutedForeground }]}>
              The {activeBrand.name} monitoring portal is best viewed in the mobile app.
            </Text>
            <Text style={[styles.webPortalUrl, { color: colors.primary }]}>{activeBrand.portalUrl}</Text>
          </View>
        ) : (
          <View style={{ flex: 1 }}>
            {webViewLoading && (
              <View style={[styles.webViewLoader, { backgroundColor: colors.background }]}>
                <ActivityIndicator size="large" color={colors.primary} />
                <Text style={[styles.loadingText, { color: colors.mutedForeground }]}>
                  Loading {activeBrand.name}...
                </Text>
              </View>
            )}
            <WebView
              source={{ uri: activeBrand.portalUrl }}
              style={styles.webView}
              onLoadStart={() => setWebViewLoading(true)}
              onLoadEnd={() => setWebViewLoading(false)}
              javaScriptEnabled
              domStorageEnabled
              allowsInlineMediaPlayback
            />
          </View>
        )}
      </View>
    );
  }

  // No brand registered for this customer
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
        <Text style={styles.headerSub}>
          {showAll
            ? "Select an inverter brand to check online status"
            : "Tap below to open your inverter monitoring portal"}
        </Text>
      </View>

      <FlatList
        data={visibleBrands}
        keyExtractor={(item) => item.id}
        numColumns={showAll ? 2 : 1}
        contentContainerStyle={[styles.listContent, { paddingBottom: bottomPad + 100 }]}
        columnWrapperStyle={showAll ? styles.columnWrapper : undefined}
        renderItem={({ item }) => <BrandCard brand={item} onPress={setSelectedBrand} />}
        ListHeaderComponent={
          <View style={[styles.infoBox, { backgroundColor: colors.accent + "18", borderColor: colors.accent + "44" }]}>
            <Feather name="info" size={16} color={colors.accent} />
            <Text style={[styles.infoText, { color: colors.foreground }]}>
              {showAll
                ? "Master/Admin view — all inverter brands are visible."
                : `Showing your registered inverter: ${visibleBrands[0]?.name ?? ""}. Log in with your manufacturer account to view real-time data.`}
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
  webViewContainer: { flex: 1 },
  webViewHeader: {
    flexDirection: "row", alignItems: "flex-end",
    paddingHorizontal: 16, paddingBottom: 14, gap: 12,
  },
  backBtn: {
    width: 36, height: 36, alignItems: "center", justifyContent: "center",
    borderRadius: 10, backgroundColor: "#FFFFFF22",
  },
  webViewTitleArea: { flex: 1 },
  webViewTitle: { color: "#FFFFFF", fontSize: 17, fontFamily: "Inter_700Bold" },
  webViewSub: { color: "#FFFFFFAA", fontSize: 12, fontFamily: "Inter_400Regular" },
  liveDot: { width: 10, height: 10, borderRadius: 5, marginBottom: 4 },
  webView: { flex: 1 },
  webViewLoader: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center", justifyContent: "center", gap: 12, zIndex: 10,
  },
  loadingText: { fontSize: 14, fontFamily: "Inter_400Regular" },
  webPlaceholder: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32, gap: 14 },
  webPlaceholderTitle: { fontSize: 20, fontFamily: "Inter_700Bold" },
  webPlaceholderText: { fontSize: 14, fontFamily: "Inter_400Regular", textAlign: "center", lineHeight: 22 },
  webPortalUrl: { fontSize: 13, fontFamily: "Inter_500Medium", textDecorationLine: "underline" },
});
