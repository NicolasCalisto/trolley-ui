import { FontAwesome5 } from "@expo/vector-icons";
import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Pressable, StyleSheet, Text, View } from "react-native";

import { colors, fonts, radius, spacing, TOUCH_TARGET } from "../theme";

interface PurchaseDockProps {
  cartTotal: string;
  estimate: string;
  checkedCount: number;
  onFinish: () => void;
}

export function PurchaseDock({
  cartTotal,
  estimate,
  checkedCount,
  onFinish,
}: PurchaseDockProps) {
  const [open, setOpen] = useState(false);
  const [availableWidth, setAvailableWidth] = useState(0);
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(progress, {
      toValue: open ? 1 : 0,
      duration: 280,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [open, progress]);

  const width = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [
      TOUCH_TARGET,
      Math.max(availableWidth, TOUCH_TARGET),
    ],
  });
  const height = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [TOUCH_TARGET, 148],
  });
  const detailsOpacity = progress.interpolate({
    inputRange: [0.35, 1],
    outputRange: [0, 1],
    extrapolate: "clamp",
  });

  return (
    <View
      style={styles.host}
      onLayout={(event) => setAvailableWidth(event.nativeEvent.layout.width)}
    >
      <Animated.View style={[styles.panel, { width, height }]}>
        <Pressable
          style={styles.toggle}
          onPress={() => setOpen((current) => !current)}
          accessibilityLabel={open ? "Recolher totais" : "Ver totais da compra"}
        >
          <FontAwesome5
            name={open ? "times" : "cash-register"}
            size={16}
            color={colors.onPrimary}
          />
        </Pressable>

        <Animated.View
          style={[styles.details, { opacity: detailsOpacity }]}
          pointerEvents={open ? "auto" : "none"}
        >
          <View style={styles.totalRow}>
            <Text style={styles.label}>No carrinho</Text>
            <Text style={styles.total}>{cartTotal}</Text>
          </View>
          <Text style={styles.estimate}>Estimativa: {estimate}</Text>
          <Pressable
            style={[
              styles.finishButton,
              checkedCount === 0 && styles.disabled,
            ]}
            onPress={onFinish}
            disabled={checkedCount === 0}
          >
            <Text style={styles.finishText}>
              Finalizar compra ({checkedCount})
            </Text>
          </Pressable>
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  host: {
    minHeight: TOUCH_TARGET,
    alignItems: "flex-end",
    justifyContent: "flex-end",
  },
  panel: {
    alignSelf: "flex-end",
    overflow: "hidden",
    borderRadius: radius.card,
    backgroundColor: colors.surface1,
  },
  toggle: {
    position: "absolute",
    right: 0,
    top: 0,
    zIndex: 2,
    width: TOUCH_TARGET,
    height: TOUCH_TARGET,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  details: {
    flex: 1,
    padding: spacing.lg,
    paddingRight: TOUCH_TARGET + spacing.sm,
  },
  totalRow: {
    gap: 2,
  },
  label: {
    fontFamily: fonts.text,
    fontSize: 13,
    color: colors.textSecondary,
  },
  total: {
    fontFamily: fonts.numberBold,
    fontSize: 24,
    color: colors.primary,
  },
  estimate: {
    fontFamily: fonts.text,
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },
  finishButton: {
    minHeight: 44,
    marginTop: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primary,
  },
  finishText: {
    fontFamily: fonts.textBold,
    fontSize: 15,
    color: colors.onPrimary,
  },
  disabled: {
    opacity: 0.5,
  },
});
