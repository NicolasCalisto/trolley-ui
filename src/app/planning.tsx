import { FontAwesome5 } from "@expo/vector-icons";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Animated,
    FlatList,
    Modal,
    Pressable,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";

import { ALL_CATEGORIES, CategoryTabs } from "../components/modal/category";
import { BottomDock } from "../components/modal/bottomDock";
import { ExpandingSearch } from "../components/expandingSearch";
import { EditItemForm, isWeightItem } from "../components/modal/editItem";
import { PurchaseDock } from "../components/purchaseDock";
import { getCategories } from "../services/categories";
import { getProducts } from "../services/products";
import { addFavorite, getFavorites, removeFavorite } from "../services/favorites";
import {
    addListProduct,
    deleteListProduct,
    getListProducts,
    toggleListProductCheck,
    updateListProduct,
} from "../services/listProducts";
import {
    duplicateLastList,
    createList,
    getListById,
    updateListName,
    updateListStatus,
} from "../services/lists";
import type {
    Category,
    ListProduct,
    Product,
    ShoppingList,
} from "../services/types";
import {
    colors,
    fonts,
    radius,
    spacing,
    TOUCH_TARGET,
    typography,
} from "../theme";
import { categoryEmoji } from "../theme/categoryEmoji";
import { errorMessage, LIST_STATUS } from "../theme/listStatus";

const currency = (value: number) =>
  value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

const normalizeText = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

// A API pode devolver preços nulos enquanto o item nunca foi comprado.
const priceOf = (item: ListProduct) => item.currentPrice ?? item.basePrice ?? 0;

export default function PlanningScreen() {
  const router = useRouter();
  const { mode, listId } = useLocalSearchParams<{
    mode?: string;
    listId?: string;
  }>();

  const [list, setList] = useState<ShoppingList | null>(null);
  const [items, setItems] = useState<ListProduct[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] =
    useState<string>(ALL_CATEGORIES);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [headerWidth, setHeaderWidth] = useState(0);
  const titleFade = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.timing(titleFade, {
      toValue: searchOpen ? 0 : 1,
      duration: 220,
      useNativeDriver: false,
    }).start();
  }, [searchOpen, titleFade]);
  const [showUnbought, setShowUnbought] = useState(false);
  const [creatingMissing, setCreatingMissing] = useState(false);
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());
  const [favoritePending, setFavoritePending] = useState<string | null>(null);
  const [finishConfirmVisible, setFinishConfirmVisible] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState("");
  const [savingName, setSavingName] = useState(false);
  const [search, setSearch] = useState("");
  const [catalog, setCatalog] = useState<Product[] | null>(null);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchAttempt, setSearchAttempt] = useState(0);
  const searching = search.trim().length > 0;

  useEffect(() => {
    getFavorites()
      .then((products) =>
        setFavoriteIds(new Set(products.map((product) => product.id))),
      )
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!searching || catalog !== null) return;

    const controller = new AbortController();
    setSearchLoading(true);
    setSearchError(null);
    getProducts({ active: true }, controller.signal)
      .then((products) => {
        if (controller.signal.aborted) return;
        setSearchLoading(false);
        setCatalog(products);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setSearchLoading(false);
        setSearchError(errorMessage(err));
      });

    return () => controller.abort();
  }, [searching, catalog, searchAttempt]);

  const searchResults = useMemo(() => {
    const term = normalizeText(search);
    return (catalog ?? []).filter((product) =>
      normalizeText(product.name).includes(term),
    );
  }, [catalog, search]);

  // Garante que a lista só seja criada/duplicada uma vez, mesmo com re-execuções do efeito.
  const bootstrappedKey = useRef<string | null>(null);

  const resolveList = useCallback((): Promise<ShoppingList> => {
    if (listId) {
      return getListById(listId);
    }
    if (mode === "duplicate") {
      return duplicateLastList();
    }
    return Promise.reject(new Error("Nenhuma cestinha escolhida."));
  }, [listId, mode]);

  // Ao voltar da tela de adicionar itens, recarrega a lista.
  const currentListId = list?.id;
  useFocusEffect(
    useCallback(() => {
      if (!currentListId) return;
      getListProducts(currentListId)
        .then(setItems)
        .catch(() => undefined);
    }, [currentListId]),
  );

  useEffect(() => {
    const key = `${listId ?? ""}|${mode ?? ""}`;
    if (bootstrappedKey.current === key) return;
    bootstrappedKey.current = key;

    (async () => {
      try {
        setLoading(true);
        setError(null);

        const currentList = await resolveList();
        setList(currentList);

        const [listItems, categoryList] = await Promise.all([
          getListProducts(currentList.id),
          getCategories().catch(() => [] as Category[]),
        ]);

        setItems(listItems);
        setCategories(categoryList);
      } catch (err) {
        setError(errorMessage(err));
      } finally {
        setLoading(false);
      }
    })();
  }, [resolveList, listId, mode]);

  // Filtragem por categoria, com o que já foi pego descendo para o fim da lista
  const filteredItems = useMemo(() => {
    // Em compra finalizada, mostra o que foi comprado ou o que ficou de fora.
    const base =
      list?.status === "FINISHED"
        ? items.filter((item) => item.checked !== showUnbought)
        : items;
    const visible =
      selectedCategory === ALL_CATEGORIES
        ? base
        : base.filter(
            (item) => item.product.category?.name === selectedCategory,
          );

    return [...visible].sort((a, b) => Number(a.checked) - Number(b.checked));
  }, [items, selectedCategory, list?.status, showUnbought]);

  const toggleFavorite = async (product: Product) => {
    if (favoritePending) return;
    const wasFavorite = favoriteIds.has(product.id);
    setFavoritePending(product.id);
    setFavoriteIds((current) => {
      const next = new Set(current);
      if (wasFavorite) next.delete(product.id);
      else next.add(product.id);
      return next;
    });
    try {
      if (wasFavorite) await removeFavorite(product.id);
      else await addFavorite(product.id);
    } catch (err) {
      setFavoriteIds((current) => {
        const next = new Set(current);
        if (wasFavorite) next.add(product.id);
        else next.delete(product.id);
        return next;
      });
      Alert.alert("Ops", errorMessage(err));
    } finally {
      setFavoritePending(null);
    }
  };

  const checkedCount = useMemo(
    () => items.filter((item) => item.checked).length,
    [items],
  );

  // No mercado, só o que foi para o carrinho entra na soma.
  const cartTotal = useMemo(
    () =>
      items
        .filter((item) => item.checked)
        .reduce((sum, item) => sum + priceOf(item) * item.plannedQuantity, 0),
    [items],
  );

  const sectionTotal = useMemo(
    () =>
      filteredItems.reduce(
        (sum, item) => sum + priceOf(item) * item.plannedQuantity,
        0,
      ),
    [filteredItems],
  );

  const progress = items.length > 0 ? checkedCount / items.length : 0;

  const total = useMemo(
    () =>
      items.reduce(
        (sum, item) => sum + priceOf(item) * item.plannedQuantity,
        0,
      ),
    [items],
  );

  // Alterar quantidade (PUT /list-products/{id} espera isChecked, a resposta traz checked)
  const handleUpdateQuantity = async (item: ListProduct, delta: number) => {
    const step = isWeightItem(item) ? delta * 0.5 : delta;
    const newQuantity = item.plannedQuantity + step;
    if (newQuantity < (isWeightItem(item) ? 0.5 : 1)) return;

    const previous = items;
    setItems((prev) =>
      prev.map((it) =>
        it.id === item.id ? { ...it, plannedQuantity: newQuantity } : it,
      ),
    );

    try {
      const updated = await updateListProduct(item.id, {
        plannedQuantity: newQuantity,
        actualQuantity: item.actualQuantity,
        currentPrice: item.basePrice ?? priceOf(item),
        isChecked: item.checked,
      });
      setItems((prev) =>
        prev.map((it) => (it.id === updated.id ? updated : it)),
      );
    } catch (err) {
      setItems(previous);
      Alert.alert("Ops", errorMessage(err));
    }
  };

  // Editar valor (e peso, nos itens de pesagem)
  const handleSaveEdit = async (
    item: ListProduct,
    price: number,
    quantity: number,
  ) => {
    try {
      const updated = await updateListProduct(item.id, {
        plannedQuantity: quantity,
        actualQuantity: item.actualQuantity,
        currentPrice: price,
        isChecked: item.checked,
        priceField: shopping ? "actualPrice" : "estimatedPrice",
      });
      setItems((prev) =>
        prev.map((it) => (it.id === updated.id ? updated : it)),
      );
      setEditingId(null);
    } catch (err) {
      Alert.alert("Ops", errorMessage(err));
    }
  };

  // Editar o nome da cestinha
  const handleSaveName = async () => {
    if (!list || savingName) return;
    const trimmed = nameDraft.trim();
    setEditingName(false);
    if (!trimmed || trimmed === list.name) return;

    try {
      setSavingName(true);
      setList(await updateListName(list.id, trimmed));
    } catch (err) {
      Alert.alert("Ops", errorMessage(err));
    } finally {
      setSavingName(false);
    }
  };

  // Remover item da cestinha
  const handleRemoveItem = async (item: ListProduct) => {
    const previous = items;
    setItems((prev) => prev.filter((it) => it.id !== item.id));

    try {
      await deleteListProduct(item.id);
    } catch (err) {
      setItems(previous);
      Alert.alert("Ops", errorMessage(err));
    }
  };

  // Marcar/desmarcar o item (POST /list-products/{id}/toggle-check)
  const handleToggleCheck = async (item: ListProduct) => {
    const previous = items;
    setItems((prev) =>
      prev.map((it) =>
        it.id === item.id ? { ...it, checked: !it.checked } : it,
      ),
    );

    try {
      const updated = await toggleListProductCheck(item.id);
      setItems((prev) =>
        prev.map((it) => (it.id === updated.id ? updated : it)),
      );
    } catch (err) {
      setItems(previous);
      Alert.alert("Ops", errorMessage(err));
    }
  };

  const handleAddProduct = async (product: Product) => {
    if (!list) return;

    try {
      const created = await addListProduct({
        shoppingListId: list.id,
        productId: product.id,
        plannedQuantity: 1,
        basePrice: product.lastPrice ?? 0,
      });
      setItems((prev) => [...prev, created]);
    } catch (err) {
      Alert.alert("Ops", errorMessage(err));
    }
  };

  // Move a cestinha para "No mercado"
  const handleStartShopping = async () => {
    if (!list) return;
    if (items.length === 0) {
      Alert.alert(
        "Quase lá",
        "Coloque pelo menos um item antes de ir pro mercado.",
      );
      return;
    }

    try {
      await updateListStatus(list.id, "SHOPPING");
      router.replace("/lists");
    } catch (err) {
      Alert.alert("Ops", errorMessage(err));
    }
  };

  // Cria uma nova cestinha só com o que ficou de fora da compra
  const handleCreateMissingList = async () => {
    if (!list || creatingMissing) return;
    const missing = items.filter((item) => !item.checked);

    try {
      setCreatingMissing(true);
      const created = await createList(`Faltaram de ${list.name}`);
      for (const item of missing) {
        await addListProduct({
          shoppingListId: created.id,
          productId: item.product.id,
          plannedQuantity: item.plannedQuantity,
          basePrice: item.basePrice ?? priceOf(item),
        });
      }
      router.push({ pathname: "/planning", params: { listId: created.id } });
    } catch (err) {
      Alert.alert("Ops", errorMessage(err));
    } finally {
      setCreatingMissing(false);
    }
  };

  // Avança a cestinha para "Tudo na sacola" (compra finalizada)
  const handleFinishShopping = async () => {
    if (!list) return;
    if (checkedCount === 0) {
      Alert.alert("Quase lá", "Marque pelo menos um item no carrinho.");
      return;
    }

    try {
      await updateListStatus(list.id, "FINISHED");
      router.replace("/tabs/finished");
    } catch (err) {
      Alert.alert("Ops", errorMessage(err));
    }
  };

  if (loading) {
    return (
      <View style={[styles.container, styles.centered]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (error) {
    return (
      <View style={[styles.container, styles.centered]}>
        <Text style={styles.errorEmoji}>🧺</Text>
        <Text style={styles.errorText}>{error}</Text>
        <TouchableOpacity
          style={styles.retryButton}
          onPress={() => router.back()}
        >
          <Text style={styles.retryText}>Voltar</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const shopping = list?.status === "SHOPPING";
  const finished = list?.status === "FINISHED";
  const statusInfo = list ? LIST_STATUS[list.status] : LIST_STATUS.PLANNING;

  const searchField = (extraStyle?: object, onClear?: () => void) => (
    <View style={[styles.searchBar, extraStyle]}>
      <FontAwesome5 name="search" size={16} color={colors.textSecondary} />
      <TextInput
        style={styles.searchInput}
        value={search}
        onChangeText={setSearch}
        placeholder="Buscar item para adicionar"
        placeholderTextColor={colors.textSecondary}
        autoCorrect={false}
        autoFocus={shopping}
        returnKeyType="search"
      />
      {(searching || onClear) && (
        <TouchableOpacity
          onPress={onClear ?? (() => setSearch(""))}
          hitSlop={12}
          accessibilityLabel="Fechar busca"
        >
          <FontAwesome5 name="times" size={16} color={colors.textSecondary} />
        </TouchableOpacity>
      )}
    </View>
  );

  return (
    <View style={styles.container}>
      {/* CABEÇALHO */}
      <View
        style={styles.header}
        onLayout={(event) => setHeaderWidth(event.nativeEvent.layout.width)}
      >
        <Animated.View
          style={[
            { flex: 1 },
            shopping && styles.titleWithSearch,
            { opacity: titleFade },
          ]}
          pointerEvents={shopping && searchOpen ? "none" : "auto"}
        >
          {editingName ? (
            <TextInput
              style={[styles.title, styles.titleInput]}
              value={nameDraft}
              onChangeText={setNameDraft}
              onBlur={handleSaveName}
              onSubmitEditing={handleSaveName}
              autoFocus
              selectTextOnFocus
              maxLength={60}
              returnKeyType="done"
              editable={!savingName}
            />
          ) : (
            <TouchableOpacity
              onPress={() => {
                setNameDraft(list?.name ?? "");
                setEditingName(true);
              }}
              accessibilityLabel="Editar nome da cestinha"
              style={styles.titleRow}
            >
              <Text style={styles.title} numberOfLines={1}>
                {list?.name ?? "Cestinha"}
              </Text>
              <FontAwesome5
                name="pencil-alt"
                size={12}
                color={colors.textSecondary}
              />
            </TouchableOpacity>
          )}
          <Text style={styles.subtitle}>
            {list?.status === "SHOPPING" ? (
              <>
                <Text style={styles.subtitleNumber}>{checkedCount}</Text>
                {" de "}
                <Text style={styles.subtitleNumber}>{items.length}</Text>
                {" na sacola"}
              </>
            ) : (
              <>
                <Text style={styles.subtitleNumber}>{items.length}</Text>
                {items.length === 1 ? " item" : " itens"}
              </>
            )}
          </Text>
          <View
            style={[
              styles.statusTag,
              { backgroundColor: `${statusInfo.color}26` },
            ]}
          >
            <FontAwesome5
              name={statusInfo.icon}
              size={10}
              color={statusInfo.color}
            />
            <Text style={[styles.statusTagText, { color: statusInfo.color }]}>
              {statusInfo.label}
            </Text>
          </View>
        </Animated.View>

        {shopping && (
          <View style={styles.searchSlot} pointerEvents="box-none">
            <ExpandingSearch
              open={searchOpen}
              onOpen={() => setSearchOpen(true)}
              onClose={() => {
                setSearch("");
                setSearchOpen(false);
              }}
              value={search}
              onChangeText={setSearch}
              openWidth={headerWidth - spacing.screen * 2}
            />
          </View>
        )}
      </View>

      {!shopping && !finished && (
        <View style={styles.searchRow}>
          {searchField(styles.searchRowField)}
          <TouchableOpacity
            style={styles.addItemsButton}
            onPress={() =>
              list &&
              router.navigate({
                pathname: "/listCreated",
                params: { listId: list.id },
              })
            }
            accessibilityLabel="Adicionar itens sem buscar"
          >
            <FontAwesome5 name="plus" size={16} color={colors.onPrimary} />
          </TouchableOpacity>
        </View>
      )}

      {finished && items.length > checkedCount && (
        <View style={styles.unboughtRow}>
          <TouchableOpacity
            style={styles.unboughtToggle}
            onPress={() => setShowUnbought((current) => !current)}
          >
            <FontAwesome5
              name={showUnbought ? "shopping-bag" : "eye"}
              size={14}
              color={colors.primary}
            />
            <Text style={styles.unboughtText}>
              {showUnbought
                ? "Mostrar itens comprados"
                : `Mostrar itens não comprados (${items.length - checkedCount})`}
            </Text>
          </TouchableOpacity>

          {showUnbought && (
            <TouchableOpacity
              style={[
                styles.unboughtToggle,
                creatingMissing && styles.disabledButton,
              ]}
              onPress={handleCreateMissingList}
              disabled={creatingMissing}
            >
              {creatingMissing ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : (
                <FontAwesome5
                  name="clipboard-list"
                  size={14}
                  color={colors.primary}
                />
              )}
              <Text style={styles.unboughtText}>
                Criar cestinha com itens não comprados
              </Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* PROGRESSO DA CESTINHA */}
      {list?.status === "SHOPPING" && (
        <View style={styles.progressTrack}>
          <View
            style={[
              styles.progressFill,
              {
                width: `${Math.round(progress * 100)}%`,
                backgroundColor:
                  progress === 1 ? colors.success : colors.primary,
              },
            ]}
          />
        </View>
      )}

      {searching ? (
        searchLoading ? (
          <ActivityIndicator
            size="large"
            color={colors.primary}
            style={{ marginTop: spacing.xl }}
          />
        ) : searchError ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>{searchError}</Text>
            <TouchableOpacity
              style={styles.retryButton}
              onPress={() => setSearchAttempt((attempt) => attempt + 1)}
            >
              <Text style={styles.retryText}>Tentar de novo</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <FlatList
            data={searchResults}
            keyExtractor={(product) => product.id}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.listContainer}
            ListEmptyComponent={
              <Text style={styles.emptyText}>
                Não achamos nada com esse nome.
              </Text>
            }
            renderItem={({ item: product }) => {
              const added = items.some((it) => it.product.id === product.id);
              return (
                <TouchableOpacity
                  style={styles.itemCard}
                  disabled={added}
                  onPress={() => handleAddProduct(product)}
                >
                  <Text style={styles.itemEmoji}>
                    {categoryEmoji(product.category?.name)}
                  </Text>
                  <View style={styles.itemInfo}>
                    <Text style={styles.itemName} numberOfLines={1}>
                      {product.name}
                    </Text>
                    <Text style={styles.itemCategory}>
                      {product.category?.name ?? "Sem categoria"} ·{" "}
                      <Text style={styles.itemPrice}>
                        {currency(product.lastPrice ?? 0)}
                      </Text>
                    </Text>
                  </View>
                  {added ? (
                    <Text style={styles.addedText}>Adicionado</Text>
                  ) : (
                    <FontAwesome5
                      name="plus"
                      size={14}
                      color={colors.primary}
                    />
                  )}
                </TouchableOpacity>
              );
            }}
          />
        )
      ) : (
      <>
      {/* BARRA DE CATEGORIAS (GET /categories) */}
      <CategoryTabs
        categories={categories}
        selectedCategory={selectedCategory}
        onSelectCategory={setSelectedCategory}
      />

      {selectedCategory !== ALL_CATEGORIES && (
        <View style={styles.sectionTotal}>
          <Text style={styles.sectionTotalLabel}>
            Total em {selectedCategory} ({filteredItems.length}{" "}
            {filteredItems.length === 1 ? "item" : "itens"})
          </Text>
          <Text style={styles.sectionTotalValue}>
            {currency(sectionTotal)}
          </Text>
        </View>
      )}

      {/* ITENS DA CESTINHA (GET /list-products/list/{id}) */}
      <FlatList
        data={filteredItems}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.listContainer}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyEmoji}>🧺</Text>
            <Text style={styles.emptyText}>
              Sua cestinha está vazia. Bora encher?
            </Text>
            <Text style={styles.emptySubtext}>
              {selectedCategory === ALL_CATEGORIES
                ? "Use a busca acima para adicionar itens do catálogo."
                : `Nada de ${selectedCategory} por aqui ainda.`}
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <View style={styles.itemBox}>
          <View style={styles.itemCard}>
            {/* Marcar itens só faz sentido durante a compra */}
            {list?.status === "SHOPPING" && (
              <TouchableOpacity
                style={[styles.checkbox, item.checked && styles.checkboxChecked]}
                onPress={() => handleToggleCheck(item)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: item.checked }}
                accessibilityLabel={`${item.checked ? "Desmarcar" : "Marcar"} ${item.product.name}`}
              >
                {item.checked && (
                  <FontAwesome5
                    name="check"
                    size={12}
                    color={colors.onPrimary}
                  />
                )}
              </TouchableOpacity>
            )}

            <Text style={styles.itemEmoji}>
              {categoryEmoji(item.product.category?.name)}
            </Text>

            <View style={styles.itemInfo}>
              <Text
                style={[
                  styles.itemName,
                  item.checked && styles.itemNameChecked,
                ]}
                numberOfLines={1}
              >
                {item.product.name}
              </Text>
              <Text style={styles.itemCategory}>
                {item.product.category?.name ?? "Sem categoria"} ·{" "}
                <Text style={styles.itemPrice}>
                  {currency(priceOf(item))}{" "}
                  {isWeightItem(item) ? "o Kg" : "a unidade"}
                </Text>
              </Text>
            </View>

            <Text style={styles.itemTotal}>
              {currency(priceOf(item) * item.plannedQuantity)}
            </Text>

            <TouchableOpacity
              style={styles.favoriteButton}
              onPress={() => toggleFavorite(item.product)}
              disabled={favoritePending === item.product.id}
              accessibilityLabel={
                favoriteIds.has(item.product.id)
                  ? `Desfavoritar ${item.product.name}`
                  : `Favoritar ${item.product.name}`
              }
            >
              <FontAwesome5
                name="heart"
                solid={favoriteIds.has(item.product.id)}
                size={16}
                color={
                  favoriteIds.has(item.product.id)
                    ? colors.tertiary
                    : colors.textMuted
                }
              />
            </TouchableOpacity>

          </View>
          {!finished && (
          <View style={styles.itemControls}>
            <TouchableOpacity
              style={styles.editButton}
              onPress={() =>
                setEditingId((current) => (current === item.id ? null : item.id))
              }
              accessibilityLabel={`Editar ${item.product.name}`}
            >
              <FontAwesome5
                name="pencil-alt"
                size={14}
                color={colors.textSecondary}
              />
            </TouchableOpacity>
            <View style={styles.quantityContainer}>
              <TouchableOpacity
                style={styles.qtyButton}
                onPress={() => handleUpdateQuantity(item, -1)}
              >
                <FontAwesome5 name="minus" size={12} color={colors.primary} />
              </TouchableOpacity>

              <Text
                style={styles.qtyText}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {String(item.plannedQuantity).replace(".", ",")}
              </Text>

              <TouchableOpacity
                style={styles.qtyButton}
                onPress={() => handleUpdateQuantity(item, 1)}
              >
                <FontAwesome5 name="plus" size={12} color={colors.primary} />
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={styles.deleteButton}
              onPress={() => handleRemoveItem(item)}
            >
              <FontAwesome5
                name="trash-alt"
                size={16}
                color={colors.tertiary}
              />
            </TouchableOpacity>
          </View>
          )}

          {editingId === item.id && (
            <EditItemForm
              item={item}
              currentPrice={priceOf(item)}
              onCancel={() => setEditingId(null)}
              onSave={(price, quantity) =>
                handleSaveEdit(item, price, quantity)
              }
            />
          )}
          </View>
        )}
      />
      </>
      )}

      <BottomDock active={finished ? "/tabs/finished" : "/tabs/home"}>
        {shopping ? (
          <PurchaseDock
            cartTotal={currency(cartTotal)}
            estimate={currency(total)}
            checkedCount={checkedCount}
            onFinish={() => setFinishConfirmVisible(true)}
          />
        ) : (
        <View style={styles.footer}>
          {finished ? (
            <Text style={styles.totalText}>
              Total da compra:{" "}
              <Text style={styles.totalValue}>{currency(cartTotal)}</Text>
            </Text>
          ) : (
            <Text style={styles.totalText}>
              Estimativa:{" "}
              <Text style={styles.totalValue}>{currency(total)}</Text>
            </Text>
          )}
          {!finished && (
            <TouchableOpacity
              style={[
                styles.startShoppingButton,
                (shopping ? checkedCount === 0 : items.length === 0) &&
                  styles.disabledButton,
              ]}
              onPress={handleStartShopping}
              disabled={items.length === 0}
            >
              <FontAwesome5
                name="shopping-cart"
                size={16}
                color={colors.onPrimary}
              />
              <Text style={styles.startShoppingText}>
                Ir pro mercado ({items.length})
              </Text>
            </TouchableOpacity>
          )}
        </View>
        )}
      </BottomDock>

      <Modal
        transparent
        visible={finishConfirmVisible}
        animationType="fade"
        onRequestClose={() => setFinishConfirmVisible(false)}
      >
        <Pressable
          style={styles.confirmOverlay}
          onPress={() => setFinishConfirmVisible(false)}
        >
          <Pressable style={styles.confirmDialog}>
            <Text style={styles.confirmTitle}>Tudo no carrinho?</Text>
            <Text style={styles.confirmMessage}>
              Vamos ao caixa? A cestinha será marcada como finalizada.
            </Text>
            <View style={styles.confirmActions}>
              <Pressable
                style={styles.confirmCancel}
                onPress={() => setFinishConfirmVisible(false)}
              >
                <Text style={styles.confirmCancelText}>Ainda não</Text>
              </Pressable>
              <Pressable
                style={styles.confirmOk}
                onPress={() => {
                  setFinishConfirmVisible(false);
                  handleFinishShopping();
                }}
              >
                <Text style={styles.confirmOkText}>OK, vamos ao caixa</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
    paddingTop: 56,
  },
  centered: {
    alignItems: "center",
    justifyContent: "center",
    marginLeft: spacing.sm,
    gap: spacing.md,
    paddingHorizontal: spacing.xxl,
  },
  errorEmoji: {
    fontSize: 40,
  },
  errorText: {
    ...typography.body,
    color: colors.text,
    textAlign: "center",
  },
  retryButton: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: radius.pill,
    minHeight: TOUCH_TARGET,
    justifyContent: "center",
  },
  retryText: {
    fontFamily: fonts.textBold,
    fontSize: 16,
    color: colors.onPrimary,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: spacing.screen,
    marginBottom: spacing.md,
    gap: spacing.md,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  titleInput: {
    padding: 0,
    borderBottomWidth: 1,
    borderBottomColor: colors.primary,
  },
  title: {
    ...typography.screenTitle,
    color: colors.text,
  },
  subtitle: {
    fontFamily: fonts.text,
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },
  subtitleNumber: {
    ...typography.numberSmall,
    color: colors.textSecondary,
  },
  statusTag: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 28,
    marginTop: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
  },
  statusTagText: {
    fontFamily: fonts.textBold,
    fontSize: 12,
  },
  unboughtRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
    marginHorizontal: spacing.screen,
    marginBottom: spacing.lg,
  },
  unboughtToggle: {
    flexShrink: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    minHeight: 44,
    backgroundColor: colors.surface2,
    borderRadius: radius.pill,
  },
  unboughtText: {
    flexShrink: 1,
    fontFamily: fonts.textMedium,
    fontSize: 14,
    color: colors.primary,
  },
  titleWithSearch: {
    marginRight: TOUCH_TARGET + spacing.md,
  },
  searchSlot: {
    position: "absolute",
    right: spacing.screen,
    top: 0,
    bottom: 0,
    justifyContent: "center",
  },
  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    marginHorizontal: spacing.screen,
    marginBottom: spacing.lg,
  },
  searchRowField: {
    flex: 1,
    marginHorizontal: 0,
    marginBottom: 0,
  },
  addItemsButton: {
    width: TOUCH_TARGET,
    height: TOUCH_TARGET,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  searchBar: {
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
  addedText: {
    fontFamily: fonts.textMedium,
    fontSize: 13,
    color: colors.textSecondary,
  },
  progressTrack: {
    height: 6,
    marginHorizontal: spacing.screen,
    marginBottom: spacing.lg,
    borderRadius: radius.pill,
    backgroundColor: colors.surface2,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: radius.pill,
  },
  listContainer: {
    paddingHorizontal: spacing.screen,
    paddingBottom: spacing.screen,
    gap: spacing.md,
  },
  itemBox: {
    backgroundColor: colors.surface1,
    borderRadius: radius.card,
  },
  itemCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface1,
    padding: spacing.md,
    borderRadius: radius.card,
    minHeight: 56,
    gap: spacing.md,
  },
  itemControls: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
  },
  favoriteButton: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  checkbox: {
    width: 28,
    height: 28,
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  checkboxChecked: {
    backgroundColor: colors.success,
    borderColor: colors.success,
  },
  itemEmoji: {
    fontSize: 20,
  },
  itemInfo: {
    flex: 1,
    minWidth: 120,
    gap: 2,
  },
  itemName: {
    ...typography.itemName,
    color: colors.text,
    fontSize: 15,
    flexShrink: 1,
  },
  itemTotal: {
    ...typography.number,
    color: colors.text,
    textAlign: "right",
    marginRight: spacing.md,
  },
  itemNameChecked: {
    color: colors.textMuted,
    textDecorationLine: "line-through",
  },
  itemCategory: {
    fontFamily: fonts.text,
    fontSize: 12,
    color: colors.textSecondary,
  },
  itemPrice: {
    ...typography.numberSmall,
    color: colors.textSecondary,
  },
  quantityContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface2,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    gap: spacing.sm,
  },
  qtyButton: {
    width: 32,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  qtyText: {
    ...typography.number,
    color: colors.text,
    // Largura fixa: cabe 4 dígitos sem mexer no layout da linha.
    width: 48,
    textAlign: "center",
  },
  editButton: {
    width: TOUCH_TARGET - 8,
    height: TOUCH_TARGET - 8,
    alignItems: "center",
    justifyContent: "center",
  },
  controlSpacer: {
    flex: 1,
  },
  deleteButton: {
    width: TOUCH_TARGET - 8,
    height: TOUCH_TARGET - 8,
    alignItems: "center",
    justifyContent: "center",
  },
  confirmOverlay: {
    flex: 1,
    padding: spacing.screen,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.65)",
  },
  confirmDialog: {
    width: "100%",
    maxWidth: 420,
    padding: spacing.xl,
    gap: spacing.md,
    borderRadius: radius.card,
    backgroundColor: colors.surface1,
  },
  confirmTitle: {
    ...typography.sectionTitle,
    color: colors.text,
  },
  confirmMessage: {
    ...typography.body,
    color: colors.textSecondary,
  },
  confirmActions: {
    flexDirection: "row",
    gap: spacing.md,
    marginTop: spacing.md,
  },
  confirmCancel: {
    flex: 1,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    backgroundColor: colors.surface2,
  },
  confirmCancelText: {
    fontFamily: fonts.textMedium,
    fontSize: 14,
    color: colors.text,
  },
  confirmOk: {
    flex: 1.35,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
  },
  confirmOkText: {
    fontFamily: fonts.textBold,
    fontSize: 14,
    color: colors.onPrimary,
    textAlign: "center",
  },
  emptyContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 60,
    gap: spacing.sm,
  },
  emptyEmoji: {
    fontSize: 40,
  },
  emptyText: {
    ...typography.sectionTitle,
    color: colors.text,
  },
  emptySubtext: {
    ...typography.body,
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: "center",
    paddingHorizontal: spacing.screen,
  },
  footer: {
    padding: spacing.lg,
    backgroundColor: colors.surface1,
    borderRadius: radius.card,
    gap: spacing.md,
  },
  bottomArea: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: spacing.md,
    paddingHorizontal: spacing.screen,
    paddingBottom: spacing.lg,
  },
  estimateHint: {
    fontFamily: fonts.text,
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },
  sectionTotal: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginHorizontal: spacing.screen,
    marginBottom: spacing.md,
    paddingHorizontal: spacing.lg,
    minHeight: 44,
    backgroundColor: colors.surface2,
    borderRadius: radius.input,
  },
  sectionTotalLabel: {
    fontFamily: fonts.textMedium,
    fontSize: 14,
    color: colors.textSecondary,
    flexShrink: 1,
  },
  sectionTotalValue: {
    ...typography.number,
    color: colors.primary,
  },
  totalText: {
    fontFamily: fonts.text,
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: "center",
  },
  totalValue: {
    ...typography.number,
    color: colors.text,
  },
  footerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  startShoppingButton: {
    backgroundColor: colors.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    minHeight: TOUCH_TARGET,
    paddingVertical: spacing.lg,
    borderRadius: radius.pill,
    gap: spacing.sm,
  },
  disabledButton: {
    opacity: 0.5,
  },
  startShoppingText: {
    fontFamily: fonts.textBold,
    fontSize: 16,
    color: colors.onPrimary,
  },
});
