import { FontAwesome5 } from "@expo/vector-icons";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { createCategory, getCategories } from "../../services/categories";
import {
  createProduct,
  deleteProduct,
  getProducts,
} from "../../services/products";
import type { Category, Product } from "../../services/types";
import {
  colors,
  fonts,
  radius,
  spacing,
  TOUCH_TARGET,
  typography,
} from "../../theme";
import { errorMessage } from "../../theme/listStatus";

type Tab = "PRODUCTS" | "CATEGORIES";

interface CatalogManagerModalProps {
  visible: boolean;
  initialTab?: Tab;
  initialProductName?: string;
  onClose: () => void;
  onProductCreated: (product: Product) => Promise<void> | void;
  onCategoryCreated: (category: Category) => void;
  onProductDeleted: (productId: string) => void;
}

const parsePrice = (value: string) => Number(value.replace(",", ".").trim());

export function CatalogManagerModal({
  visible,
  initialTab = "PRODUCTS",
  initialProductName = "",
  onClose,
  onProductCreated,
  onCategoryCreated,
  onProductDeleted,
}: CatalogManagerModalProps) {
  const [tab, setTab] = useState<Tab>("PRODUCTS");
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [productName, setProductName] = useState(initialProductName);
  const [categoryId, setCategoryId] = useState<number | undefined>();
  const [saleType, setSaleType] = useState<"UNIT" | "WEIGHT">("UNIT");
  const [price, setPrice] = useState("");
  const [categoryName, setCategoryName] = useState("");

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const [categoryList, productList] = await Promise.all([
        getCategories(),
        getProducts({ active: true }),
      ]);
      setCategories(categoryList);
      setProducts(productList);
      setCategoryId((current) => current ?? categoryList[0]?.id);
    } catch (error) {
      Alert.alert("Ops", errorMessage(error));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!visible) return;
    setProductName(initialProductName);
    setTab(initialTab);
    load();
  }, [visible, initialProductName, initialTab, load]);

  const handleCreateProduct = async () => {
    const name = productName.trim();
    const lastPrice = price.trim() ? parsePrice(price) : 0;
    if (!name) return Alert.alert("Quase lá", "Informe o nome do produto.");
    if (!categoryId) return Alert.alert("Quase lá", "Escolha uma categoria.");
    if (!Number.isFinite(lastPrice) || lastPrice < 0) {
      return Alert.alert("Quase lá", "Informe um preço válido.");
    }

    try {
      setSaving(true);
      const product = await createProduct({
        name,
        categoryId,
        saleType,
        lastPrice,
        active: true,
      });
      setProducts((current) => [product, ...current]);
      setProductName("");
      setPrice("");
      await onProductCreated(product);
      onClose();
    } catch (error) {
      Alert.alert("Ops", errorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const handleCreateCategory = async () => {
    const name = categoryName.trim();
    if (!name) return Alert.alert("Quase lá", "Informe o nome da categoria.");

    try {
      setSaving(true);
      const category = await createCategory({ name, active: true });
      setCategories((current) => [...current, category]);
      setCategoryId(category.id);
      setCategoryName("");
      onCategoryCreated(category);
      Alert.alert("Pronto", `Categoria "${category.name}" criada.`);
    } catch (error) {
      Alert.alert("Ops", errorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const confirmDeleteProduct = (product: Product) => {
    Alert.alert(
      "Desativar produto",
      `Remover "${product.name}" do catálogo? Ele não aparecerá em novas buscas.`,
      [
        { text: "Voltar", style: "cancel" },
        {
          text: "Remover",
          style: "destructive",
          onPress: async () => {
            try {
              setSaving(true);
              await deleteProduct(product.id);
              setProducts((current) =>
                current.filter((item) => item.id !== product.id),
              );
              onProductDeleted(product.id);
            } catch (error) {
              Alert.alert("Ops", errorMessage(error));
            } finally {
              setSaving(false);
            }
          },
        },
      ],
    );
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <View style={styles.indicator} />
          <View style={styles.header}>
            <Text style={styles.title}>Gerenciar catálogo</Text>
            <Pressable
              onPress={onClose}
              style={styles.iconButton}
              accessibilityLabel="Fechar gerenciador"
            >
              <FontAwesome5
                name="times"
                size={16}
                color={colors.textSecondary}
              />
            </Pressable>
          </View>

          <View style={styles.tabs}>
            {(["PRODUCTS", "CATEGORIES"] as Tab[]).map((value) => (
              <Pressable
                key={value}
                style={[styles.tab, tab === value && styles.tabActive]}
                onPress={() => setTab(value)}
              >
                <Text
                  style={[
                    styles.tabText,
                    tab === value && styles.tabTextActive,
                  ]}
                >
                  {value === "PRODUCTS" ? "Produtos" : "Categorias"}
                </Text>
              </Pressable>
            ))}
          </View>

          {loading ? (
            <ActivityIndicator
              size="large"
              color={colors.primary}
              style={styles.loader}
            />
          ) : tab === "PRODUCTS" ? (
            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.content}
            >
              <Text style={styles.label}>Nome do produto</Text>
              <TextInput
                style={styles.input}
                value={productName}
                onChangeText={setProductName}
                placeholder="Ex.: Leite integral"
                placeholderTextColor={colors.textMuted}
                maxLength={255}
              />

              <Text style={styles.label}>Categoria</Text>
              <View style={styles.optionRow}>
                {categories.map((category) => (
                  <Pressable
                    key={category.id}
                    style={[
                      styles.option,
                      categoryId === category.id && styles.optionActive,
                    ]}
                    onPress={() => setCategoryId(category.id)}
                  >
                    <Text
                      style={[
                        styles.optionText,
                        categoryId === category.id && styles.optionTextActive,
                      ]}
                    >
                      {category.name}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <Text style={styles.label}>Tipo e preço estimado</Text>
              <View style={styles.formRow}>
                <Pressable
                  style={[styles.option, saleType === "UNIT" && styles.optionActive]}
                  onPress={() => setSaleType("UNIT")}
                >
                  <Text
                    style={[
                      styles.optionText,
                      saleType === "UNIT" && styles.optionTextActive,
                    ]}
                  >
                    Unidade
                  </Text>
                </Pressable>
                <Pressable
                  style={[
                    styles.option,
                    saleType === "WEIGHT" && styles.optionActive,
                  ]}
                  onPress={() => setSaleType("WEIGHT")}
                >
                  <Text
                    style={[
                      styles.optionText,
                      saleType === "WEIGHT" && styles.optionTextActive,
                    ]}
                  >
                    Peso (kg)
                  </Text>
                </Pressable>
                <TextInput
                  style={[styles.input, styles.priceInput]}
                  value={price}
                  onChangeText={setPrice}
                  keyboardType="decimal-pad"
                  placeholder="0,00"
                  placeholderTextColor={colors.textMuted}
                />
              </View>

              <Pressable
                style={[styles.primaryButton, saving && styles.disabled]}
                onPress={handleCreateProduct}
                disabled={saving}
              >
                {saving ? (
                  <ActivityIndicator color={colors.onPrimary} />
                ) : (
                  <>
                    <FontAwesome5
                      name="plus"
                      size={13}
                      color={colors.onPrimary}
                    />
                    <Text style={styles.primaryText}>Cadastrar produto</Text>
                  </>
                )}
              </Pressable>

              <Text style={styles.sectionTitle}>Produtos ativos</Text>
              {products.length === 0 ? (
                <Text style={styles.empty}>Nenhum produto cadastrado.</Text>
              ) : (
                products.map((product) => (
                  <View key={product.id} style={styles.productRow}>
                    <View style={styles.productInfo}>
                      <Text style={styles.productName} numberOfLines={1}>
                        {product.name}
                      </Text>
                      <Text style={styles.productMeta}>
                        {product.category?.name ?? "Sem categoria"}
                      </Text>
                    </View>
                    <Pressable
                      style={styles.deleteButton}
                      onPress={() => confirmDeleteProduct(product)}
                      disabled={saving}
                      accessibilityLabel={`Desativar ${product.name}`}
                    >
                      <FontAwesome5
                        name="trash-alt"
                        size={15}
                        color={colors.tertiary}
                      />
                    </Pressable>
                  </View>
                ))
              )}
            </ScrollView>
          ) : (
            <View style={styles.content}>
              <Text style={styles.label}>Nova categoria</Text>
              <TextInput
                style={styles.input}
                value={categoryName}
                onChangeText={setCategoryName}
                placeholder="Ex.: Congelados"
                placeholderTextColor={colors.textMuted}
                maxLength={100}
              />
              <Pressable
                style={[styles.primaryButton, saving && styles.disabled]}
                onPress={handleCreateCategory}
                disabled={saving}
              >
                <Text style={styles.primaryText}>Criar categoria</Text>
              </Pressable>

              <Text style={styles.sectionTitle}>Categorias existentes</Text>
              <FlatList
                data={categories}
                keyExtractor={(item) => String(item.id)}
                renderItem={({ item }) => (
                  <View style={styles.categoryRow}>
                    <FontAwesome5
                      name="folder"
                      size={14}
                      color={colors.secondary}
                    />
                    <Text style={styles.categoryName}>{item.name}</Text>
                  </View>
                )}
              />
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(0,0,0,0.65)",
  },
  sheet: {
    maxHeight: "88%",
    backgroundColor: colors.surface1,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    paddingBottom: spacing.xl,
  },
  indicator: {
    width: 40,
    height: 4,
    alignSelf: "center",
    borderRadius: radius.pill,
    backgroundColor: colors.border,
    marginBottom: spacing.md,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  title: {
    ...typography.sectionTitle,
    color: colors.text,
  },
  iconButton: {
    width: TOUCH_TARGET,
    height: TOUCH_TARGET,
    alignItems: "center",
    justifyContent: "center",
  },
  tabs: {
    flexDirection: "row",
    padding: spacing.xs,
    borderRadius: radius.pill,
    backgroundColor: colors.surface2,
    marginVertical: spacing.md,
  },
  tab: {
    flex: 1,
    minHeight: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
  },
  tabActive: {
    backgroundColor: colors.primary,
  },
  tabText: {
    fontFamily: fonts.textMedium,
    fontSize: 14,
    color: colors.textSecondary,
  },
  tabTextActive: {
    color: colors.onPrimary,
  },
  loader: {
    marginVertical: spacing.xxl,
  },
  content: {
    gap: spacing.md,
    paddingBottom: spacing.md,
  },
  label: {
    ...typography.label,
    color: colors.textSecondary,
  },
  input: {
    minHeight: TOUCH_TARGET,
    borderRadius: radius.input,
    backgroundColor: colors.surface2,
    paddingHorizontal: spacing.lg,
    color: colors.text,
    fontFamily: fonts.text,
    fontSize: 16,
  },
  optionRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  option: {
    minHeight: 40,
    paddingHorizontal: spacing.lg,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    backgroundColor: colors.surface2,
  },
  optionActive: {
    backgroundColor: colors.primary,
  },
  optionText: {
    fontFamily: fonts.textMedium,
    fontSize: 13,
    color: colors.textSecondary,
  },
  optionTextActive: {
    color: colors.onPrimary,
  },
  formRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  priceInput: {
    flex: 1,
  },
  primaryButton: {
    minHeight: TOUCH_TARGET,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
  },
  primaryText: {
    fontFamily: fonts.textBold,
    fontSize: 15,
    color: colors.onPrimary,
  },
  disabled: {
    opacity: 0.5,
  },
  sectionTitle: {
    ...typography.sectionTitle,
    color: colors.text,
    marginTop: spacing.lg,
  },
  productRow: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 56,
    paddingLeft: spacing.lg,
    borderRadius: radius.card,
    backgroundColor: colors.surface2,
  },
  productInfo: {
    flex: 1,
    minWidth: 0,
  },
  productName: {
    ...typography.itemName,
    color: colors.text,
  },
  productMeta: {
    fontFamily: fonts.text,
    fontSize: 12,
    color: colors.textSecondary,
  },
  deleteButton: {
    width: TOUCH_TARGET,
    height: TOUCH_TARGET,
    alignItems: "center",
    justifyContent: "center",
  },
  categoryRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    minHeight: 48,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.input,
    backgroundColor: colors.surface2,
    marginBottom: spacing.sm,
  },
  categoryName: {
    ...typography.itemName,
    color: colors.text,
  },
  empty: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: "center",
    paddingVertical: spacing.xl,
  },
});
