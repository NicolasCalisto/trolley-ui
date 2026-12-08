import { useState } from "react";
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import type { ListProduct } from "../../services/types";
import { colors, fonts, radius, spacing, TOUCH_TARGET } from "../../theme";

export const isWeightItem = (item: ListProduct) =>
  (item.saleType ?? item.product.saleType) === "WEIGHT";

// Aceita vírgula como separador decimal.
const parseNumber = (text: string) => Number(text.trim().replace(",", "."));
const formatNumber = (value: number) => String(value).replace(".", ",");

interface EditItemFormProps {
  item: ListProduct;
  currentPrice: number;
  onCancel: () => void;
  onSave: (price: number, quantity: number) => Promise<void>;
}

export function EditItemForm({
  item,
  currentPrice,
  onCancel,
  onSave,
}: EditItemFormProps) {
  const weight = isWeightItem(item);
  const [price, setPrice] = useState(formatNumber(currentPrice));
  const [quantity, setQuantity] = useState(formatNumber(item.plannedQuantity));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async () => {
    const newPrice = parseNumber(price);
    const newQuantity = weight ? parseNumber(quantity) : item.plannedQuantity;

    if (!Number.isFinite(newPrice) || newPrice < 0) {
      setError("Informe um valor válido.");
      return;
    }
    if (!Number.isFinite(newQuantity) || newQuantity <= 0) {
      setError("Informe um peso válido.");
      return;
    }

    try {
      setSaving(true);
      await onSave(newPrice, newQuantity);
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.fields}>
        <View style={styles.field}>
          <Text style={styles.label}>
            {weight ? "Valor por kg (R$)" : "Valor (R$)"}
          </Text>
          <TextInput
            style={styles.input}
            value={price}
            onChangeText={setPrice}
            keyboardType="decimal-pad"
            placeholder="0,00"
            placeholderTextColor={colors.textMuted}
            selectTextOnFocus
          />
        </View>

        {weight && (
          <View style={styles.field}>
            <Text style={styles.label}>Peso (kg)</Text>
            <TextInput
              style={styles.input}
              value={quantity}
              onChangeText={setQuantity}
              keyboardType="decimal-pad"
              placeholder="0,5"
              placeholderTextColor={colors.textMuted}
              selectTextOnFocus
            />
          </View>
        )}
      </View>

      {error && <Text style={styles.error}>{error}</Text>}

      <View style={styles.actions}>
        <TouchableOpacity style={styles.cancelButton} onPress={onCancel}>
          <Text style={styles.cancelText}>Cancelar</Text>
        </TouchableOpacity>
        {saving ? (
          <ActivityIndicator color={colors.primary} />
        ) : (
          <TouchableOpacity style={styles.saveButton} onPress={handleSave}>
            <Text style={styles.saveText}>Salvar</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
    gap: spacing.md,
  },
  fields: {
    flexDirection: "row",
    gap: spacing.md,
  },
  field: {
    flex: 1,
    gap: spacing.xs,
  },
  label: {
    fontFamily: fonts.textMedium,
    fontSize: 13,
    color: colors.textSecondary,
  },
  input: {
    backgroundColor: colors.surface2,
    borderRadius: radius.input,
    paddingHorizontal: spacing.lg,
    minHeight: TOUCH_TARGET,
    color: colors.text,
    fontFamily: fonts.text,
    fontSize: 16,
  },
  error: {
    fontFamily: fonts.text,
    fontSize: 13,
    color: colors.tertiary,
  },
  actions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    alignItems: "center",
    gap: spacing.md,
  },
  cancelButton: {
    minHeight: TOUCH_TARGET,
    paddingHorizontal: spacing.lg,
    justifyContent: "center",
  },
  cancelText: {
    fontFamily: fonts.textMedium,
    fontSize: 15,
    color: colors.textSecondary,
  },
  saveButton: {
    minHeight: TOUCH_TARGET,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  saveText: {
    fontFamily: fonts.textBold,
    fontSize: 15,
    color: colors.onPrimary,
  },
});
