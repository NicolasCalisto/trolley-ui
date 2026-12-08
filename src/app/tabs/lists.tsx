import { FontAwesome5 } from "@expo/vector-icons";
import {
  useFocusEffect,
  useLocalSearchParams,
  useRouter,
} from "expo-router";
import { useCallback, useMemo, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    FlatList,
    RefreshControl,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";

import { BottomDock } from "../../components/modal/bottomDock";
import {
  deleteList,
  getLists,
  updateListName,
} from "../../services/lists";
import type { ShoppingList, ShoppingListStatus } from "../../services/types";
import {
  colors,
  fonts,
  radius,
  spacing,
  TOUCH_TARGET,
  typography,
} from "../../theme";
import { errorMessage, LIST_STATUS } from "../../theme/listStatus";

const STATUS_FILTERS: { label: string; value?: ShoppingListStatus }[] = [
  { label: "Todas" },
  { label: "Criando", value: "PLANNING" },
  { label: "Ir ao mercado", value: "SHOPPING" },
  { label: LIST_STATUS.FINISHED.label, value: "FINISHED" },
];

const STATUS_ORDER: ShoppingListStatus[] = [
  "PLANNING",
  "SHOPPING",
  "FINISHED",
];

const STATUS_TITLES: Record<ShoppingListStatus, string> = {
  PLANNING: "Criando",
  SHOPPING: "Ir ao mercado",
  FINISHED: "Compras feitas",
};

type ListRow =
  | { kind: "header"; status: ShoppingListStatus }
  | { kind: "list"; list: ShoppingList };

export default function ListsScreen() {
  const router = useRouter();
  const { status: initialStatus } = useLocalSearchParams<{
    status?: ShoppingListStatus;
  }>();
  const [lists, setLists] = useState<ShoppingList[]>([]);
  const [status, setStatus] = useState<ShoppingListStatus | undefined>(
    initialStatus,
  );
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [nameDraft, setNameDraft] = useState("");
  const [savingName, setSavingName] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const loadLists = useCallback(async () => {
    try {
      setError(null);
      const data = await getLists(status);
      setLists(data);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [status]);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      loadLists();
    }, [loadLists]),
  );

  const rows = useMemo<ListRow[]>(() => {
    const result: ListRow[] = [];
    for (const listStatus of STATUS_ORDER) {
      if (status && listStatus !== status) continue;
      const group = lists
        .filter((item) => item.status === listStatus)
        .sort(
          (a, b) =>
            new Date(b.createDate).getTime() -
            new Date(a.createDate).getTime(),
        );
      if (!group.length) continue;
      result.push({ kind: "header", status: listStatus });
      result.push(
        ...group.map((list): ListRow => ({ kind: "list", list })),
      );
    }
    return result;
  }, [lists, status]);

  const handleDelete = (list: ShoppingList) => {
    Alert.alert(
      "Apagar cestinha",
      `Apagar "${list.name}"? Os itens não poderão ser recuperados.`,
      [
        { text: "Voltar", style: "cancel" },
        {
          text: "Apagar",
          style: "destructive",
          onPress: async () => {
            try {
              await deleteList(list.id);
              setLists((prev) => prev.filter((item) => item.id !== list.id));
            } catch (err) {
              Alert.alert("Ops", errorMessage(err));
            }
          },
        },
      ],
    );
  };

  const saveName = async (list: ShoppingList) => {
    if (savingName) return;
    const trimmed = nameDraft.trim();
    setEditingId(null);
    if (!trimmed || trimmed === list.name) return;

    try {
      setSavingName(true);
      const updated = await updateListName(list.id, trimmed);
      setLists((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item)),
      );
    } catch (err) {
      Alert.alert("Ops", errorMessage(err));
    } finally {
      setSavingName(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Minhas cestinhas</Text>

      <View style={styles.filters}>
        {STATUS_FILTERS.map((filter) => {
          const isSelected = filter.value === status;
          return (
            <TouchableOpacity
              key={filter.label}
              style={[styles.filter, isSelected && styles.filterSelected]}
              onPress={() => setStatus(filter.value)}
            >
              <Text
                style={[
                  styles.filterText,
                  isSelected && styles.filterTextSelected,
                ]}
              >
                {filter.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {loading ? (
        <ActivityIndicator
          size="large"
          color={colors.primary}
          style={{ marginTop: 40 }}
        />
      ) : (
        <FlatList
          style={styles.list}
          data={rows}
          keyExtractor={(row) =>
            row.kind === "header" ? `header-${row.status}` : row.list.id
          }
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadLists();
              }}
              tintColor={colors.primary}
            />
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyEmoji}>🧺</Text>
              <Text style={styles.emptyText}>
                {error ?? "Sua cestinha está vazia. Bora encher?"}
              </Text>
            </View>
          }
          renderItem={({ item: row }) => {
            if (row.kind === "header") {
              return (
                <Text style={styles.groupTitle}>
                  {STATUS_TITLES[row.status]}
                </Text>
              );
            }

            const item = row.list;
            const badge = LIST_STATUS[item.status];
            const expanded = expandedId === item.id;
            return (
              <View style={styles.cardShell}>
                <TouchableOpacity
                  style={styles.card}
                  activeOpacity={0.85}
                  onPress={() =>
                    setExpandedId((current) =>
                      current === item.id ? null : item.id,
                    )
                  }
                  accessibilityLabel={`${expanded ? "Recolher" : "Expandir"} ${item.name}`}
                  accessibilityState={{ expanded }}
                >
                <View style={styles.listInfo}>
                  {editingId === item.id ? (
                    <TextInput
                      style={[styles.listName, styles.listNameInput]}
                      value={nameDraft}
                      onChangeText={setNameDraft}
                      onBlur={() => saveName(item)}
                      onSubmitEditing={() => saveName(item)}
                      autoFocus
                      selectTextOnFocus
                      maxLength={60}
                      returnKeyType="done"
                      editable={!savingName}
                      onFocus={(event) => event.stopPropagation()}
                    />
                  ) : (
                    <TouchableOpacity
                      style={styles.nameAction}
                      onPress={(event) => {
                        event.stopPropagation();
                        setEditingId(item.id);
                        setNameDraft(item.name);
                      }}
                      accessibilityLabel={`Editar nome de ${item.name}`}
                    >
                      <Text style={styles.listName} numberOfLines={1}>
                        {item.name}
                      </Text>
                      <FontAwesome5
                        name="pencil-alt"
                        size={10}
                        color={colors.textSecondary}
                      />
                    </TouchableOpacity>
                  )}
                  <Text style={styles.listDate}>
                    {new Date(item.createDate).toLocaleDateString("pt-BR")}
                  </Text>
                </View>

                <View
                  style={[
                    styles.badge,
                    { backgroundColor: `${badge.color}26` },
                  ]}
                >
                  <FontAwesome5
                    name={badge.icon}
                    size={11}
                    color={badge.color}
                  />
                  <Text style={[styles.badgeText, { color: badge.color }]}>
                    {badge.label}
                  </Text>
                </View>

                <TouchableOpacity
                  style={styles.openButton}
                  onPress={(event) => {
                    event.stopPropagation();
                    setExpandedId(expanded ? null : item.id);
                  }}
                  accessibilityLabel={`${expanded ? "Recolher" : "Expandir"} ${item.name}`}
                >
                  <FontAwesome5
                    name={expanded ? "chevron-down" : "chevron-right"}
                    size={12}
                    color={colors.textSecondary}
                  />
                </TouchableOpacity>
                </TouchableOpacity>

                {expanded && (
                  <View style={styles.cardActions}>
                    <TouchableOpacity
                      style={styles.cardAction}
                      onPress={() =>
                        router.push({
                          pathname: "/planning",
                          params: { listId: item.id },
                        })
                      }
                      accessibilityLabel={`Ver ${item.name}`}
                    >
                      <FontAwesome5
                        name="shopping-basket"
                        size={13}
                        color={colors.primary}
                      />
                      <Text style={styles.cardActionText}>Ver cestinha</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.cardAction, styles.cardActionDelete]}
                      onPress={() => handleDelete(item)}
                      accessibilityLabel={`Apagar ${item.name}`}
                    >
                      <FontAwesome5
                        name="trash-alt"
                        size={13}
                        color={colors.tertiary}
                      />
                      <Text
                        style={[
                          styles.cardActionText,
                          styles.cardActionDeleteText,
                        ]}
                      >
                        Apagar
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            );
          }}
        />
      )}
      <BottomDock active="/tabs/home" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
    paddingTop: 60,
  },
  title: {
    ...typography.screenTitle,
    color: colors.text,
    paddingHorizontal: spacing.screen,
    marginBottom: spacing.lg,
  },
  filters: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    paddingHorizontal: spacing.screen,
    marginBottom: spacing.lg,
  },
  filter: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.surface2,
  },
  filterSelected: {
    backgroundColor: colors.primary,
  },
  filterText: {
    ...typography.label,
    color: colors.textSecondary,
  },
  filterTextSelected: {
    color: colors.onPrimary,
  },
  listContent: {
    paddingHorizontal: spacing.screen,
    paddingBottom: spacing.xl,
    gap: spacing.md,
  },
  list: {
    flex: 1,
  },
  groupTitle: {
    ...typography.sectionTitle,
    color: colors.text,
    paddingTop: spacing.md,
  },
  cardShell: {
    backgroundColor: colors.surface1,
    borderRadius: radius.card,
    overflow: "hidden",
  },
  card: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface1,
    padding: spacing.lg,
    gap: spacing.md,
    minHeight: 56,
  },
  listName: {
    ...typography.itemName,
    color: colors.text,
  },
  listInfo: {
    flex: 1,
    minWidth: 0,
  },
  nameAction: {
    alignSelf: "flex-start",
    maxWidth: "100%",
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  listNameInput: {
    paddingVertical: 2,
    borderBottomWidth: 1,
    borderBottomColor: colors.primary,
    color: colors.text,
  },
  listDate: {
    ...typography.numberSmall,
    color: colors.textSecondary,
    marginTop: 2,
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
    gap: 6,
  },
  badgeText: {
    ...typography.label,
  },
  deleteButton: {
    width: TOUCH_TARGET,
    height: TOUCH_TARGET,
    alignItems: "center",
    justifyContent: "center",
  },
  cardActions: {
    flexDirection: "row",
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
  },
  cardAction: {
    flex: 1,
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.surface2,
  },
  cardActionDelete: {
    backgroundColor: "rgba(248,113,113,0.12)",
  },
  cardActionText: {
    fontFamily: fonts.textMedium,
    fontSize: 14,
    color: colors.primary,
  },
  cardActionDeleteText: {
    color: colors.tertiary,
  },
  openButton: {
    width: TOUCH_TARGET - 12,
    height: TOUCH_TARGET,
    alignItems: "center",
    justifyContent: "center",
  },
  empty: {
    alignItems: "center",
    paddingVertical: 60,
    gap: spacing.md,
  },
  emptyEmoji: {
    fontSize: 40,
  },
  emptyText: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: "center",
  },
});
