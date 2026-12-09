import { AVATARS } from "@/assets/avatars/avatars";
import { UserAvatar } from "@/assets/avatars/userAvatar";
import CustomButton from "@/components/customButton";
import CustomInput from "@/components/customInput";
import { logout } from "@/services/auth";
import { getUserInfo } from "@/services/session";
import {
  changeEmail,
  changePassword,
  deleteAccount,
  getMe,
  updateProfile,
  type UserProfile,
} from "@/services/user";
import { colors, fonts, radius, spacing, TOUCH_TARGET, typography } from "@/theme";
import { errorMessage } from "@/theme/listStatus";
import { FontAwesome5 } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

type Notice = { kind: "success" | "error"; text: string };

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 6;

export default function Profile() {
  const router = useRouter();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const [pickingAvatar, setPickingAvatar] = useState(false);
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [emailPassword, setEmailPassword] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");

  const applyProfile = (next: UserProfile) => {
    setProfile(next);
    setUsername(next.username);
    setEmail(next.email);
  };

  useEffect(() => {
    (async () => {
      // Mostra o que já está salvo no aparelho enquanto a API responde.
      const cached = await getUserInfo();
      if (cached) applyProfile(cached);
      try {
        applyProfile(await getMe());
      } catch (error) {
        if (!cached) setNotice({ kind: "error", text: errorMessage(error) });
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 5000);
    return () => clearTimeout(timer);
  }, [notice]);

  const run = async (
    key: string,
    action: () => Promise<void>,
    successText: string,
  ) => {
    try {
      setBusy(key);
      setNotice(null);
      await action();
      setNotice({ kind: "success", text: successText });
    } catch (error) {
      setNotice({ kind: "error", text: errorMessage(error) });
    } finally {
      setBusy(null);
    }
  };

  const fail = (text: string) => setNotice({ kind: "error", text });

  const selectAvatar = (key: string) => {
    if (!profile || key === profile.avatar) return;
    run(
      "avatar",
      async () => applyProfile(await updateProfile({ avatar: key })),
      "Avatar atualizado.",
    );
    setPickingAvatar(false);
  };

  const saveName = () => {
    const trimmed = username.trim();
    if (trimmed.length < 2 || trimmed.length > 50) {
      return fail("O nome deve ter entre 2 e 50 caracteres.");
    }
    run(
      "name",
      async () => applyProfile(await updateProfile({ username: trimmed })),
      "Nome atualizado.",
    );
  };

  const saveEmail = () => {
    const trimmed = email.trim();
    if (!EMAIL_PATTERN.test(trimmed)) return fail("Informe um e-mail válido.");
    if (!emailPassword) return fail("Informe sua senha atual para trocar o e-mail.");
    run(
      "email",
      async () => {
        applyProfile(await changeEmail(trimmed, emailPassword));
        setEmailPassword("");
      },
      "E-mail atualizado.",
    );
  };

  const savePassword = () => {
    if (!currentPassword) return fail("Informe sua senha atual.");
    if (newPassword.length < MIN_PASSWORD) {
      return fail(`A nova senha deve ter no mínimo ${MIN_PASSWORD} caracteres.`);
    }
    if (newPassword !== confirmPassword) {
      return fail("A confirmação não confere com a nova senha.");
    }
    run(
      "password",
      async () => {
        await changePassword(currentPassword, newPassword);
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
      },
      "Senha alterada.",
    );
  };

  const signOut = async () => {
    setBusy("logout");
    await logout();
    router.replace("/");
  };

  const removeAccount = async () => {
    if (!deletePassword) return fail("Informe sua senha para excluir a conta.");
    try {
      setBusy("delete");
      setNotice(null);
      await deleteAccount(deletePassword);
      await logout();
      router.replace("/");
    } catch (error) {
      setNotice({ kind: "error", text: errorMessage(error) });
      setBusy(null);
    }
  };

  const goBack = () =>
    router.canGoBack() ? router.back() : router.replace("/tabs/home");

  if (loading && !profile) {
    return (
      <View style={[styles.container, styles.centered]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View style={styles.topBar}>
        <Pressable
          style={styles.iconButton}
          onPress={goBack}
          accessibilityLabel="Voltar"
        >
          <FontAwesome5 name="arrow-left" size={18} color={colors.text} />
        </Pressable>
        <Text style={styles.topTitle}>Perfil</Text>
        <View style={styles.iconButton} />
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {notice && (
          <View
            style={[
              styles.notice,
              notice.kind === "error" ? styles.noticeError : styles.noticeOk,
            ]}
          >
            <Text style={styles.noticeText}>{notice.text}</Text>
          </View>
        )}

        <View style={styles.avatarBlock}>
          <Pressable
            onPress={() => setPickingAvatar((current) => !current)}
            accessibilityLabel="Trocar avatar"
          >
            <UserAvatar size={96} avatarUri={profile?.avatar} />
            <View style={styles.avatarBadge}>
              {busy === "avatar" ? (
                <ActivityIndicator size="small" color={colors.onPrimary} />
              ) : (
                <FontAwesome5
                  name="pencil-alt"
                  size={12}
                  color={colors.onPrimary}
                />
              )}
            </View>
          </Pressable>
          <Text style={styles.profileName}>{profile?.username}</Text>
          <Text style={styles.profileEmail}>{profile?.email}</Text>
        </View>

        {pickingAvatar && (
          <View style={styles.avatarGrid}>
            {AVATARS.map((avatar) => {
              const selected = avatar.key === profile?.avatar;
              return (
                <Pressable
                  key={avatar.key}
                  onPress={() => selectAvatar(avatar.key)}
                  style={[styles.avatarOption, selected && styles.avatarSelected]}
                  accessibilityLabel={`Escolher ${avatar.key}`}
                >
                  <UserAvatar size={56} avatarUri={avatar.key} />
                </Pressable>
              );
            })}
          </View>
        )}

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Nome</Text>
          <CustomInput
            value={username}
            containerStyle={styles.compactInput}
            onChangeText={setUsername}
            placeholder="Seu nome"
            maxLength={50}
            autoCapitalize="words"
          />
          <CustomButton
            title={busy === "name" ? "Salvando..." : "Salvar nome"}
            onPress={saveName}
            disabled={busy !== null || username.trim() === profile?.username}
          />
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>E-mail</Text>
          <CustomInput
            value={email}
            onChangeText={setEmail}
            placeholder="voce@exemplo.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
          />
          <CustomInput
            value={emailPassword}
            onChangeText={setEmailPassword}
            placeholder="Senha atual"
            secureTextEntry
            autoCapitalize="none"
          />
          <CustomButton
            title={busy === "email" ? "Salvando..." : "Alterar e-mail"}
            onPress={saveEmail}
            disabled={
              busy !== null ||
              email.trim().toLowerCase() === profile?.email.toLowerCase()
            }
          />
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Senha</Text>
          <CustomInput
            value={currentPassword}
            onChangeText={setCurrentPassword}
            placeholder="Senha atual"
            secureTextEntry
            autoCapitalize="none"
          />
          <CustomInput
            value={newPassword}
            onChangeText={setNewPassword}
            placeholder="Nova senha"
            secureTextEntry
            autoCapitalize="none"
          />
          <CustomInput
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            placeholder="Confirmar nova senha"
            secureTextEntry
            autoCapitalize="none"
          />
          <CustomButton
            title={busy === "password" ? "Salvando..." : "Alterar senha"}
            onPress={savePassword}
            disabled={busy !== null}
          />
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Conta</Text>
          <CustomButton
            title={busy === "logout" ? "Saindo..." : "Sair da conta"}
            type="outline"
            onPress={signOut}
            disabled={busy !== null}
          />

          {confirmingDelete ? (
            <>
              <Text style={styles.warning}>
                Isso apaga sua conta, cestinhas e favoritos. Não dá para
                desfazer. Confirme com sua senha.
              </Text>
              <CustomInput
                value={deletePassword}
                onChangeText={setDeletePassword}
                placeholder="Sua senha"
                secureTextEntry
                autoCapitalize="none"
              />
              <CustomButton
                title={busy === "delete" ? "Excluindo..." : "Excluir minha conta"}
                type="destructive"
                onPress={removeAccount}
                disabled={busy !== null}
              />
              <CustomButton
                title="Cancelar"
                type="secondary"
                onPress={() => {
                  setConfirmingDelete(false);
                  setDeletePassword("");
                }}
                disabled={busy !== null}
              />
            </>
          ) : (
            <CustomButton
              title="Excluir conta"
              type="secondary"
              textStyle={{ color: colors.tertiary }}
              onPress={() => setConfirmingDelete(true)}
              disabled={busy !== null}
            />
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  centered: { alignItems: "center", justifyContent: "center" },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 56,
    paddingBottom: spacing.md,
    paddingHorizontal: spacing.screen,
    gap: spacing.md,
  },
  iconButton: {
    width: TOUCH_TARGET,
    height: TOUCH_TARGET,
    borderRadius: radius.input,
    backgroundColor: colors.surface2,
    alignItems: "center",
    justifyContent: "center",
  },
  topTitle: {
    ...typography.screenTitle,
    color: colors.text,
  },
  content: {
    paddingHorizontal: spacing.screen,
    paddingBottom: spacing.xxl,
    gap: spacing.lg,
  },
  notice: {
    padding: spacing.lg,
    borderRadius: radius.input,
  },
  noticeOk: { backgroundColor: "rgba(74,222,128,0.16)" },
  noticeError: { backgroundColor: "rgba(248,113,113,0.16)" },
  noticeText: { ...typography.body, color: colors.text },
  avatarBlock: { alignItems: "center", gap: spacing.xs, marginTop: spacing.md },
  avatarBadge: {
    position: "absolute",
    right: 0,
    bottom: 0,
    width: 30,
    height: 30,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 3,
    borderColor: colors.bg,
  },
  profileName: {
    ...typography.sectionTitle,
    color: colors.text,
    marginTop: spacing.md,
  },
  profileEmail: {
    fontFamily: fonts.text,
    fontSize: 14,
    color: colors.textSecondary,
  },
  avatarGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: spacing.md,
    padding: spacing.lg,
    backgroundColor: colors.surface1,
    borderRadius: radius.card,
  },
  avatarOption: {
    padding: 3,
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: "transparent",
  },
  avatarSelected: { borderColor: colors.primary },
  card: {
    gap: spacing.md,
    padding: spacing.lg,
    backgroundColor: colors.surface1,
    borderRadius: radius.card,
  },
  cardTitle: {
    ...typography.sectionTitle,
    color: colors.text,
  },
  warning: {
    ...typography.body,
    color: colors.tertiary,
  },
  compactInput: {
    minHeight: 48,
  },
});
