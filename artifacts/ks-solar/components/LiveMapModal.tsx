import { Feather } from "@expo/vector-icons";
import { useGetTechnicianLiveLocations } from "@workspace/api-client-react";
import React, { useEffect, useRef } from "react";
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColors } from "@/hooks/useColors";

const TECH_COLORS = [
  "#3B82F6", "#10B981", "#8B5CF6", "#F59E0B",
  "#EF4444", "#06B6D4", "#EC4899", "#84CC16",
];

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

function buildMapHtml(locs: LocEntry[]): string {
  const markers = locs.map((loc, idx) => ({
    id: loc.technicianId,
    lat: parseFloat(loc.latitude),
    lng: parseFloat(loc.longitude),
    name: loc.name,
    color: TECH_COLORS[idx % TECH_COLORS.length],
    status: loc.status,
    checkInAt: loc.checkInAt,
    recordedAt: loc.recordedAt,
    address: loc.address ?? "",
  }));

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { background: #0f172a; }
    #map { width: 100vw; height: 100vh; }
    .pin-label {
      width:36px;height:36px;border-radius:50% 50% 50% 0;
      border:3px solid white;box-shadow:0 3px 10px rgba(0,0,0,0.35);
      display:flex;align-items:center;justify-content:center;
      transform:rotate(-45deg);font-weight:800;font-size:14px;color:white;
      font-family:sans-serif;cursor:pointer;
      transition: transform 0.15s;
    }
    .pin-label:hover { box-shadow:0 4px 16px rgba(0,0,0,0.5); }
    .pin-label span { transform:rotate(45deg); }
    .pulse-ring {
      position:absolute;top:-6px;left:-6px;
      width:48px;height:48px;border-radius:50%;
      animation:pulse 2s ease-out infinite;
      border-width:3px;border-style:solid;
    }
    @keyframes pulse {
      0%   { transform:scale(0.6); opacity:0.9; }
      100% { transform:scale(1.6); opacity:0; }
    }
    .leaflet-popup-content-wrapper {
      border-radius:12px!important;padding:0!important;
      box-shadow:0 8px 24px rgba(0,0,0,0.18)!important;
    }
    .leaflet-popup-content { margin:0!important; }
    .popup-inner { padding:12px 14px;min-width:170px; }
    .popup-name { font-weight:700;font-size:14px;margin-bottom:5px; }
    .popup-badge {
      display:inline-block;font-size:10px;font-weight:700;
      border-radius:20px;padding:2px 8px;margin-bottom:7px;
      background:#10B98115;color:#059669;border:1px solid #10B98140;
    }
    .popup-row { font-size:12px;color:#555;margin-bottom:2px; }
    .popup-ping { font-size:12px;font-weight:600;color:#10B981;margin-top:4px; }
  </style>
</head>
<body>
<div id="map"></div>
<script>
(function() {
  var markersData = ${JSON.stringify(markers)};
  var markerInstances = {};
  var map = L.map('map', { zoomControl: true, attributionControl: false });

  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '© OpenStreetMap'
  }).addTo(map);

  function fmtTime(iso) {
    try {
      return new Date(iso).toLocaleTimeString('en-PK',{hour:'2-digit',minute:'2-digit',hour12:true});
    } catch(e){ return iso; }
  }
  function minsAgo(iso) {
    var diff = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
    if(diff < 1) return 'just now';
    if(diff === 1) return '1 min ago';
    if(diff < 60) return diff + ' min ago';
    return Math.floor(diff/60) + 'h ' + (diff%60) + 'm ago';
  }
  function capitalize(s){ return s.replace(/-/g,' ').replace(/\\b\\w/g,function(c){return c.toUpperCase();}); }

  function makeIcon(color, initial) {
    return L.divIcon({
      className: '',
      html: '<div style="position:relative;">'
        + '<div class="pulse-ring" style="border-color:'+color+'40"></div>'
        + '<div class="pin-label" style="background:'+color+'">'
        + '<span>'+initial+'</span></div></div>',
      iconSize: [36,36],
      iconAnchor: [18,36],
      popupAnchor: [0,-40]
    });
  }

  function makePopup(d) {
    return '<div class="popup-inner">'
      + '<div class="popup-name" style="color:'+d.color+'">'+d.name+'</div>'
      + '<div class="popup-badge">● '+capitalize(d.status)+'</div>'
      + '<div class="popup-row">🕐 In: '+fmtTime(d.checkInAt)+'</div>'
      + '<div class="popup-row">📍 '+d.lat.toFixed(5)+', '+d.lng.toFixed(5)+'</div>'
      + (d.address ? '<div class="popup-row">'+d.address+'</div>' : '')
      + '<div class="popup-ping">📡 '+minsAgo(d.recordedAt)+'</div>'
      + '</div>';
  }

  function setMarkers(data) {
    var latlngs = [];
    data.forEach(function(d) {
      if(isNaN(d.lat)||isNaN(d.lng)) return;
      latlngs.push([d.lat, d.lng]);
      if(markerInstances[d.id]) {
        var el = markerInstances[d.id].getElement();
        if(el) el.style.transition = 'transform 1.8s cubic-bezier(0.4,0,0.2,1)';
        markerInstances[d.id].setLatLng([d.lat, d.lng]);
        markerInstances[d.id].setPopupContent(makePopup(d));
        setTimeout(function(){ if(el) el.style.transition = ''; }, 1900);
      } else {
        var icon = makeIcon(d.color, d.name.trim().charAt(0).toUpperCase());
        var m = L.marker([d.lat,d.lng],{icon:icon})
          .bindPopup(makePopup(d), {maxWidth:220})
          .addTo(map);
        markerInstances[d.id] = m;
      }
    });
    return latlngs;
  }

  var latlngs = setMarkers(markersData);
  if(latlngs.length === 1) {
    map.setView(latlngs[0], 14);
  } else if(latlngs.length > 1) {
    map.fitBounds(latlngs, {padding:[48,48], maxZoom:14});
  } else {
    map.setView([30.3753, 69.3451], 6);
  }

  window.addEventListener('message', function(e) {
    if(!e.data || e.data.type !== 'UPDATE_MARKERS') return;
    setMarkers(e.data.markers);
  });
})();
</script>
</body>
</html>`;
}

interface Props {
  visible: boolean;
  onClose: () => void;
}

export function LiveMapModal({ visible, onClose }: Props) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const refreshIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const mapReadyRef = useRef(false);

  const { data: locations, refetch, isRefetching, isLoading } =
    useGetTechnicianLiveLocations({
      query: { queryKey: ["technician-live-locations"], enabled: visible },
    });

  useEffect(() => {
    if (!visible) {
      if (refreshIntervalRef.current) {
        clearInterval(refreshIntervalRef.current);
        refreshIntervalRef.current = null;
      }
      mapReadyRef.current = false;
      return;
    }
    refetch();
    refreshIntervalRef.current = setInterval(() => { refetch(); }, 30 * 1000);
    return () => {
      if (refreshIntervalRef.current) {
        clearInterval(refreshIntervalRef.current);
        refreshIntervalRef.current = null;
      }
    };
  }, [visible]);

  const locs: LocEntry[] = (locations ?? []).filter(l => {
    const lat = parseFloat(l.latitude);
    const lng = parseFloat(l.longitude);
    return !isNaN(lat) && !isNaN(lng);
  });

  // Send live update to iframe via postMessage (animated markers)
  useEffect(() => {
    if (!mapReadyRef.current) return;
    const iframe = iframeRef.current;
    if (!iframe?.contentWindow) return;
    const markers = locs.map((loc, idx) => ({
      id: loc.technicianId,
      lat: parseFloat(loc.latitude),
      lng: parseFloat(loc.longitude),
      name: loc.name,
      color: TECH_COLORS[idx % TECH_COLORS.length],
      status: loc.status,
      checkInAt: loc.checkInAt,
      recordedAt: loc.recordedAt,
      address: loc.address ?? "",
    }));
    iframe.contentWindow.postMessage({ type: "UPDATE_MARKERS", markers }, "*");
  }, [locations]);

  const htmlContent = buildMapHtml(locs);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View style={[s.root, { backgroundColor: colors.background, paddingTop: insets.top + 8 }]}>
        {/* Header */}
        <View style={[s.header, { borderBottomColor: colors.border, backgroundColor: colors.card }]}>
          <View style={[s.headerIcon, { backgroundColor: "#0891B218" }]}>
            <Feather name="map-pin" size={18} color="#0891B2" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[s.headerTitle, { color: colors.foreground }]}>Live Technician Map</Text>
            <Text style={[s.headerSub, { color: colors.mutedForeground }]}>
              {locs.length === 0
                ? "No technicians checked in"
                : `${locs.length} active · refreshes every 30s`}
            </Text>
          </View>
          {isRefetching && (
            <ActivityIndicator size="small" color="#0891B2" style={{ marginRight: 8 }} />
          )}
          <TouchableOpacity onPress={onClose} style={s.closeBtn} activeOpacity={0.7}>
            <Feather name="x" size={20} color={colors.mutedForeground} />
          </TouchableOpacity>
        </View>

        {isLoading && (
          <View style={s.centered}>
            <ActivityIndicator size="large" color="#0891B2" />
            <Text style={[s.loadingText, { color: colors.mutedForeground }]}>
              Loading locations…
            </Text>
          </View>
        )}

        {!isLoading && locs.length === 0 && (
          <View style={s.centered}>
            <Feather name="map" size={48} color={colors.mutedForeground} />
            <Text style={[s.emptyTitle, { color: colors.foreground }]}>No Active Technicians</Text>
            <Text style={[s.emptySub, { color: colors.mutedForeground }]}>
              Technicians appear here after check-in and first location ping.
            </Text>
            <TouchableOpacity
              style={[s.retryBtn, { backgroundColor: "#0891B218", borderColor: "#0891B244" }]}
              onPress={() => refetch()}
              activeOpacity={0.85}
            >
              <Feather name="refresh-cw" size={14} color="#0891B2" />
              <Text style={[s.retryBtnText, { color: "#0891B2" }]}>Refresh</Text>
            </TouchableOpacity>
          </View>
        )}

        {!isLoading && (
          <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
            {/* Leaflet map in iframe — works on web, bypasses Metro bundling */}
            <View style={s.mapWrapper}>
              {/* @ts-ignore — iframe is a valid DOM element in Expo web */}
              <iframe
                ref={iframeRef}
                srcDoc={htmlContent}
                style={{
                  width: "100%",
                  height: "100%",
                  border: "none",
                  borderRadius: 0,
                  display: "block",
                }}
                onLoad={() => { mapReadyRef.current = true; }}
                title="Live Technician Map"
                sandbox="allow-scripts"
              />
              {/* LIVE badge overlay */}
              <View style={s.liveBadge}>
                <View style={s.liveDot} />
                <Text style={s.liveText}>LIVE</Text>
              </View>
            </View>

            {/* Tech cards below map */}
            {locs.length > 0 && (
              <View style={s.listContent}>
                {locs.map((loc, idx) => {
                  const pinColor = TECH_COLORS[idx % TECH_COLORS.length];
                  const lat = parseFloat(loc.latitude);
                  const lng = parseFloat(loc.longitude);
                  return (
                    <View
                      key={loc.technicianId}
                      style={[s.card, { backgroundColor: colors.card, borderColor: colors.border }]}
                    >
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
                              <Text style={[s.chipText, { color: colors.mutedForeground }]}>
                                In {formatTime(loc.checkInAt)}
                              </Text>
                            </View>
                            <View style={[s.chip, { backgroundColor: "#10B98115" }]}>
                              <Feather name="radio" size={10} color="#10B981" />
                              <Text style={[s.chipText, { color: "#10B981" }]}>
                                {minutesAgo(loc.recordedAt)}
                              </Text>
                            </View>
                            {!isNaN(lat) && !isNaN(lng) && (
                              <View style={[s.chip, { backgroundColor: colors.muted }]}>
                                <Feather name="crosshair" size={10} color={colors.mutedForeground} />
                                <Text style={[s.chipText, { color: colors.mutedForeground }]}>
                                  {lat.toFixed(4)}, {lng.toFixed(4)}
                                </Text>
                              </View>
                            )}
                          </View>
                          {loc.address ? (
                            <Text
                              style={[s.address, { color: colors.mutedForeground }]}
                              numberOfLines={2}
                            >
                              📍 {loc.address}
                            </Text>
                          ) : null}
                        </View>
                        <View style={[s.activeBadge, { backgroundColor: "#10B98115", borderColor: "#10B98144" }]}>
                          <View style={s.activeDot} />
                          <Text style={s.activeBadgeText}>
                            {loc.status.replace(/-/g, " ").replace(/\b\w/g, c => c.toUpperCase())}
                          </Text>
                        </View>
                      </View>
                    </View>
                  );
                })}
              </View>
            )}
          </ScrollView>
        )}
      </View>
    </Modal>
  );
}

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
  centered: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32, gap: 12 },
  loadingText: { fontSize: 14, fontFamily: "Inter_400Regular", marginTop: 8 },
  emptyTitle: { fontSize: 18, fontFamily: "Inter_700Bold", textAlign: "center" },
  emptySub: { fontSize: 13, fontFamily: "Inter_400Regular", textAlign: "center", lineHeight: 20 },
  retryBtn: {
    flexDirection: "row", alignItems: "center", gap: 6,
    paddingHorizontal: 16, paddingVertical: 10, borderRadius: 10, borderWidth: 1, marginTop: 4,
  },
  retryBtnText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  mapWrapper: {
    marginHorizontal: 14,
    marginTop: 14,
    borderRadius: 16,
    overflow: "hidden",
    height: 360,
    borderWidth: 1,
    borderColor: "#0891B222",
  },
  liveBadge: {
    position: "absolute",
    top: 10,
    right: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(0,0,0,0.72)",
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 5,
    zIndex: 1000,
  },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: "#EF4444" },
  liveText: { color: "white", fontSize: 11, fontFamily: "Inter_700Bold", letterSpacing: 1 },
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
    paddingHorizontal: 8, paddingVertical: 4, borderRadius: 20, borderWidth: 1, alignSelf: "flex-start",
  },
  activeDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: "#10B981" },
  activeBadgeText: { fontSize: 10, fontFamily: "Inter_700Bold", color: "#10B981" },
});
