import CustomButton from "@/components/customButton";
import { WakeUpAnimation } from "@/components/wakeUpAnimation";
import { authErrorMessage, login } from "@/services/auth";
import { colors, fonts, radius, spacing, typography } from "@/theme";
import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  ensureWakeUp,
  getWakeUpStatus,
  subscribeWakeUp,
} from "@/services/wakeUpStore";
import type { WakeUpStatus } from "@/services/wakeUp";
import {
  Alert,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function Index() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [isLoginModalVisible, setIsLoginModalVisible] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [wakeStatus, setWakeStatus] = useState<WakeUpStatus>(getWakeUpStatus);
  const [showWakeAnimation, setShowWakeAnimation] = useState(
    wakeStatus === "pending",
  );
  const minimumAnimationTimer = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );

  useEffect(() => {
    const startedAt = Date.now();
    setShowWakeAnimation(true);
    return subscribeWakeUp((next) => {
      setWakeStatus(next);
      if (next !== "pending") {
        const remaining = Math.max(0, 1600 - (Date.now() - startedAt));
        minimumAnimationTimer.current = setTimeout(
          () => setShowWakeAnimation(false),
          remaining,
        );
      }
    });
  }, []);

  useEffect(
    () => () => {
      if (minimumAnimationTimer.current) {
        clearTimeout(minimumAnimationTimer.current);
      }
    },
    [],
  );

  const handleLogin = async () => {
    if (!email || !password) {
      Alert.alert("Atenção", "Preencha o e-mail e a senha.");
      return;
    }

    try {
      setLoading(true);
      if (wakeStatus !== "ready") {
        void ensureWakeUp();
      }

      // O login agora já busca o token, bate no /users/me e salva tudo na sessão
      await login({ email, password });

      setIsLoginModalVisible(false);
      router.replace("/tabs/home");
    } catch (error) {
      // Usando authErrorMessage com o contexto correto de login
      Alert.alert("Erro", authErrorMessage(error, "login"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[
        styles.content,
        { paddingTop: spacing.xl + insets.top },
      ]}
      keyboardShouldPersistTaps="handled"
    >
      <Image
        source={require("@/assets/img/image_01.png")}
        style={styles.illustration}
      />

      <Text style={styles.titlePrincipal}>Minha Cestinha</Text>

      <Text style={styles.title}>Suas compras, sem complicação.</Text>

      <Text style={styles.subtitle}>
        Monte suas cestinhas, acompanhe o que já foi pra sacola e saiba quanto
        vai gastar antes de chegar no caixa.
      </Text>

      {showWakeAnimation && (
        <View style={styles.wakeEntry}>
          <WakeUpAnimation />
        </View>
      )}

      <View style={styles.buttonContainer}>
        <CustomButton
          title="Criar conta"
          type="primary"
          onPress={() => router.push("/auth/register")}
        />

        <CustomButton
          title="Entrar"
          type="secondary"
          onPress={() => setIsLoginModalVisible(true)}
        />
      </View>

      {/* MODAL DE LOGIN */}
      <Modal
        visible={isLoginModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setIsLoginModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Acessar conta</Text>
              <TouchableOpacity onPress={() => setIsLoginModalVisible(false)}>
                <Text style={styles.closeButtonText}>Fechar</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.modalSubtitle}>
              Entre com seu e-mail e senha para continuar.
            </Text>

            <View style={styles.formContainer}>
              {showWakeAnimation && (
                <WakeUpAnimation />
              )}
              <TextInput
                style={styles.input}
                placeholder="E-mail"
                placeholderTextColor={colors.textSecondary}
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
              />

              <TextInput
                style={styles.input}
                placeholder="Senha"
                placeholderTextColor={colors.textSecondary}
                value={password}
                onChangeText={setPassword}
                secureTextEntry
              />

              <CustomButton
                title={loading ? "Entrando..." : "Entrar na conta"}
                type="primary"
                onPress={handleLogin}
                disabled={loading}
              />
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
    paddingHorizontal: spacing.screen,
  },
  content: {
    flexGrow: 1,
    paddingBottom: spacing.xxl + 32,
  },
  illustration: {
    width: "100%",
    height: 300,
    resizeMode: "contain",
    marginTop: spacing.md,
    marginBottom: spacing.lg,
  },
  wakeEntry: {
    alignItems: "center",
    marginTop: spacing.lg,
  },
  titlePrincipal: {
    fontFamily: fonts.textBold,
    fontSize: 40,
    color: colors.primary,
    marginTop: spacing.sm,
    marginHorizontal: spacing.xl,
    marginBottom: spacing.md,
    textAlign: "center",
  },
  title: {
    ...typography.greeting,
    color: colors.text,
    marginTop: spacing.md,
    textAlign: "center",
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: spacing.md,
    textAlign: "center",
  },
  buttonContainer: {
    marginTop: spacing.xxl,
    marginBottom: spacing.xxl,
    paddingTop: spacing.xxl,
    gap: spacing.md,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.6)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: spacing.screen,
  },
  modalContent: {
    backgroundColor: colors.surface1,
    width: "100%",
    borderRadius: radius.card,
    padding: spacing.xl,
    borderWidth: 1,
    borderColor: colors.border,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: spacing.sm,
  },
  modalTitle: {
    fontFamily: fonts.textBold,
    fontSize: 22,
    color: colors.primary,
  },
  closeButtonText: {
    fontFamily: fonts.textMedium,
    fontSize: 14,
    color: colors.primary,
  },
  modalSubtitle: {
    fontFamily: fonts.text,
    fontSize: 14,
    color: colors.textSecondary,
    marginBottom: spacing.xl,
  },
  formContainer: {
    gap: spacing.md,
  },
  input: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
    paddingHorizontal: spacing.md,
    paddingVertical: 14,
    fontFamily: fonts.text,
    fontSize: 16,
    color: colors.text,
  },
});