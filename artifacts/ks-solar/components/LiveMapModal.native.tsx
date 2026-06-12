import { Feather } from "@expo/vector-icons";
import { useGetTechnicianLiveLocations } from "@workspace/api-client-react";
import React, { useEffect, useRef } from "react";
import {
  ActivityIndicator,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import MapView, { Marker } from "react-native-maps";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColors } from "@/hooks/useColors";

function formatTime(iso: string) {
  try {
    return new Date(iso).toLocaleTimeString("en-PK", {
      hour: "2-digit", minute: "2-digit", hour12: true,
    });
  } catch { return iso; }
}

function minutesAgo(iso: string) {
  const diff = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (diff < 1) return "just now";
  if (diff === 1) return "1 min ago";
  if (diff < 60) return `${diff} min ago`;
  const h = Math.floor(diff / 60);
  return `${h}h ${diff % 60}m ago`;
}

const TECH_COLORS = [
  "#3B82F6", "#10B981", "#8B5CF6", "#F59E0B",
  "#EF4444", "#06B6D4", "#EC4899", "#84CC16",
];

interface Props {
  visible: boolean;
  onClose: () => void;
}

export function LiveMapModal({ visible, onClose }: Props) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const refreshIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const { data: locations, refetch, isRefetching, isLoading } = useGetTechnicianLiveLocations({
    query: { queryKey: ["technician-live-locations"], enabled: visible },
  });

  useEffect(() => {
    if (!visible) {
      if (refreshIntervalRef.current) { clearInterval(refreshIntervalRef.current); refreshIntervalRef.current = null; }
      return;
    }
    refetch();
    refreshIntervalRef.current = setInterval(() => { refetch(); }, 30 * 1000);
    return () => {
      if (refreshIntervalRef.current) { clearInterval(refreshIntervalRef.current); refreshIntervalRef.current = null; }
    };
  }, [visible]);

  const locs = locations ?? [];

  const initialRegion = locs.length > 0
    ? { latitude: parseFloat(locs[0].latitude), longitude: parseFloat(locs[0].longitude), latitudeDelta: 0.08, longitudeDelta: 0.08 }
    : { latitude: 31.5204, longitude: 74.3587, latitudeDelta: 0.15, longitudeDelta: 0.15 };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={[s.root, { backgroundColor: colors.background, paddingTop: insets.top + 8 }]}>
        <View style={[s.header, { borderBottomColor: colors.border, backgroundColor: colors.card }]}>
          <View style={[s.headerIcon, { backgroundColor: "#0891B218" }]}>
            <Feather name="map-pin" size={18} color="#0891B2" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[s.headerTitle, { color: colors.foreground }]}>Live Technician Map</Text>
            <Text style={[s.headerSub, { color: colors.mutedForeground }]}>
              {locs.length === 0 ? "No technicians checked in" : `${locs.length} active · refreshes every 30s`}
            </Text>
          </View>
          {isRefetching && <ActivityIndicator size="small" color="#0891B2" style={{ marginRight: 8 }} />}
          <TouchableOpacity onPress={onClose} style={s.closeBtn} activeOpacity={0.7}>
            <Feather name="x" size={20} color={colors.mutedForeground} />
          </TouchableOpacity>
        </View>

        {isLoading && (
          <View style={s.centered}>
            <ActivityIndicator size="large" color="#0891B2" />
            <Text style={[s.loadingText, { color: colors.mutedForeground }]}>Loading locations…</Text>
          </View>
        )}

        {!isLoading && locs.length === 0 && (
          <View style={s.centered}>
            <Feather name="map" size={48} color={colors.mutedForeground} />
            <Text style={[s.emptyTitle, { color: colors.foreground }]}>No Active Technicians</Text>
            <Text style={[s.emptySub, { color: colors.mutedForeground }]}>
              Technicians appear here after check-in and first location ping.
            </Text>
            <TouchableOpacity style={[s.retryBtn, { backgroundColor: "#0891B218", borderColor: "#0891B244" }]} onPress={() => refetch()} activeOpacity={0.85}>
              <Feather name="refresh-cw" size={14} color="#0891B2" />
              <Text style={[s.retryBtnText, { color: "#0891B2" }]}>Refresh</Text>
            </TouchableOpacity>
          </View>
        )}

        {!isLoading && locs.length > 0 && (
          <>
            <View style={s.mapWrap}>
              <MapView style={s.map} initialRegion={initialRegion}>
                {locs.map((loc, idx) => {
                  const lat = parseFloat(loc.latitude);
                  const lng = parseFloat(loc.longitude);
                  if (isNaN(lat) || isNaN(lng)) return null;
                  return (
                    <Marker
                      key={loc.technicianId}
                      coordinate={{ latitude: lat, longitude: lng }}
                      title={loc.name}
                      description={loc.address ?? `${lat.toFixed(5)}, ${lng.toFixed(5)}`}
                      pinColor={TECH_COLORS[idx % TECH_COLORS.length]}
                    />
                  );
                })}
              </MapView>
            </View>

            <ScrollView
              style={{ flex: 1 }}
              contentContainerStyle={s.listContent}
              showsVerticalScrollIndicator={false}
              refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor="#0891B2" />}
            >
              {locs.map((loc, idx) => {
                const pinColor = TECH_COLORS[idx % TECH_COLORS.length];
                const lat = parseFloat(loc.latitude);
                const lng = parseFloat(loc.longitude);
                return (
                  <View key={loc.technicianId} style={[s.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
                    <View style={{ height: 4, backgroundColor: pinColor, borderTopLeftRadius: 14, borderTopRightRadius: 14 }} />
                    <View style={s.cardBody}>
                      <View style={[s.pinDot, { backgroundColor: pinColor + "22" }]}>
                        <Feather name="user" size={18} color={pinColor} />
                      </View>
                      <View style={{ flex: 1, gap: 3 }}>
                        <Text style={[s.techName, { color: colors.foreground }]}>{loc.name}</Text>
                        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                          <View style={[s.chip, { backgroundColor: colors.muted }]}>
                            <Feather name="log-in" size={10} color={colors.mutedForeground} />
                            <Text style={[s.chipText, { color: colors.mutedForeground }]}>In {formatTime(loc.checkInAt)}</Text>
                          </View>
                          <View style={[s.chip, { backgroundColor: "#10B98115" }]}>
                            <Feather name="radio" size={10} color="#10B981" />
                            <Text style={[s.chipText, { color: "#10B981" }]}>{minutesAgo(loc.recordedAt)}</Text>
                          </View>
                          {!isNaN(lat) && !isNaN(lng) && (
                            <View style={[s.chip, { backgroundColor: colors.muted }]}>
                              <Feather name="crosshair" size={10} color={colors.mutedForeground} />
                              <Text style={[s.chipText, { color: colors.mutedForeground }]}>{lat.toFixed(4)}, {lng.toFixed(4)}</Text>
                            </View>
                          )}
                        </View>
                        {loc.address ? <Text style={[s.address, { color: colors.mutedForeground }]} numberOfLines={2}>📍 {loc.address}</Text> : null}
                      </View>
                      <View style={[s.activeBadge, { backgroundColor: "#10B98115", borderColor: "#10B98144" }]}>
                        <View style={s.activeDot} />
                        <Text style={s.activeBadgeText}>{loc.status.replace(/-/g, " ").replace(/\b\w/g, c => c.toUpperCase())}</Text>
                      </View>
                    </View>
                  </View>
                );
              })}
            </ScrollView>
          </>
        )}
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1 },
  headerIcon: { width: 38, height: 38, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  headerTitle: { fontSize: 16, fontFamily: "Inter_700Bold" },
  headerSub: { fontSize: 12, fontFamily: "Inter_400Regular" },
  closeBtn: { padding: 6 },
  centered: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32, gap: 12 },
  loadingText: { fontSize: 14, fontFamily: "Inter_400Regular", marginTop: 8 },
  emptyTitle: { fontSize: 18, fontFamily: "Inter_700Bold", textAlign: "center" },
  emptySub: { fontSize: 13, fontFamily: "Inter_400Regular", textAlign: "center", lineHeight: 20 },
  retryBtn: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 10, borderWidth: 1, marginTop: 4 },
  retryBtnText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  mapWrap: { height: 280 },
  map: { flex: 1 },
  listContent: { padding: 14, gap: 12 },
  card: { borderRadius: 16, borderWidth: 1, shadowColor: "#000", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 6, elevation: 2, overflow: "hidden" },
  cardBody: { flexDirection: "row", alignItems: "flex-start", gap: 12, padding: 14 },
  pinDot: { width: 42, height: 42, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  techName: { fontSize: 15, fontFamily: "Inter_700Bold" },
  chip: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 20 },
  chipText: { fontSize: 11, fontFamily: "Inter_500Medium" },
  address: { fontSize: 12, fontFamily: "Inter_400Regular", lineHeight: 17 },
  activeBadge: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 20, borderWidth: 1, alignSelf: "flex-start" },
  activeDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: "#10B981" },
  activeBadgeText: { fontSize: 10, fontFamily: "Inter_700Bold", color: "#10B981" },
});
