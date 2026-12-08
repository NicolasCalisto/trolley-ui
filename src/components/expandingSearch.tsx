import { FontAwesome5 } from "@expo/vector-icons";
import { type ComponentRef, useEffect, useRef } from "react";
import {
  Animated,
  Easing,
  StyleSheet,
  TextInput,
  TouchableOpacity,
} from "react-native";

import { colors, radius, spacing, typography, TOUCH_TARGET } from "../theme";

interface ExpandingSearchProps {
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  value: string;
  onChangeText: (text: string) => void;
  // Largura total disponível quando aberta.
  openWidth: number;
  placeholder?: string;
}

/** Botão de lupa que se expande para a esquerda e vira a barra de busca. */
export function ExpandingSearch({
  open,
  onOpen,
  onClose,
  value,
  onChangeText,
  openWidth,
  placeholder = "Buscar item para adicionar",
}: ExpandingSearchProps) {
  const progress = useRef(new Animated.Value(0)).current;
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);

  useEffect(() => {
    Animated.timing(progress, {
      toValue: open ? 1 : 0,
      duration: 320,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start(({ finished }) => {
      if (finished && open) inputRef.current?.focus();
    });
  }, [open, progress]);

  const width = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [TOUCH_TARGET, Math.max(openWidth, TOUCH_TARGET)],
  });
  const background = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [colors.surface2, colors.surface1],
  });
  const contentOpacity = progress.interpolate({
    inputRange: [0.5, 1],
    outputRange: [0, 1],
    extrapolate: "clamp",
  });

  return (
    <Animated.View
      style={[styles.container, { width, backgroundColor: background }]}
    >
      <TouchableOpacity
        style={styles.icon}
        onPress={open ? undefined : onOpen}
        disabled={open}
        accessibilityLabel="Buscar item"
        activeOpacity={0.7}
      >
        <FontAwesome5
          name="search"
          size={16}
          color={open ? colors.textSecondary : colors.text}
        />
      </TouchableOpacity>

      <Animated.View
        style={[styles.field, { opacity: contentOpacity }]}
        pointerEvents={open ? "auto" : "none"}
      >
        <TextInput
          ref={inputRef}
          style={styles.input}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.textSecondary}
          autoCorrect={false}
          returnKeyType="search"
        />
        <TouchableOpacity
          onPress={onClose}
          hitSlop={12}
          accessibilityLabel="Fechar busca"
        >
          <FontAwesome5 name="times" size={16} color={colors.textSecondary} />
        </TouchableOpacity>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: TOUCH_TARGET,
    flexDirection: "row",
    alignItems: "center",
    borderRadius: radius.input,
    overflow: "hidden",
  },
  icon: {
    width: TOUCH_TARGET,
    height: TOUCH_TARGET,
    alignItems: "center",
    justifyContent: "center",
  },
  field: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingRight: spacing.lg,
  },
  input: {
    flex: 1,
    ...typography.body,
    color: colors.text,
  },
});
