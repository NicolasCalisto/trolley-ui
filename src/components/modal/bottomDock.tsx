import { FontAwesome5 } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { type ReactNode, useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { colors, fonts, radius, spacing, TOUCH_TARGET } from "../../theme";

type Destination =
  | "/tabs/home"
  | "/tabs/newList"
  | "/tabs/favorites"
  | "/tabs/finished";

// Mesmas rotas, ícones e rótulos da barra de abas da Home.
const TABS: { label: string; icon: string; path: Destination }[] = [
  { label: "Cestinhas", icon: "shopping-basket", path: "/tabs/home" },
  { label: "Nova Cestinha", icon: "plus", path: "/tabs/newList" },
  { label: "Favoritos", icon: "heart", path: "/tabs/favorites" },
  { label: "Compras Feitas", icon: "receipt", path: "/tabs/finished" },
];

const CLOSED_SIZE = TOUCH_TARGET;
const OPEN_HEIGHT = 64;
const SAFE_BOTTOM_EXTRA = 8;

interface BottomDockProps {
  active: Destination;
  children?: ReactNode;
}

/**
 * Rodapé padrão das telas fora das abas: botão de menu à esquerda e o conteúdo
 * da tela (total, ação principal) ao lado. Ao abrir, o botão se expande para a
 * direita e vira a barra de navegação da Home.
 */
export function BottomDock({ active, children }: BottomDockProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const [width, setWidth] = useState(0);
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(progress, {
      toValue: open ? 1 : 0,
      duration: 320,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [open, progress]);

  const panelWidth = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [CLOSED_SIZE, Math.max(width - spacing.screen * 2, CLOSED_SIZE)],
  });
  const panelHeight = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [CLOSED_SIZE, OPEN_HEIGHT],
  });
  const contentOpacity = progress.interpolate({
    inputRange: [0, 0.5],
    outputRange: [1, 0],
    extrapolate: "clamp",
  });
  const contentShift = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 32],
  });
  const tabsOpacity = progress.interpolate({
    inputRange: [0.55, 1],
    outputRange: [0, 1],
    extrapolate: "clamp",
  });
  const tabsShift = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [-16, 0],
  });
  const barsRotate = progress.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "90deg"],
  });
  const closeRotate = progress.interpolate({
    inputRange: [0, 1],
    outputRange: ["-90deg", "0deg"],
  });
  const barsOpacity = progress.interpolate({
    inputRange: [0, 0.5],
    outputRange: [1, 0],
    extrapolate: "clamp",
  });
  const closeOpacity = progress.interpolate({
    inputRange: [0.5, 1],
    outputRange: [0, 1],
    extrapolate: "clamp",
  });

  return (
    <View
      style={[
        styles.dock,
        { paddingBottom: spacing.lg + insets.bottom + SAFE_BOTTOM_EXTRA },
      ]}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
    >
      <View style={styles.row}>
        <View style={styles.spacer} />
        <Animated.View
          style={[
            styles.content,
            {
              opacity: contentOpacity,
              transform: [{ translateX: contentShift }],
            },
          ]}
          pointerEvents={open ? "none" : "auto"}
        >
          {children}
        </Animated.View>
      </View>

      <Animated.View
        style={[
          styles.panel,
          {
            width: panelWidth,
            height: panelHeight,
            bottom: spacing.lg + insets.bottom + SAFE_BOTTOM_EXTRA,
          },
        ]}
      >
        <TouchableOpacity
          style={styles.toggle}
          onPress={() => setOpen((current) => !current)}
          accessibilityLabel={open ? "Fechar menu" : "Abrir menu"}
          activeOpacity={0.7}
        >
          <Animated.View
            style={[
              styles.icon,
              { opacity: barsOpacity, transform: [{ rotate: barsRotate }] },
            ]}
          >
            <FontAwesome5 name="bars" size={18} color={colors.text} />
          </Animated.View>
          <Animated.View
            style={[
              styles.icon,
              { opacity: closeOpacity, transform: [{ rotate: closeRotate }] },
            ]}
          >
            <FontAwesome5 name="times" size={18} color={colors.text} />
          </Animated.View>
        </TouchableOpacity>

        <Animated.View
          style={[
            styles.tabs,
            { opacity: tabsOpacity, transform: [{ translateX: tabsShift }] },
          ]}
          pointerEvents={open ? "auto" : "none"}
        >
          {TABS.map((tab) => {
            const focused = tab.path === active;
            return (
              <TouchableOpacity
                key={tab.path}
                style={focused ? styles.activeTab : styles.inactiveTab}
                onPress={() => {
                  setOpen(false);
                  router.navigate(tab.path);
                }}
                accessibilityLabel={tab.label}
              >
                <FontAwesome5
                  name={tab.icon}
                  size={18}
                  color={focused ? colors.onPrimary : colors.textSecondary}
                />
                {focused && (
                  <Text style={styles.activeLabel} numberOfLines={1}>
                    {tab.label}
                  </Text>
                )}
              </TouchableOpacity>
            );
          })}
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  dock: {
    flexShrink: 0,
    paddingHorizontal: spacing.screen,
    justifyContent: "flex-end",
  },
  row: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: spacing.md,
    minHeight: CLOSED_SIZE,
  },
  spacer: {
    width: CLOSED_SIZE,
  },
  content: {
    flex: 1,
  },
  panel: {
    position: "absolute",
    left: spacing.screen,
    flexDirection: "row",
    alignItems: "center",
    overflow: "hidden",
    backgroundColor: colors.surface1,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
  },
  toggle: {
    width: CLOSED_SIZE - 2,
    height: CLOSED_SIZE - 2,
    alignItems: "center",
    justifyContent: "center",
  },
  icon: {
    position: "absolute",
  },
  tabs: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    paddingRight: spacing.sm,
  },
  activeTab: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.primary,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    flexShrink: 1,
  },
  activeLabel: {
    fontFamily: fonts.textMedium,
    fontSize: 13,
    color: colors.onPrimary,
    flexShrink: 1,
  },
  inactiveTab: {
    padding: spacing.md,
    alignItems: "center",
    justifyContent: "center",
  },
});
