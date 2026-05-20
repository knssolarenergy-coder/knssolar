import { Feather } from "@expo/vector-icons";
import { useGetBookingStats } from "@workspace/api-client-react";
import { router } from "expo-router";
import React from "react";
import {
  Image,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColors } from "@/hooks/useColors";

export default function HomeScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { data: stats } = useGetBookingStats();

  const topPad = Platform.OS === "web" ? 67 : insets.top;

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={{ paddingBottom: Platform.OS === "web" ? 34 : insets.bottom + 100 }}
      showsVerticalScrollIndicator={false}
    >
      <View style={[styles.hero, { paddingTop: topPad + 20 }]}>
        <View style={styles.logoRow}>
          <View style={[styles.logoCircle, { backgroundColor: "#FFFFFF22" }]}>
            <Feather name="sun" size={32} color="#FFFFFF" />
          </View>
          <View>
            <Text style={styles.brandName}>K&S Solar Energy</Text>
            <Text style={styles.brandTagline}>Powering Pakistan's Future</Text>
          </View>
        </View>
        <Text style={styles.heroTitle}>Your Solar Partner</Text>
        <Text style={styles.heroSub}>
          Monitor your inverter status and book solar panel cleaning with ease.
        </Text>
      </View>

      {stats ? (
        <View style={styles.statsRow}>
          <View style={[styles.statCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.statNumber, { color: colors.primary }]}>{stats.total}</Text>
            <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Total Orders</Text>
          </View>
          <View style={[styles.statCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.statNumber, { color: "#F59E0B" }]}>{stats.pending}</Text>
            <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Pending</Text>
          </View>
          <View style={[styles.statCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.statNumber, { color: colors.accent }]}>{stats.completed}</Text>
            <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Completed</Text>
          </View>
        </View>
      ) : null}

      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Our Services</Text>

        <TouchableOpacity
          style={[styles.serviceCard, { backgroundColor: colors.secondary }]}
          onPress={() => router.push("/(tabs)/inverter")}
          activeOpacity={0.85}
        >
          <View style={styles.serviceCardContent}>
            <View style={[styles.serviceIcon, { backgroundColor: "#FFFFFF22" }]}>
              <Feather name="activity" size={28} color="#FFFFFF" />
            </View>
            <View style={styles.serviceText}>
              <Text style={styles.serviceCardTitle}>Inverter Online Status</Text>
              <Text style={styles.serviceCardSub}>
                Check your inverter status from Livoltek, Solis, GoodWe, Huawei, and more
              </Text>
            </View>
          </View>
          <View style={styles.serviceArrow}>
            <Feather name="chevron-right" size={22} color="#FFFFFF" />
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.serviceCard, { backgroundColor: colors.primary }]}
          onPress={() => router.push("/(tabs)/booking")}
          activeOpacity={0.85}
        >
          <View style={styles.serviceCardContent}>
            <View style={[styles.serviceIcon, { backgroundColor: "#FFFFFF22" }]}>
              <Feather name="droplet" size={28} color="#FFFFFF" />
            </View>
            <View style={styles.serviceText}>
              <Text style={styles.serviceCardTitle}>Solar Panel Washing</Text>
              <Text style={styles.serviceCardSub}>
                Book a professional panel cleaning service at your location
              </Text>
            </View>
          </View>
          <View style={styles.serviceArrow}>
            <Feather name="chevron-right" size={22} color="#FFFFFF" />
          </View>
        </TouchableOpacity>
      </View>

      <View style={[styles.whyCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Why Clean Solar Panels?</Text>
        <View style={styles.whyList}>
          {[
            { icon: "trending-up" as const, text: "Up to 30% efficiency boost after cleaning" },
            { icon: "shield" as const, text: "Extends panel lifespan significantly" },
            { icon: "dollar-sign" as const, text: "Saves money on electricity bills" },
            { icon: "sun" as const, text: "Maximum energy output year-round" },
          ].map((item, i) => (
            <View key={i} style={styles.whyItem}>
              <View style={[styles.whyIconCircle, { backgroundColor: colors.primary + "18" }]}>
                <Feather name={item.icon} size={16} color={colors.primary} />
              </View>
              <Text style={[styles.whyText, { color: colors.foreground }]}>{item.text}</Text>
            </View>
          ))}
        </View>
      </View>

      <View style={[styles.contactCard, { backgroundColor: colors.secondary }]}>
        <Text style={styles.contactTitle}>Contact Us</Text>
        <View style={styles.contactRow}>
          <Feather name="phone" size={16} color="#FFFFFF" />
          <Text style={styles.contactText}>+92 300 0000000</Text>
        </View>
        <View style={styles.contactRow}>
          <Feather name="mail" size={16} color="#FFFFFF" />
          <Text style={styles.contactText}>info@kssolar.pk</Text>
        </View>
        <View style={styles.contactRow}>
          <Feather name="map-pin" size={16} color="#FFFFFF" />
          <Text style={styles.contactText}>Pakistan</Text>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  hero: {
    backgroundColor: "#1E3A5F",
    paddingHorizontal: 20,
    paddingBottom: 28,
  },
  logoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 20,
  },
  logoCircle: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  brandName: {
    color: "#FFFFFF",
    fontSize: 18,
    fontFamily: "Inter_700Bold",
  },
  brandTagline: {
    color: "#FFFFFF88",
    fontSize: 12,
    fontFamily: "Inter_400Regular",
  },
  heroTitle: {
    color: "#FFFFFF",
    fontSize: 30,
    fontFamily: "Inter_700Bold",
    lineHeight: 36,
  },
  heroSub: {
    color: "#FFFFFFCC",
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    marginTop: 8,
    lineHeight: 22,
  },
  statsRow: {
    flexDirection: "row",
    paddingHorizontal: 16,
    paddingVertical: 16,
    gap: 10,
  },
  statCard: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  statNumber: {
    fontSize: 24,
    fontFamily: "Inter_700Bold",
  },
  statLabel: {
    fontSize: 11,
    fontFamily: "Inter_500Medium",
    marginTop: 2,
  },
  section: {
    paddingHorizontal: 16,
    paddingBottom: 16,
    gap: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontFamily: "Inter_700Bold",
    marginBottom: 4,
  },
  serviceCard: {
    borderRadius: 18,
    padding: 18,
    flexDirection: "row",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 5,
  },
  serviceCardContent: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  serviceIcon: {
    width: 56,
    height: 56,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  serviceText: {
    flex: 1,
    gap: 4,
  },
  serviceCardTitle: {
    color: "#FFFFFF",
    fontSize: 16,
    fontFamily: "Inter_700Bold",
  },
  serviceCardSub: {
    color: "#FFFFFFBB",
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    lineHeight: 18,
  },
  serviceArrow: {
    marginLeft: 8,
  },
  whyCard: {
    margin: 16,
    borderRadius: 18,
    borderWidth: 1,
    padding: 18,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  whyList: {
    gap: 12,
    marginTop: 8,
  },
  whyItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  whyIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  whyText: {
    flex: 1,
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    lineHeight: 20,
  },
  contactCard: {
    marginHorizontal: 16,
    marginBottom: 16,
    borderRadius: 18,
    padding: 18,
    gap: 10,
  },
  contactTitle: {
    color: "#FFFFFF",
    fontSize: 16,
    fontFamily: "Inter_700Bold",
    marginBottom: 4,
  },
  contactRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  contactText: {
    color: "#FFFFFFCC",
    fontSize: 14,
    fontFamily: "Inter_400Regular",
  },
});
