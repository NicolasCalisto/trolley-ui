import CustomButton from "@/components/customButton";
import CustomInput from "@/components/customInput";
import { createList } from "@/services/lists";
import { colors, radius, spacing, TOUCH_TARGET, typography } from "@/theme";
import { errorMessage } from "@/theme/listStatus";
import { FontAwesome5 } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const suggestedName = () =>
  `Cestinha de ${new Date().toLocaleDateString("pt-BR")}`;

export default function NewList() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [name, setName] = useState(suggestedName());
  const [creating, setCreating] = useState(false);

  const handleSubmit = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      Alert.alert("Quase lá", "Dê um nome para a sua cestinha.");
      return;
    }

    try {
      setCreating(true);
      const list = await createList(trimmed);
      router.replace({
        pathname: "/listCreated",
        params: { listId: String(list.id) },
      });
    } catch (error) {
      Alert.alert("Ops", errorMessage(error));
      console.error("Erro ao criar a cestinha:", error);
    } finally {
      setCreating(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.overlay}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <Pressable style={StyleSheet.absoluteFill} onPress={() => router.back()} />
      <ScrollView
        style={[styles.sheet, { paddingBottom: insets.bottom + spacing.xl }]}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        bounces={false}
      >
        <View style={styles.indicator} />
        <View style={styles.header}>
          <Text style={styles.title}>Nova cestinha</Text>
          <Pressable
            style={styles.closeButton}
            onPress={() => router.back()}
            accessibilityLabel="Fechar"
          >
            <FontAwesome5
              name="times"
              size={18}
              color={colors.textSecondary}
            />
          </Pressable>
        </View>
        <Text style={styles.subtitle}>
          Dê um nome pra ela e já pode começar a encher.
        </Text>

        <View style={styles.form}>
          <Text style={styles.label}>Nome da cestinha</Text>
          <CustomInput
            style={styles.nameInput}
            containerStyle={styles.nameInputContainer}
            value={name}
            onChangeText={setName}
            placeholder="Ex.: Compras do mês"
            autoFocus
            maxLength={60}
            returnKeyType="done"
            onSubmitEditing={handleSubmit}
          />
        </View>

        <View style={styles.footer}>
          {creating ? (
            <ActivityIndicator size="large" color={colors.primary} />
          ) : (
            <CustomButton
              title="Criar cestinha"
              type="primary"
              style={styles.button}
              onPress={handleSubmit}
            />
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "flex-end",
  },
  sheet: {
    flexGrow: 0,
    maxHeight: "82%",
    backgroundColor: colors.surface1,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
  },
  content: {
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.md,
    paddingBottom: spacing.xl,
  },
  indicator: {
    width: 40,
    height: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.border,
    alignSelf: "center",
    marginBottom: spacing.lg,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  closeButton: {
    width: TOUCH_TARGET,
    height: TOUCH_TARGET,
    justifyContent: "center",
    alignItems: "center",
  },
  title: {
    ...typography.screenTitle,
    color: colors.text,
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: spacing.sm,
  },
  form: {
    marginTop: spacing.xxl,
    gap: spacing.md,
  },
  label: {
    ...typography.label,
    color: colors.textSecondary,
  },
  nameInput: {
    fontSize: 18,
  },
  nameInputContainer: {
    minHeight: 72,
  },
  footer: {
    paddingTop: spacing.xxl,
  },
  button: {
    width: "100%",
  },
});
