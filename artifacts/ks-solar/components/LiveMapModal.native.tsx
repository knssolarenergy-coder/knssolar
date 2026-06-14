import { Feather } from "@expo/vector-icons";
import { useGetTechnicianLiveLocations } from "@workspace/api-client-react";
import React, { useEffect, useRef } from "react";
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import WebView from "react-native-webview";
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
  <meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    *{box-sizing:border-box;margin:0;padding:0;}
    body{background:#f8fafc;}
    #map{width:100vw;height:100vh;}
    .pin-wrap{position:relative;width:36px;height:36px;}
    .pulse-ring{
      position:absolute;top:-6px;left:-6px;
      width:48px;height:48px;border-radius:50%;
      animation:pulse 2s ease-out infinite;
      border-width:3px;border-style:solid;
    }
    @keyframes pulse{0%{transform:scale(0.6);opacity:0.9;}100%{transform:scale(1.6);opacity:0;}}
    .pin-label{
      width:36px;height:36px;border-radius:50% 50% 50% 0;
      border:3px solid white;box-shadow:0 3px 10px rgba(0,0,0,0.35);
      display:flex;align-items:center;justify-content:center;
      transform:rotate(-45deg);font-weight:800;font-size:14px;color:white;
      font-family:sans-serif;
    }
    .pin-label span{transform:rotate(45deg);}
    .leaflet-popup-content-wrapper{border-radius:12px!important;padding:0!important;box-shadow:0 8px 24px rgba(0,0,0,0.18)!important;}
    .leaflet-popup-content{margin:0!important;}
    .popup-inner{padding:12px 14px;min-width:170px;}
    .popup-name{font-weight:700;font-size:14px;margin-bottom:5px;}
    .popup-badge{display:inline-block;font-size:10px;font-weight:700;border-radius:20px;padding:2px 8px;margin-bottom:7px;background:#10B98115;color:#059669;border:1px solid #10B98140;}
    .popup-row{font-size:12px;color:#555;margin-bottom:3px;}
    .popup-ping{font-size:12px;font-weight:600;color:#10B981;margin-top:4px;}
    .leaflet-control-zoom{border-radius:10px!important;overflow:hidden;border:none!important;box-shadow:0 2px 12px rgba(0,0,0,0.15)!important;}
    .leaflet-control-zoom a{border-radius:0!important;border:none!important;}
  </style>
</head>
<body>
<div id="map"></div>
<script>
(function(){
  var markersData=${JSON.stringify(markers)};
  var markerMap={};
  var map=L.map('map',{zoomControl:true,attributionControl:false});
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{
    maxZoom:19,attribution:'© OSM'
  }).addTo(map);

  function fmtTime(iso){
    try{return new Date(iso).toLocaleTimeString('en-PK',{hour:'2-digit',minute:'2-digit',hour12:true});}
    catch(e){return iso;}
  }
  function minsAgo(iso){
    var diff=Math.floor((Date.now()-new Date(iso).getTime())/60000);
    if(diff<1)return 'just now';
    if(diff===1)return '1 min ago';
    if(diff<60)return diff+' min ago';
    return Math.floor(diff/60)+'h '+(diff%60)+'m ago';
  }
  function cap(s){return s.replace(/-/g,' ').replace(/\\b\\w/g,function(c){return c.toUpperCase();});}

  function makeIcon(color,initial){
    return L.divIcon({
      className:'',
      html:'<div class="pin-wrap"><div class="pulse-ring" style="border-color:'+color+'55"></div>'
        +'<div class="pin-label" style="background:'+color+'"><span>'+initial+'</span></div></div>',
      iconSize:[36,36],iconAnchor:[18,36],popupAnchor:[0,-42]
    });
  }
  function makePopup(d){
    return '<div class="popup-inner">'
      +'<div class="popup-name" style="color:'+d.color+'">'+d.name+'</div>'
      +'<div class="popup-badge">● '+cap(d.status)+'</div>'
      +'<div class="popup-row">🕐 In: '+fmtTime(d.checkInAt)+'</div>'
      +'<div class="popup-row">📍 '+d.lat.toFixed(5)+', '+d.lng.toFixed(5)+'</div>'
      +(d.address?'<div class="popup-row">'+d.address+'</div>':'')
      +'<div class="popup-ping">📡 '+minsAgo(d.recordedAt)+'</div>'
      +'</div>';
  }

  function setMarkers(data){
    var latlngs=[];
    data.forEach(function(d){
      if(isNaN(d.lat)||isNaN(d.lng))return;
      latlngs.push([d.lat,d.lng]);
      if(markerMap[d.id]){
        markerMap[d.id].setLatLng([d.lat,d.lng]);
        markerMap[d.id].setPopupContent(makePopup(d));
      } else {
        var m=L.marker([d.lat,d.lng],{icon:makeIcon(d.color,d.name.trim().charAt(0).toUpperCase())})
          .bindPopup(makePopup(d),{maxWidth:220}).addTo(map);
        markerMap[d.id]=m;
      }
    });
    return latlngs;
  }

  var latlngs=setMarkers(markersData);
  if(latlngs.length===1){map.setView(latlngs[0],14);}
  else if(latlngs.length>1){map.fitBounds(latlngs,{padding:[52,52],maxZoom:14});}
  else{map.setView([30.3753,69.3451],6);}

  window.updateMarkers=function(data){setMarkers(data);};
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
  const webViewRef = useRef<WebView | null>(null);
  const refreshIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const mapReadyRef = useRef(false);

  const { data: locations, refetch, isRefetching, isLoading } =
    useGetTechnicianLiveLocations({
      query: { queryKey: ["technician-live-locations"], enabled: visible },
    });

  useEffect(() => {
    if (!visible) {
      if (refreshIntervalRef.current) { clearInterval(refreshIntervalRef.current); refreshIntervalRef.current = null; }
      mapReadyRef.current = false;
      return;
    }
    refetch();
    refreshIntervalRef.current = setInterval(() => { refetch(); }, 15 * 1000);
    return () => {
      if (refreshIntervalRef.current) { clearInterval(refreshIntervalRef.current); refreshIntervalRef.current = null; }
    };
  }, [visible]);

  const locs: LocEntry[] = (locations ?? []).filter(l => {
    const lat = parseFloat(l.latitude);
    const lng = parseFloat(l.longitude);
    return !isNaN(lat) && !isNaN(lng);
  });

  useEffect(() => {
    if (!mapReadyRef.current) return;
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
    const js = `window.updateMarkers(${JSON.stringify(markers)});true;`;
    webViewRef.current?.injectJavaScript(js);
  }, [locations]);

  const htmlContent = buildMapHtml(locs);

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
              {locs.length === 0 ? "No technicians checked in" : `${locs.length} active · refreshes every 15s`}
            </Text>
          </View>
          {isRefetching && <ActivityIndicator size="small" color="#0891B2" style={{ marginRight: 8 }} />}
          <TouchableOpacity onPress={onClose} style={s.closeBtn} activeOpacity={0.7}>
            <Feather name="x" size={20} color={colors.mutedForeground} />
          </TouchableOpacity>
        </View>

        <FlatList
          data={locs}
          keyExtractor={item => item.technicianId}
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={() => (
            <View>
              <View style={[s.mapWrapper, { borderColor: colors.border }]}>
                {isLoading ? (
                  <View style={s.mapLoading}>
                    <ActivityIndicator size="large" color="#0891B2" />
                    <Text style={[s.loadingText, { color: colors.mutedForeground }]}>Loading map…</Text>
                  </View>
                ) : (
                  <WebView
                    ref={webViewRef}
                    source={{ html: htmlContent }}
                    style={s.map}
                    javaScriptEnabled
                    domStorageEnabled
                    originWhitelist={["*"]}
                    mixedContentMode="always"
                    scalesPageToFit={false}
                    scrollEnabled={false}
                    onLoad={() => { mapReadyRef.current = true; }}
                  />
                )}
                <View style={s.liveBadge} pointerEvents="none">
                  <View style={s.liveDot} />
                  <Text style={s.liveText}>LIVE</Text>
                </View>
              </View>

              {!isLoading && locs.length === 0 && (
                <View style={[s.emptyCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                  <Feather name="map" size={32} color={colors.mutedForeground} />
                  <Text style={[s.emptyTitle, { color: colors.foreground }]}>No Active Technicians</Text>
                  <Text style={[s.emptySub, { color: colors.mutedForeground }]}>
                    Technicians appear here after check-in and first location ping.
                  </Text>
                  <TouchableOpacity onPress={() => refetch()} style={[s.refreshBtn, { backgroundColor: "#0891B218", borderColor: "#0891B244" }]} activeOpacity={0.8}>
                    <Feather name="refresh-cw" size={13} color="#0891B2" />
                    <Text style={s.refreshBtnText}>Refresh</Text>
                  </TouchableOpacity>
                </View>
              )}

              {!isLoading && locs.length > 0 && (
                <Text style={[s.sectionLabel, { color: colors.mutedForeground }]}>
                  {locs.length} Technician{locs.length > 1 ? "s" : ""} Online
                </Text>
              )}
            </View>
          )}
          contentContainerStyle={s.listContent}
          renderItem={({ item: loc, index: idx }) => {
            const pinColor = TECH_COLORS[idx % TECH_COLORS.length];
            const lat = parseFloat(loc.latitude);
            const lng = parseFloat(loc.longitude);
            return (
              <View style={[s.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <View style={{ height: 3, backgroundColor: pinColor, borderTopLeftRadius: 14, borderTopRightRadius: 14 }} />
                <View style={s.cardBody}>
                  <View style={[s.avatar, { backgroundColor: pinColor + "22" }]}>
                    <Text style={[s.avatarText, { color: pinColor }]}>
                      {loc.name.trim().charAt(0).toUpperCase()}
                    </Text>
                  </View>
                  <View style={{ flex: 1, gap: 4 }}>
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
                    {loc.address ? (
                      <Text style={[s.address, { color: colors.mutedForeground }]} numberOfLines={2}>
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
          }}
        />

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
  mapWrapper: {
    marginHorizontal: 14, marginTop: 14, borderRadius: 16,
    overflow: "hidden", height: 310, borderWidth: 1,
  },
  map: { flex: 1, backgroundColor: "#f8fafc" },
  mapLoading: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10, backgroundColor: "#f8fafc" },
  loadingText: { fontSize: 14, fontFamily: "Inter_400Regular" },
  liveBadge: {
    position: "absolute", top: 10, right: 10,
    flexDirection: "row", alignItems: "center", gap: 5,
    backgroundColor: "rgba(0,0,0,0.72)", borderRadius: 20,
    paddingHorizontal: 10, paddingVertical: 5,
  },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: "#EF4444" },
  liveText: { color: "white", fontSize: 11, fontFamily: "Inter_700Bold", letterSpacing: 1 },
  emptyCard: {
    margin: 14, marginTop: 14, borderRadius: 16, borderWidth: 1,
    alignItems: "center", padding: 32, gap: 10,
  },
  emptyTitle: { fontSize: 17, fontFamily: "Inter_700Bold", textAlign: "center" },
  emptySub: { fontSize: 13, fontFamily: "Inter_400Regular", textAlign: "center", lineHeight: 20 },
  refreshBtn: {
    flexDirection: "row", alignItems: "center", gap: 6,
    paddingHorizontal: 16, paddingVertical: 10, borderRadius: 10, borderWidth: 1, marginTop: 4,
  },
  refreshBtnText: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: "#0891B2" },
  sectionLabel: {
    fontSize: 12, fontFamily: "Inter_600SemiBold",
    paddingHorizontal: 16, paddingTop: 18, paddingBottom: 6,
    textTransform: "uppercase", letterSpacing: 0.5,
  },
  listContent: { paddingBottom: 28 },
  card: {
    marginHorizontal: 14, marginBottom: 10,
    borderRadius: 14, borderWidth: 1,
    shadowColor: "#000", shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05, shadowRadius: 6, elevation: 2, overflow: "hidden",
  },
  cardBody: { flexDirection: "row", alignItems: "flex-start", gap: 12, padding: 14 },
  avatar: { width: 42, height: 42, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  avatarText: { fontSize: 18, fontFamily: "Inter_700Bold" },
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
