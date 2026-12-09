import { addListProduct, getListProducts } from "@/services/listProducts";
import { BottomDock } from "@/components/modal/bottomDock";
import { CatalogManagerModal } from "@/components/modal/catalogManager";
import {
  getListById,
  updateListName,
  updateListStatus,
} from "@/services/lists";
import { getProducts } from "@/services/products";
import {
  addFavorite,
  getFavorites,
  removeFavorite,
} from "@/services/favorites";
import {
  deleteCategory,
  getCategories,
  updateCategory,
} from "@/services/categories";
import type {
  Category,
  ListProduct,
  Product,
  ShoppingList,
} from "@/services/types";
import { colors, fonts, radius, spacing, TOUCH_TARGET, typography } from "@/theme";
import { errorMessage } from "@/theme/listStatus";
import { FontAwesome5 } from "@expo/vector-icons";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

type IconName = React.ComponentProps<typeof FontAwesome5>["name"];


const SECTIONS: { name: string; hint: string; icon: IconName }[] = [
  { name: "Hortifruti", hint: "Frescos do dia", icon: "leaf" },
  { name: "Açougue", hint: "Cortes nobres", icon: "drumstick-bite" },
  { name: "Laticínios", hint: "Queijos & leite", icon: "cheese" },
  { name: "Padaria", hint: "Fornadas quentes", icon: "bread-slice" },
  { name: "Mercearia", hint: "Grãos & pastas", icon: "box-open" },
  { name: "Bebidas", hint: "Sucos & adega", icon: "wine-glass-alt" },
  { name: "Congelados", hint: "Práticos & gelo", icon: "snowflake" },
  { name: "Limpeza", hint: "Casa perfumada", icon: "broom" },
  { name: "Higiene Pessoal", hint: "Cuidado & banho", icon: "pump-soap" },
  { name: "Pet Shop", hint: "Rounds & carinho", icon: "paw" },
];

const currency = (value: number) =>
  value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

const priceOf = (item: ListProduct) => item.currentPrice ?? item.basePrice ?? 0;
const normalizeSearch = (value: string) =>
  value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

export default function EmptyBasket() {
  const router = useRouter();
  const { listId } = useLocalSearchParams<{ listId?: string }>();

  const [list, setList] = useState<ShoppingList | null>(null);
  const [items, setItems] = useState<ListProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [addingName, setAddingName] = useState<string | null>(null);
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState("");
  const [savingName, setSavingName] = useState(false);
  const [catalog, setCatalog] = useState<Product[] | null>(null);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchAttempt, setSearchAttempt] = useState(0);
  const searching = search.trim().length > 0;
  const [browse, setBrowse] = useState<
    { kind: "category"; id?: number; name: string } | { kind: "favorites" } | null
  >(null);
  const [browseItems, setBrowseItems] = useState<Product[] | null>(null);
  const [browseLoading, setBrowseLoading] = useState(false);
  const [browseError, setBrowseError] = useState<string | null>(null);
  const [browseAttempt, setBrowseAttempt] = useState(0);
  const [catalogVisible, setCatalogVisible] = useState(false);
  const [catalogTab, setCatalogTab] = useState<"PRODUCTS" | "CATEGORIES">(
    "PRODUCTS",
  );
  const [catalogInitialName, setCatalogInitialName] = useState("");
  const [extraCategories, setExtraCategories] = useState<Category[]>([]);
  const [apiCategories, setApiCategories] = useState<Category[] | null>(null);
  const [editingSection, setEditingSection] = useState(false);
  const [sectionNameDraft, setSectionNameDraft] = useState("");

  // Ao voltar da tela da cestinha, recarrega os itens (podem ter sido removidos).
  const [favoriteProducts, setFavoriteProducts] = useState<Product[]>([]);
  const [favoritePending, setFavoritePending] = useState<string | null>(null);
  const currentListId = list?.id;
  useFocusEffect(
    useCallback(() => {
      getFavorites()
        .then(setFavoriteProducts)
        .catch(() => setFavoriteProducts([]));
      if (!currentListId) return;
      getListProducts(currentListId)
        .then(setItems)
        .catch(() => undefined);
    }, [currentListId]),
  );

  useEffect(() => {
    if (!browse) return;

    const controller = new AbortController();
    setBrowseItems(null);
    setBrowseLoading(true);
    setBrowseError(null);

    const request =
      browse.kind === "favorites"
        ? getFavorites(controller.signal)
        : getProducts({ category: browse.name, active: true }, controller.signal);

    request
      .then((products) => {
        if (controller.signal.aborted) return;
        setBrowseItems(products);
        setBrowseLoading(false);
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        setBrowseLoading(false);
        setBrowseError(errorMessage(error));
      });

    return () => controller.abort();
  }, [browse, browseAttempt]);

  useEffect(() => {
    if (!listId) return;
    (async () => {
      try {
        const current = await getListById(listId);
        setList(current);
        setItems(await getListProducts(current.id));
      } catch (error) {
        Alert.alert("Ops", errorMessage(error));
      } finally {
        setLoading(false);
      }
    })();
  }, [listId]);

  useEffect(() => {
    getCategories()
      .then(setApiCategories)
      .catch((error) => Alert.alert("Ops", errorMessage(error)));
  }, []);

  useEffect(() => {
    if (!searching || catalog !== null) return;

    const controller = new AbortController();
    setSearchLoading(true);
    setSearchError(null);
    getProducts({ active: true }, controller.signal)
      .then((products) => {
        if (!controller.signal.aborted) {
          setSearchLoading(false);
          setCatalog(products);
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setSearchLoading(false);
          setSearchError(errorMessage(error));
        }
      });

    return () => controller.abort();
  }, [searching, catalog, searchAttempt]);

  const estimate = items.reduce(
    (sum, item) => sum + priceOf(item) * item.plannedQuantity,
    0,
  );
  const addedIds = new Set(items.map((item) => item.product.id));
  const favorites = favoriteProducts.filter(
    (product) => !addedIds.has(product.id),
  );
  const searchResults = (catalog ?? []).filter((product) =>
    normalizeSearch(product.name).includes(normalizeSearch(search)),
  );
  const knownSections = apiCategories
    ? apiCategories.map((category) => ({
        id: category.id,
        name: category.name,
        hint:
          SECTIONS.find(
            (section) =>
              normalizeSearch(section.name) ===
              normalizeSearch(category.name),
          )?.hint ?? "Produtos da categoria",
        icon:
          SECTIONS.find(
            (section) =>
              normalizeSearch(section.name) ===
              normalizeSearch(category.name),
          )?.icon ?? ("box-open" as IconName),
      }))
    : SECTIONS.map((section) => ({
        ...section,
        id: undefined,
      }));
  const sections = [
    ...knownSections,
    ...extraCategories
      .filter(
        (category) =>
          !knownSections.some((section) => section.id === category.id),
      )
      .map((category) => ({
        id: category.id,
        name: category.name,
        hint: "Produtos da categoria",
        icon: "box-open" as IconName,
      })),
  ];

  const saveProduct = async (product: Product, listId: string) => {
    const created = await addListProduct({
      shoppingListId: listId,
      productId: product.id,
      plannedQuantity: 1,
      basePrice: product.lastPrice ?? 0,
    });
    setItems((prev) => [...prev, created]);
  };

  const addProduct = async (product: Product) => {
    if (!list || addingName) return;
    try {
      setAddingName(product.name);
      await saveProduct(product, list.id);
    } catch (error) {
      Alert.alert("Ops", errorMessage(error));
    } finally {
      setAddingName(null);
    }
  };

  const toggleFavorite = async (product: Product) => {
    if (favoritePending) return;
    const exists = favoriteProducts.some((item) => item.id === product.id);
    setFavoritePending(product.id);
    setFavoriteProducts((current) =>
      exists
        ? current.filter((item) => item.id !== product.id)
        : [product, ...current],
    );
    try {
      if (exists) await removeFavorite(product.id);
      else await addFavorite(product.id);
    } catch (error) {
      setFavoriteProducts((current) =>
        exists
          ? [product, ...current]
          : current.filter((item) => item.id !== product.id),
      );
      Alert.alert("Ops", errorMessage(error));
    } finally {
      setFavoritePending(null);
    }
  };

  const goShopping = async () => {
    if (!list || items.length === 0) return;
    try {
      await updateListStatus(list.id, "SHOPPING");
      router.replace("/lists");
    } catch (error) {
      Alert.alert("Ops", errorMessage(error));
    }
  };

  const saveName = async () => {
    if (!list || savingName) return;
    const trimmed = nameDraft.trim();
    setEditingName(false);
    if (!trimmed || trimmed === list.name) return;

    try {
      setSavingName(true);
      const updated = await updateListName(list.id, trimmed);
      setList(updated);
    } catch (error) {
      Alert.alert("Ops", errorMessage(error));
    } finally {
      setSavingName(false);
    }
  };

  const saveSectionName = async () => {
    if (browse?.kind !== "category" || !browse.id || savingName) return;
    const trimmed = sectionNameDraft.trim();
    setEditingSection(false);
    if (!trimmed || trimmed === browse.name) return;
    try {
      setSavingName(true);
      const updated = await updateCategory(browse.id, trimmed);
      setApiCategories((current) =>
        current?.map((item) => (item.id === updated.id ? updated : item)) ??
        current,
      );
      setBrowse({ kind: "category", id: updated.id, name: updated.name });
      setBrowseItems(null);
      setBrowseAttempt((attempt) => attempt + 1);
    } catch (error) {
      Alert.alert("Ops", errorMessage(error));
    } finally {
      setSavingName(false);
    }
  };

  const removeSection = () => {
    if (browse?.kind !== "category" || !browse.id) return;
    Alert.alert(
      "Excluir seção",
      `Ocultar "${browse.name}" das novas buscas? Os produtos da seção continuam existindo no catálogo.`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Excluir",
          style: "destructive",
          onPress: async () => {
            try {
              await deleteCategory(browse.id!);
              setApiCategories((current) =>
                current?.filter((item) => item.id !== browse.id) ?? current,
              );
              setBrowse(null);
            } catch (error) {
              Alert.alert("Ops", errorMessage(error));
            }
          },
        },
      ],
    );
  };

  const goBack = () =>
    router.canGoBack() ? router.back() : router.replace("/tabs/home");

  const renderProducts = (products: Product[], emptyText: string) =>
    products.length === 0 ? (
      <Text style={styles.emptyText}>{emptyText}</Text>
    ) : (
      <View style={styles.searchResults}>
        {products.map((product) => {
          const added = items.some((item) => item.product.id === product.id);
          return (
            <View key={product.id} style={styles.searchResult}>
              <View style={styles.searchResultDetails}>
                <Text style={styles.sectionName}>{product.name}</Text>
                <Text style={styles.sectionHint}>
                  {product.category?.name ?? "Sem categoria"} ·{" "}
                  {currency(product.lastPrice ?? 0)}
                </Text>
              </View>
              <Pressable
                style={styles.favoriteButton}
                onPress={() => toggleFavorite(product)}
                disabled={favoritePending === product.id}
                accessibilityLabel={
                  favoriteProducts.some((item) => item.id === product.id)
                    ? `Desfavoritar ${product.name}`
                    : `Favoritar ${product.name}`
                }
              >
                <FontAwesome5
                  name="heart"
                  solid={favoriteProducts.some(
                    (item) => item.id === product.id,
                  )}
                  size={16}
                  color={
                    favoriteProducts.some((item) => item.id === product.id)
                      ? colors.tertiary
                      : colors.textMuted
                  }
                />
              </Pressable>
              <Pressable
                style={[styles.addCircle, added && styles.addCircleDone]}
                disabled={added || addingName !== null}
                onPress={() => addProduct(product)}
                accessibilityLabel={
                  added
                    ? `${product.name} já está na cestinha`
                    : `Adicionar ${product.name}`
                }
              >
                {addingName === product.name ? (
                  <ActivityIndicator size="small" color={colors.onPrimary} />
                ) : (
                  <FontAwesome5
                    name={added ? "check" : "plus"}
                    size={14}
                    color={added ? colors.textSecondary : colors.onPrimary}
                  />
                )}
              </Pressable>
            </View>
          );
        })}
      </View>
    );

  if (loading) {
    return (
      <View style={[styles.container, styles.centered]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.topBar}>
        <Pressable style={styles.iconButton} onPress={goBack}>
          <FontAwesome5 name="arrow-left" size={18} color={colors.text} />
        </Pressable>
        {editingName ? (
          <TextInput
            style={[styles.topTitle, styles.topTitleInput]}
            value={nameDraft}
            onChangeText={setNameDraft}
            onBlur={saveName}
            onSubmitEditing={saveName}
            autoFocus
            selectTextOnFocus
            maxLength={60}
            returnKeyType="done"
            editable={!savingName}
          />
        ) : (
          <Pressable
            style={styles.titlePressable}
            onPress={() => {
              setNameDraft(list?.name ?? "");
              setEditingName(true);
            }}
            accessibilityLabel="Editar nome da cestinha"
          >
            <Text style={styles.topTitle} numberOfLines={1}>
              {list?.name ?? "Cestinha"}
            </Text>
            <FontAwesome5
              name="pencil-alt"
              size={11}
              color={colors.textSecondary}
            />
          </Pressable>
        )}
        <Pressable
          style={styles.cartButton}
          onPress={() =>
            list &&
            router.navigate({
              pathname: "/planning",
              params: { listId: list.id },
            })
          }
          accessibilityLabel="Ver cestinha"
        >
          <FontAwesome5
            name="shopping-basket"
            size={16}
            color={colors.onPrimary}
          />
          <Text style={styles.cartCount}>{items.length}</Text>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.search}>
          <FontAwesome5 name="search" size={16} color={colors.textSecondary} />
          <TextInput
            style={styles.searchInput}
            value={search}
            onChangeText={setSearch}
            placeholder="Buscar ou adicionar item"
            placeholderTextColor={colors.textSecondary}
          />
        </View>

        <View style={styles.catalogActions}>
          <Pressable
            style={styles.catalogAction}
            onPress={() => {
              setCatalogTab("PRODUCTS");
              setCatalogInitialName("");
              setCatalogVisible(true);
            }}
          >
            <FontAwesome5 name="plus" size={13} color={colors.primary} />
            <Text style={styles.catalogActionText}>Adicionar produto</Text>
          </Pressable>
          <Pressable
            style={styles.catalogAction}
            onPress={() => {
              setCatalogTab("CATEGORIES");
              setCatalogInitialName("");
              setCatalogVisible(true);
            }}
          >
            <FontAwesome5 name="folder-plus" size={13} color={colors.primary} />
            <Text style={styles.catalogActionText}>Adicionar seção</Text>
          </Pressable>
        </View>

        {items.length === 0 ? (
          <Text style={styles.emptyText}>
            Sua cestinha está vazia. Bora encher?
          </Text>
        ) : (
          <Text style={styles.emptyText}>
            {items.length} {items.length === 1 ? "item" : "itens"} na cestinha
          </Text>
        )}

        {searching ? (
          searchLoading ? (
            <ActivityIndicator
              style={styles.searchFeedback}
              color={colors.primary}
            />
          ) : searchError ? (
            <View style={styles.searchFeedback}>
              <Text style={styles.emptyText}>{searchError}</Text>
              <Pressable
                onPress={() => setSearchAttempt((attempt) => attempt + 1)}
              >
                <Text style={styles.retryText}>Tentar de novo</Text>
              </Pressable>
            </View>
          ) : (
            <>
              {renderProducts(
                searchResults,
                "Não achamos nada com esse nome.",
              )}
              {searchResults.length === 0 && (
                <Pressable
                  style={styles.createFromSearch}
                  onPress={() => {
                    setCatalogTab("PRODUCTS");
                    setCatalogInitialName(search.trim());
                    setCatalogVisible(true);
                  }}
                >
                  <FontAwesome5
                    name="plus"
                    size={13}
                    color={colors.onPrimary}
                  />
                  <Text style={styles.createFromSearchText}>
                    Cadastrar "{search.trim()}"
                  </Text>
                </Pressable>
              )}
            </>
          )
        ) : browse ? (
          <>
            <View style={styles.browseHeader}>
              <Pressable
                style={styles.browseBack}
                onPress={() => setBrowse(null)}
                accessibilityLabel="Voltar para as seções"
              >
                <FontAwesome5
                  name="arrow-left"
                  size={14}
                  color={colors.primary}
                />
              </Pressable>
              {browse.kind === "category" && editingSection ? (
                <TextInput
                  style={[styles.browseTitle, styles.browseTitleInput]}
                  value={sectionNameDraft}
                  onChangeText={setSectionNameDraft}
                  autoFocus
                  selectTextOnFocus
                  onBlur={saveSectionName}
                  onSubmitEditing={saveSectionName}
                  returnKeyType="done"
                  maxLength={100}
                />
              ) : (
                <Text style={styles.browseTitle}>
                  {browse.kind === "favorites" ? "Favoritos" : browse.name}
                </Text>
              )}
              {browse.kind === "category" && (
                <View style={styles.sectionActions}>
                  <Pressable
                    style={styles.sectionAction}
                    onPress={() => {
                      setSectionNameDraft(browse.name);
                      setEditingSection(true);
                    }}
                    accessibilityLabel="Editar seção"
                  >
                    <FontAwesome5
                      name="pencil-alt"
                      size={13}
                      color={colors.primary}
                    />
                  </Pressable>
                  <Pressable
                    style={styles.sectionAction}
                    onPress={removeSection}
                    accessibilityLabel="Excluir seção"
                  >
                    <FontAwesome5
                      name="trash-alt"
                      size={13}
                      color={colors.tertiary}
                    />
                  </Pressable>
                </View>
              )}
            </View>

            {browseLoading ? (
              <ActivityIndicator
                style={styles.searchFeedback}
                color={colors.primary}
              />
            ) : browseError ? (
              <View style={styles.searchFeedback}>
                <Text style={styles.emptyText}>{browseError}</Text>
                <Pressable
                  onPress={() => setBrowseAttempt((attempt) => attempt + 1)}
                >
                  <Text style={styles.retryText}>Tentar de novo</Text>
                </Pressable>
              </View>
            ) : (
              renderProducts(
                browseItems ?? [],
                browse.kind === "favorites"
                  ? "Você ainda não tem favoritos."
                  : "Nenhum produto nesta seção.",
              )
            )}
          </>
        ) : (
          <>
            {favorites.length > 0 && (
              <>
                <Text style={styles.sectionTitle}>Os de sempre</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.chips}
                >
                  {favorites.map((product) => (
                    <Pressable
                      key={product.id}
                      style={styles.chip}
                      onPress={() => addProduct(product)}
                      disabled={addingName !== null}
                    >
                      <Text style={styles.chipText}>{product.name}</Text>
                      {addingName === product.name ? (
                        <ActivityIndicator size="small" color={colors.primary} />
                      ) : (
                        <FontAwesome5 name="plus" size={12} color={colors.primary} />
                      )}
                    </Pressable>
                  ))}
                </ScrollView>
              </>
            )}

            <Text style={styles.sectionTitle}>Explorar por seção</Text>
            <View style={styles.grid}>
              {sections.map((section) => (
                <Pressable
                  key={section.name}
                  style={styles.sectionCard}
                  onPress={() =>
                    setBrowse({
                      kind: "category",
                      id: section.id,
                      name: section.name,
                    })
                  }
                  accessibilityLabel={`Abrir ${section.name}`}
                >
                  <View style={styles.sectionIcon}>
                    <FontAwesome5
                      name={section.icon}
                      size={18}
                      color={colors.primary}
                    />
                  </View>
                  <Text style={styles.sectionName}>{section.name}</Text>
                  <Text style={styles.sectionHint}>{section.hint}</Text>
                </Pressable>
              ))}
            </View>

            <Pressable
              style={styles.favoritesLink}
              onPress={() => setBrowse({ kind: "favorites" })}
            >
              <FontAwesome5 name="star" size={14} color={colors.secondary} />
              <Text style={styles.favoritesText}>Escolher dos favoritos</Text>
            </Pressable>
          </>
        )}
      </ScrollView>

      <BottomDock active="/tabs/home">
        <View style={styles.footer}>
          <View>
            <Text style={styles.footerLabel}>Estimado</Text>
            <Text style={styles.footerValue}>{currency(estimate)}</Text>
          </View>
          <Pressable
            style={[styles.goButton, items.length === 0 && styles.goDisabled]}
            onPress={goShopping}
            disabled={items.length === 0}
          >
            <Text
              style={[
                styles.goText,
                items.length === 0 && styles.goTextDisabled,
              ]}
            >
              Ir ao mercado
            </Text>
          </Pressable>
        </View>
      </BottomDock>
      <CatalogManagerModal
        visible={catalogVisible}
        initialTab={catalogTab}
        initialProductName={catalogInitialName}
        onClose={() => setCatalogVisible(false)}
        onProductCreated={async (product) => {
          setCatalog((current) =>
            current ? [product, ...current] : current,
          );
          setExtraCategories((current) => {
            if (
              !product.category ||
              current.some((item) => item.id === product.category?.id)
            ) {
              return current;
            }
            return [...current, product.category];
          });
          if (catalogInitialName.trim() && list) {
            await saveProduct(product, list.id);
          }
        }}
        onCategoryCreated={(category) =>
          setExtraCategories((current) => [...current, category])
        }
        onProductDeleted={(productId) => {
          setCatalog((current) =>
            current?.filter((item) => item.id !== productId) ?? current,
          );
          setBrowseItems((current) =>
            current?.filter((item) => item.id !== productId) ?? current,
          );
        }}
      />
    </View>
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
    backgroundColor: colors.surface1,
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
  cartButton: {
    minWidth: TOUCH_TARGET,
    height: TOUCH_TARGET,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
  },
  cartCount: {
    fontFamily: fonts.textBold,
    fontSize: 15,
    color: colors.onPrimary,
  },
  topTitle: {
    textAlign: "center",
    fontFamily: fonts.textBold,
    fontSize: 20,
    color: colors.text,
  },
  titlePressable: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
  },
  topTitleInput: {
    flex: 1,
    paddingVertical: 0,
    borderBottomWidth: 1,
    borderBottomColor: colors.primary,
  },
  content: {
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  search: {
    height: 52,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    backgroundColor: colors.surface1,
    borderRadius: radius.input,
  },
  catalogActions: {
    flexDirection: "row",
    gap: spacing.md,
    marginTop: spacing.md,
  },
  catalogAction: {
    flex: 1,
    minHeight: 44,
    flexDirection: "row",
    gap: spacing.sm,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    backgroundColor: colors.surface1,
  },
  catalogActionText: {
    fontFamily: fonts.textMedium,
    fontSize: 13,
    color: colors.primary,
  },
  searchInput: {
    flex: 1,
    ...typography.body,
    color: colors.text,
  },
  createFromSearch: {
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    minHeight: TOUCH_TARGET,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    marginTop: spacing.md,
  },
  createFromSearchText: {
    fontFamily: fonts.textBold,
    fontSize: 14,
    color: colors.onPrimary,
  },
  searchFeedback: {
    alignItems: "center",
    marginVertical: spacing.xl,
  },
  searchResults: {
    gap: spacing.sm,
  },
  searchResult: {
    flexDirection: "row",
    alignItems: "center",
    padding: spacing.lg,
    backgroundColor: colors.surface1,
    borderRadius: radius.card,
    gap: spacing.md,
  },
  searchResultDetails: { flex: 1 },
  favoriteButton: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  addCircle: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  addCircleDone: {
    backgroundColor: colors.surface2,
  },
  browseHeader: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: TOUCH_TARGET,
    marginBottom: spacing.md,
  },
  browseBack: {
    width: 40,
    height: TOUCH_TARGET,
    alignItems: "center",
    justifyContent: "center",
  },
  browseTitle: {
    flex: 1,
    ...typography.sectionTitle,
    color: colors.text,
  },
  browseTitleInput: {
    paddingVertical: 0,
    borderBottomWidth: 1,
    borderBottomColor: colors.primary,
  },
  sectionActions: {
    flexDirection: "row",
    alignItems: "center",
  },
  sectionAction: {
    width: TOUCH_TARGET,
    height: TOUCH_TARGET,
    alignItems: "center",
    justifyContent: "center",
  },
  retryText: {
    fontFamily: fonts.textBold,
    fontSize: 14,
    color: colors.primary,
  },
  emptyText: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: "center",
    marginVertical: spacing.xxl,
  },
  sectionTitle: {
    ...typography.sectionTitle,
    color: colors.text,
    marginBottom: spacing.md,
  },
  chips: {
    gap: spacing.md,
    paddingBottom: spacing.xl,
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    minHeight: 44,
    paddingHorizontal: spacing.lg,
    backgroundColor: colors.surface2,
    borderRadius: radius.pill,
  },
  chipText: {
    fontFamily: fonts.textMedium,
    fontSize: 15,
    color: colors.text,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.md,
  },
  sectionCard: {
    width: "48%",
    flexGrow: 1,
    padding: spacing.lg,
    backgroundColor: colors.surface1,
    borderRadius: radius.card,
    gap: 2,
  },
  sectionIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.input,
    backgroundColor: colors.surface2,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.md,
  },
  sectionName: { ...typography.itemName, color: colors.text },
  sectionHint: {
    fontFamily: fonts.text,
    fontSize: 13,
    color: colors.textSecondary,
  },
  favoritesLink: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    minHeight: TOUCH_TARGET,
    marginTop: spacing.xl,
  },
  favoritesText: {
    fontFamily: fonts.textMedium,
    fontSize: 16,
    color: colors.secondary,
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: spacing.lg,
    backgroundColor: colors.surface1,
    borderRadius: radius.card,
  },
  footerLabel: {
    fontFamily: fonts.text,
    fontSize: 13,
    color: colors.textSecondary,
  },
  footerValue: { ...typography.numberHighlight, fontSize: 24, color: colors.text },
  goButton: {
    minHeight: TOUCH_TARGET + 8,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  goDisabled: { backgroundColor: colors.surface2 },
  goText: { fontFamily: fonts.textBold, fontSize: 16, color: colors.onPrimary },
  goTextDisabled: { color: colors.textSecondary },
});
