import { FontAwesome5 } from "@expo/vector-icons";
import { BottomDock } from "@/components/modal/bottomDock";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { getListProducts } from "@/services/listProducts";
import { getLists } from "@/services/lists";
import type { ListProduct, ShoppingList } from "@/services/types";
import { colors, fonts, radius, spacing, typography } from "@/theme";
import { errorMessage } from "@/theme/listStatus";

type FinishedList = {
  list: ShoppingList;
  itemCount: number;
  checkedCount: number;
  total: number;
};

const currency = (value: number) =>
  value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

const priceOf = (item: ListProduct) => item.currentPrice ?? item.basePrice ?? 0;

// O total da compra é só o que foi para o carrinho.
const summarize = (list: ShoppingList, items: ListProduct[]): FinishedList => {
  const checked = items.filter((item) => item.checked);
  return {
    list,
    itemCount: items.length,
    checkedCount: checked.length,
    total: checked.reduce(
      (sum, item) => sum + priceOf(item) * item.plannedQuantity,
      0,
    ),
  };
};

export default function FinishedScreen() {
  const router = useRouter();
  const [purchases, setPurchases] = useState<FinishedList[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      const lists = await getLists("FINISHED");
      const sorted = [...lists].sort(
        (a, b) =>
          new Date(b.createDate).getTime() - new Date(a.createDate).getTime(),
      );
      setPurchases(
        await Promise.all(
          sorted.map(async (list) =>
            summarize(list, await getListProducts(list.id)),
          ),
        ),
      );
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      load();
    }, [load]),
  );

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Compras feitas</Text>

      {loading ? (
        <ActivityIndicator
          size="large"
          color={colors.primary}
          style={{ marginTop: 40 }}
        />
      ) : (
        <FlatList
          data={purchases}
          keyExtractor={(item) => item.list.id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                load();
              }}
              tintColor={colors.primary}
            />
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyEmoji}>🧾</Text>
              <Text style={styles.emptyText}>
                {error ?? "Nenhuma compra finalizada ainda."}
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.card}
              activeOpacity={0.7}
              onPress={() =>
                router.push({
                  pathname: "/planning",
                  params: { listId: item.list.id },
                })
              }
            >
              <View style={styles.cardInfo}>
                <Text style={styles.listName} numberOfLines={1}>
                  {item.list.name}
                </Text>
                <Text style={styles.meta}>
                  {new Date(item.list.createDate).toLocaleDateString("pt-BR")}
                  {" · "}
                  {item.checkedCount} de {item.itemCount}{" "}
                  {item.itemCount === 1 ? "item" : "itens"}
                </Text>
              </View>
              <Text style={styles.total}>{currency(item.total)}</Text>
              <FontAwesome5
                name="chevron-right"
                size={12}
                color={colors.textMuted}
              />
            </TouchableOpacity>
          )}
        />
      )}
      <BottomDock active="/tabs/finished" />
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
  listContent: {
    paddingHorizontal: spacing.screen,
    paddingBottom: spacing.xl,
    gap: spacing.md,
  },
  card: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface1,
    borderRadius: radius.card,
    padding: spacing.lg,
    gap: spacing.md,
    minHeight: 56,
  },
  cardInfo: { flex: 1 },
  listName: {
    ...typography.itemName,
    color: colors.text,
  },
  meta: {
    fontFamily: fonts.text,
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },
  total: {
    ...typography.number,
    color: colors.primary,
  },
  empty: {
    alignItems: "center",
    paddingVertical: 60,
    gap: spacing.md,
  },
  emptyEmoji: { fontSize: 40 },
  emptyText: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: "center",
  },
});