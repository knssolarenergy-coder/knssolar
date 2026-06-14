import { Feather } from "@expo/vector-icons";
import { useGetTechnicianLiveLocations } from "@workspace/api-client-react";
import React, { useEffect, useRef } from "react";
import {
  ActivityIndicator,
  FlatList,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import MapView, {
  Callout,
  Marker,
  PROVIDER_GOOGLE,
} from "react-native-maps";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColors } from "@/hooks/useColors";

const TECH_COLORS = [
  "#3B82F6", "#10B981", "#8B5CF6", "#F59E0B",
  "#EF4444", "#06B6D4", "#EC4899", "#84CC16",
];

const PAKISTAN_CENTER = { latitude: 30.3753, longitude: 69.3451, latitudeDelta: 12, longitudeDelta: 12 };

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

interface LocEntry {
  technicianId: string;
  name: string;
  latitude: string;
  longitude: string;
  status: string;
  checkInAt: string;
  recordedAt: string;
  address?: string | null;
}

function TechMarker({ color, initial }: { color: string; initial: string }) {
  return (
    <View style={[ms.markerOuter, { borderColor: color }]}>
      <View style={[ms.markerInner, { backgroundColor: color }]}>
        <Text style={ms.markerText}>{initial}</Text>
      </View>
    </View>
  );
}

function TechCallout({ loc, color }: { loc: LocEntry; color: string }) {
  const lat = parseFloat(loc.latitude);
  const lng = parseFloat(loc.longitude);
  const statusLabel = loc.status.replace(/-/g, " ").replace(/\b\w/g, c => c.toUpperCase());
  return (
    <View style={ms.callout}>
      <Text style={[ms.calloutName, { color }]}>{loc.name}</Text>
      <View style={[ms.calloutBadge, { backgroundColor: "#10B98115", borderColor: "#10B98144" }]}>
        <Text style={{ fontSize: 11, color: "#059669", fontWeight: "700" }}>● {statusLabel}</Text>
      </View>
      <Text style={ms.calloutRow}>🕐 In: {formatTime(loc.checkInAt)}</Text>
      {!isNaN(lat) && !isNaN(lng) && (
        <Text style={ms.calloutRow}>📍 {lat.toFixed(5)}, {lng.toFixed(5)}</Text>
      )}
      {loc.address ? <Text style={ms.calloutRow} numberOfLines={2}>{loc.address}</Text> : null}
      <Text style={ms.calloutPing}>📡 {minutesAgo(loc.recordedAt)}</Text>
    </View>
  );
}

interface Props {
  visible: boolean;
  onClose: () => void;
}

export function LiveMapModal({ visible, onClose }: Props) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const refreshIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const mapRef = useRef<MapView | null>(null);

  const { data: locations, refetch, isRefetching, isLoading } =
    useGetTechnicianLiveLocations({
      query: { queryKey: ["technician-live-locations"], enabled: visible },
    });

  useEffect(() => {
    if (!visible) {
      if (refreshIntervalRef.current) { clearInterval(refreshIntervalRef.current); refreshIntervalRef.current = null; }
      return;
    }
    refetch();
    refreshIntervalRef.current = setInterval(() => { refetch(); }, 10 * 1000);
    return () => {
      if (refreshIntervalRef.current) { clearInterval(refreshIntervalRef.current); refreshIntervalRef.current = null; }
    };
  }, [visible]);

  const locs: LocEntry[] = (locations ?? []).filter(l => {
    const lat = parseFloat(l.latitude);
    const lng = parseFloat(l.longitude);
    return !isNaN(lat) && !isNaN(lng);
  });

  const coordsKey = locs.map(l => `${l.latitude},${l.longitude}`).join("|");

  useEffect(() => {
    if (!mapRef.current || locs.length === 0) return;
    const coords = locs.map(l => ({
      latitude: parseFloat(l.latitude),
      longitude: parseFloat(l.longitude),
    }));
    setTimeout(() => {
      mapRef.current?.fitToCoordinates(coords, {
        edgePadding: { top: 80, right: 60, bottom: 80, left: 60 },
        animated: true,
      });
    }, 300);
  }, [coordsKey]);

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
              {locs.length === 0 ? "No technicians checked in" : `${locs.length} active · refreshes every 10s`}
            </Text>
          </View>
          {isRefetching && <ActivityIndicator size="small" color="#0891B2" style={{ marginRight: 8 }} />}
          <TouchableOpacity onPress={onClose} style={s.closeBtn} activeOpacity={0.7}>
            <Feather name="x" size={20} color={colors.mutedForeground} />
          </TouchableOpacity>
        </View>

        <View style={[s.mapWrapper, { borderColor: colors.border }]}>
          {isLoading ? (
            <View style={s.mapLoading}>
              <ActivityIndicator size="large" color="#0891B2" />
              <Text style={[s.loadingText, { color: colors.mutedForeground }]}>Loading map…</Text>
            </View>
          ) : (
            <MapView
              ref={mapRef}
              provider={PROVIDER_GOOGLE}
              style={s.map}
              initialRegion={PAKISTAN_CENTER}
              showsUserLocation={false}
              showsMyLocationButton={false}
              showsCompass
              showsScale
            >
              {locs.map((loc, idx) => {
                const color = TECH_COLORS[idx % TECH_COLORS.length];
                return (
                  <Marker
                    key={loc.technicianId}
                    coordinate={{
                      latitude: parseFloat(loc.latitude),
                      longitude: parseFloat(loc.longitude),
                    }}
                    tracksViewChanges={false}
                  >
                    <TechMarker color={color} initial={loc.name.trim().charAt(0).toUpperCase()} />
                    <Callout tooltip={false}>
                      <TechCallout loc={loc} color={color} />
                    </Callout>
                  </Marker>
                );
              })}
            </MapView>
          )}
          <View style={s.liveBadge}>
            <View style={s.liveDot} />
            <Text style={s.liveText}>LIVE</Text>
          </View>
        </View>

        {!isLoading && locs.length === 0 && (
          <View style={s.emptyRow}>
            <Feather name="users" size={16} color={colors.mutedForeground} />
            <Text style={[s.emptyText, { color: colors.mutedForeground }]}>
              Technicians appear here after check-in.
            </Text>
            <TouchableOpacity onPress={() => refetch()} activeOpacity={0.75} style={[s.refreshBtn, { borderColor: colors.border }]}>
              <Feather name="refresh-cw" size={13} color="#0891B2" />
              <Text style={s.refreshBtnText}>Refresh</Text>
            </TouchableOpacity>
          </View>
        )}

        {!isLoading && locs.length > 0 && (
          <FlatList
            data={locs}
            keyExtractor={item => item.technicianId}
            contentContainerStyle={s.listContent}
            showsVerticalScrollIndicator={false}
            renderItem={({ item: loc, index: idx }) => {
              const pinColor = TECH_COLORS[idx % TECH_COLORS.length];
              const lat = parseFloat(loc.latitude);
              const lng = parseFloat(loc.longitude);
              return (
                <View style={[s.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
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
            }}
          />
        )}

      </View>
    </Modal>
  );
}

const ms = StyleSheet.create({
  markerOuter: {
    width: 44, height: 44, borderRadius: 22,
    borderWidth: 3, backgroundColor: "white",
    alignItems: "center", justifyContent: "center",
    shadowColor: "#000", shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3, shadowRadius: 4, elevation: 5,
  },
  markerInner: {
    width: 34, height: 34, borderRadius: 17,
    alignItems: "center", justifyContent: "center",
  },
  markerText: { color: "white", fontWeight: "800", fontSize: 15 },
  callout: {
    width: 200, padding: 12, gap: 4,
  },
  calloutName: { fontSize: 14, fontWeight: "700", marginBottom: 3 },
  calloutBadge: {
    alignSelf: "flex-start", borderRadius: 20,
    paddingHorizontal: 8, paddingVertical: 2, borderWidth: 1, marginBottom: 4,
  },
  calloutRow: { fontSize: 12, color: "#555", marginBottom: 2 },
  calloutPing: { fontSize: 12, fontWeight: "600", color: "#10B981", marginTop: 3 },
});

const s = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: "row", alignItems: "center", gap: 10,
    paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1,
  },
  headerIcon: { width: 38, height: 38, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  headerTitle: { fontSize: 16, fontFamily: "Inter_700Bold" },
  headerSub: { fontSize: 12, fontFamily: "Inter_400Regular" },
  closeBtn: { padding: 6 },
  mapWrapper: {
    marginHorizontal: 14, marginTop: 14, borderRadius: 16,
    overflow: "hidden", height: 300, borderWidth: 1,
  },
  map: { flex: 1 },
  mapLoading: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10 },
  loadingText: { fontSize: 14, fontFamily: "Inter_400Regular" },
  liveBadge: {
    position: "absolute", top: 10, right: 10,
    flexDirection: "row", alignItems: "center", gap: 5,
    backgroundColor: "rgba(0,0,0,0.72)", borderRadius: 20,
    paddingHorizontal: 10, paddingVertical: 5,
  },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: "#EF4444" },
  liveText: { color: "white", fontSize: 11, fontFamily: "Inter_700Bold", letterSpacing: 1 },
  emptyRow: {
    flexDirection: "row", alignItems: "center", gap: 8,
    paddingHorizontal: 16, paddingVertical: 14,
  },
  emptyText: { flex: 1, fontSize: 13, fontFamily: "Inter_400Regular" },
  refreshBtn: {
    flexDirection: "row", alignItems: "center", gap: 5,
    paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10, borderWidth: 1,
  },
  refreshBtnText: { fontSize: 12, fontFamily: "Inter_600SemiBold", color: "#0891B2" },
  listContent: { padding: 14, gap: 12 },
  card: {
    borderRadius: 16, borderWidth: 1,
    shadowColor: "#000", shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05, shadowRadius: 6, elevation: 2, overflow: "hidden",
  },
  cardBody: { flexDirection: "row", alignItems: "flex-start", gap: 12, padding: 14 },
  pinDot: { width: 42, height: 42, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  techName: { fontSize: 15, fontFamily: "Inter_700Bold" },
  chip: {
    flexDirection: "row", alignItems: "center", gap: 4,
    paddingHorizontal: 8, paddingVertical: 4, borderRadius: 20,
  },
  chipText: { fontSize: 11, fontFamily: "Inter_500Medium" },
  address: { fontSize: 12, fontFamily: "Inter_400Regular", lineHeight: 17 },
  activeBadge: {
    flexDirection: "row", alignItems: "center", gap: 4,
    paddingHorizontal: 8, paddingVertical: 4, borderRadius: 20,
    borderWidth: 1, alignSelf: "flex-start",
  },
  activeDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: "#10B981" },
  activeBadgeText: { fontSize: 10, fontFamily: "Inter_700Bold", color: "#10B981" },
});
