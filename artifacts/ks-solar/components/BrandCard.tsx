import { Feather } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useColors } from "@/hooks/useColors";

interface Brand {
  id: string;
  name: string;
  country: string;
  portalUrl: string;
  iconName: keyof typeof Feather.glyphMap;
  color: string;
}

interface BrandCardProps {
  brand: Brand;
  onPress: (brand: Brand) => void;
}

export function BrandCard({ brand, onPress }: BrandCardProps) {
  const colors = useColors();

  return (
    <TouchableOpacity
      style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}
      onPress={() => onPress(brand)}
      activeOpacity={0.75}
    >
      <View style={[styles.iconContainer, { backgroundColor: brand.color + "18" }]}>
        <Feather name={brand.iconName} size={28} color={brand.color} />
      </View>
      <Text style={[styles.brandName, { color: colors.foreground }]}>{brand.name}</Text>
      <Text style={[styles.country, { color: colors.mutedForeground }]}>{brand.country}</Text>
      <View style={[styles.viewBtn, { backgroundColor: colors.primary }]}>
        <Text style={styles.viewBtnText}>View Status</Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    width: "47%",
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    alignItems: "center",
    gap: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  iconContainer: {
    width: 60,
    height: 60,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  brandName: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    textAlign: "center",
  },
  country: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
  },
  viewBtn: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    marginTop: 4,
  },
  viewBtnText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
  },
});

export type { Brand };
