import { FontAwesome5 } from "@expo/vector-icons";
import { BottomDock } from "@/components/modal/bottomDock";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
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

import { addFavorite, getFavorites, removeFavorite } from "@/services/favorites";
import { getProducts } from "@/services/products";
import type { Product } from "@/services/types";
import { colors, fonts, radius, spacing, TOUCH_TARGET, typography } from "@/theme";
import { categoryEmoji } from "@/theme/categoryEmoji";
import { errorMessage } from "@/theme/listStatus";

const currency = (value: number) =>
  value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

const normalizeText = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

export default function FavoritesScreen() {
  const [favorites, setFavorites] = useState<Product[]>([]);
  const [catalog, setCatalog] = useState<Product[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [pendingId, setPendingId] = useState<string | null>(null);

  const searching = search.trim().length > 0;
  const favoriteIds = useMemo(
    () => new Set(favorites.map((product) => product.id)),
    [favorites],
  );

  const load = useCallback(async () => {
    try {
      setError(null);
      setFavorites(await getFavorites());
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  // O catálogo só é buscado na primeira vez que o usuário pesquisa.
  useEffect(() => {
    if (!searching || catalog !== null) return;

    const controller = new AbortController();
    setCatalogLoading(true);
    getProducts({ active: true }, controller.signal)
      .then((products) => {
        if (controller.signal.aborted) return;
        setCatalog(products);
        setCatalogLoading(false);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setCatalogLoading(false);
        Alert.alert("Ops", errorMessage(err));
      });

    return () => controller.abort();
  }, [searching, catalog]);

  const results = useMemo(() => {
    const term = normalizeText(search);
    return (catalog ?? []).filter((product) =>
      normalizeText(product.name).includes(term),
    );
  }, [catalog, search]);

  const toggleFavorite = async (product: Product) => {
    if (pendingId) return;
    const isFavorite = favoriteIds.has(product.id);
    const previous = favorites;

    setPendingId(product.id);
    setFavorites(
      isFavorite
        ? favorites.filter((item) => item.id !== product.id)
        : [product, ...favorites],
    );

    try {
      if (isFavorite) await removeFavorite(product.id);
      else await addFavorite(product.id);
    } catch (err) {
      setFavorites(previous);
      Alert.alert("Ops", errorMessage(err));
    } finally {
      setPendingId(null);
    }
  };

  const data = searching ? results : favorites;

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Favoritos</Text>

      <View style={styles.search}>
        <FontAwesome5 name="search" size={16} color={colors.textSecondary} />
        <TextInput
          style={styles.searchInput}
          value={search}
          onChangeText={setSearch}
          placeholder="Buscar produto para favoritar"
          placeholderTextColor={colors.textSecondary}
          autoCorrect={false}
        />
        {searching && (
          <TouchableOpacity
            onPress={() => setSearch("")}
            hitSlop={12}
            accessibilityLabel="Limpar busca"
          >
            <FontAwesome5 name="times" size={16} color={colors.textSecondary} />
          </TouchableOpacity>
        )}
      </View>

      {loading || (searching && catalogLoading) ? (
        <ActivityIndicator
          size="large"
          color={colors.primary}
          style={{ marginTop: 40 }}
        />
      ) : (
        <FlatList
          data={data}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          keyboardShouldPersistTaps="handled"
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
              <Text style={styles.emptyEmoji}>{searching ? "🔎" : "⭐"}</Text>
              <Text style={styles.emptyText}>
                {searching
                  ? "Não achamos nada com esse nome."
                  : (error ??
                    "Nenhum favorito ainda. Busque um produto e toque no coração.")}
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const isFavorite = favoriteIds.has(item.id);
            return (
              <View style={styles.card}>
                <Text style={styles.emoji}>
                  {categoryEmoji(item.category?.name)}
                </Text>
                <View style={styles.info}>
                  <Text style={styles.name} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text style={styles.meta}>
                    {item.category?.name ?? "Sem categoria"} ·{" "}
                    {currency(item.lastPrice ?? 0)}
                  </Text>
                </View>
                <TouchableOpacity
                  style={styles.heartButton}
                  onPress={() => toggleFavorite(item)}
                  disabled={pendingId === item.id}
                  accessibilityLabel={
                    isFavorite
                      ? `Remover ${item.name} dos favoritos`
                      : `Favoritar ${item.name}`
                  }
                >
                  <FontAwesome5
                    name="heart"
                    solid={isFavorite}
                    size={18}
                    color={isFavorite ? colors.tertiary : colors.textSecondary}
                  />
                </TouchableOpacity>
              </View>
            );
          }}
        />
      )}
      <BottomDock active="/tabs/favorites" />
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
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    marginHorizontal: spacing.screen,
    marginBottom: spacing.lg,
    paddingHorizontal: spacing.lg,
    minHeight: TOUCH_TARGET,
    backgroundColor: colors.surface1,
    borderRadius: radius.input,
  },
  searchInput: {
    flex: 1,
    ...typography.body,
    color: colors.text,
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
    paddingLeft: spacing.xl,
    paddingRight: spacing.sm,
    paddingVertical: spacing.md,
    gap: spacing.md,
    minHeight: 64,
  },
  emoji: { fontSize: 22 },
  info: { flex: 1 },
  name: {
    ...typography.itemName,
    color: colors.text,
  },
  meta: {
    fontFamily: fonts.text,
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },
  heartButton: {
    width: TOUCH_TARGET,
    height: TOUCH_TARGET,
    alignItems: "center",
    justifyContent: "center",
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