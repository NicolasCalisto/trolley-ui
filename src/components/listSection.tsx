import { colors, fonts, radius, spacing, typography } from "@/theme";
import { FontAwesome5 } from "@expo/vector-icons";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

// Valores que ainda não vi no seu tema: mova para "@/theme" quando puder.
const BLUE = "#60A5FA"; // cor secundária (link "Ver todas")
const GREEN = "#4ADE80"; // sucesso (cestinha concluída)
const TRACK = "#232C40"; // superfície 2 (trilho da barra e botão)
const CARD_RADIUS = 20;

export type ListStatus = "PLANNING" | "SHOPPING" | "FINISHED";

export type ListCardData = {
  id: string;
  title: string;
  status: ListStatus;
  itemCount: number;
  checkedCount: number;
  estimate: number;
  date: string; // data de criação (ISO)
};

type SectionProps = {
  title: string;
  total: number;
  lists: ListCardData[];
  onSeeAllPress: () => void;
  onListPress: (list: ListCardData) => void;
  onListDelete: (list: ListCardData) => void;
};

const currency = (value: number) =>
  value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

const itemsLabel = (count: number) =>
  `${count} ${count === 1 ? "item" : "itens"}`;

const startOfDay = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

const timeAgo = (iso: string) => {
  const DAY = 24 * 60 * 60 * 1000;
  const days = Math.round(
    (startOfDay(new Date()) - startOfDay(new Date(iso))) / DAY,
  );
  if (days <= 0) return "hoje";
  if (days === 1) return "ontem";
  return `há ${days} dias`;
};

function ListCard({
  list,
  onOpen,
  onDelete,
}: {
  list: ListCardData;
  onOpen: () => void;
  onDelete: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const progress =
    list.itemCount > 0 ? list.checkedCount / list.itemCount : 0;

  return (
    <View style={styles.card}>
      <Pressable
        onPress={() => setExpanded((current) => !current)}
        accessibilityRole="button"
        accessibilityLabel={`${expanded ? "Recolher" : "Expandir"} ${list.title}`}
        accessibilityState={{ expanded }}
        style={({ pressed }) => pressed && styles.cardPressed}
      >
      <View style={styles.titleRow}>
        <Text style={styles.cardTitle} numberOfLines={1}>
          {list.title}
        </Text>
        {list.status === "FINISHED" && (
          <FontAwesome5 name="check-circle" size={16} color={GREEN} />
        )}
      </View>

      {list.status === "SHOPPING" && (
        <>
          <Text style={styles.meta}>Criada {timeAgo(list.date)}</Text>

          <View style={styles.progressRow}>
            <Text style={styles.progressText}>
              <Text style={styles.progressStrong}>{list.checkedCount}</Text> de{" "}
              {list.itemCount} na sacola
            </Text>
            <Text style={styles.meta}>Estimado: {currency(list.estimate)}</Text>
          </View>

          <View style={styles.track}>
            <View
              style={[
                styles.fill,
                { width: `${Math.round(progress * 100)}%` },
              ]}
            />
          </View>

          {!expanded && (
            <Pressable style={styles.continueButton} onPress={onOpen}>
              <Text style={styles.continueText}>Ir às compras</Text>
              <FontAwesome5 name="arrow-right" size={14} color={colors.text} />
            </Pressable>
          )}
        </>
      )}

      {list.status === "PLANNING" && (
        <Text style={styles.meta}>
          {itemsLabel(list.itemCount)} • Estimado: {currency(list.estimate)} • Criada{" "}
          {timeAgo(list.date)}
        </Text>
      )}

      {list.status === "FINISHED" && (
        <Text style={styles.meta}>
          {itemsLabel(list.itemCount)} • Estimado: {currency(list.estimate)}
        </Text>
      )}
      </Pressable>

      {expanded && (
        <View style={styles.actions}>
          <Pressable
            style={styles.actionButton}
            onPress={onOpen}
            accessibilityLabel={`Ver ${list.title}`}
          >
            <FontAwesome5
              name="shopping-basket"
              size={13}
              color={colors.primary}
            />
            <Text style={styles.actionText}>Ver cestinha</Text>
          </Pressable>
          <Pressable
            style={[styles.actionButton, styles.deleteButton]}
            onPress={onDelete}
            accessibilityLabel={`Apagar ${list.title}`}
          >
            <FontAwesome5
              name="trash-alt"
              size={13}
              color={colors.tertiary}
            />
            <Text style={[styles.actionText, styles.deleteText]}>Apagar</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

export function ListSection({
  title,
  total,
  lists,
  onSeeAllPress,
  onListPress,
  onListDelete,
}: SectionProps) {
  // Seção sem cestinhas não aparece (sem título vazio).
  if (total === 0) return null;

  return (
    <View style={styles.section}>
      <View style={styles.header}>
        <Text style={styles.sectionTitle}>{title}</Text>
        {total > lists.length && (
          <Pressable onPress={onSeeAllPress} hitSlop={12}>
            <Text style={styles.seeAll}>Ver todas ({total})</Text>
          </Pressable>
        )}
      </View>

      <View style={styles.cards}>
        {lists.map((list) => (
          <ListCard
            key={list.id}
            list={list}
            onOpen={() => onListPress(list)}
            onDelete={() => onListDelete(list)}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    marginTop: spacing.xxl,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.lg,
  },
  sectionTitle: {
    ...typography.body,
    fontSize: 18,
    fontWeight: "700",
    color: colors.text,
  },
  seeAll: {
    ...typography.body,
    fontWeight: "600",
    color: BLUE,
  },
  cards: {
    gap: spacing.lg,
  },
  card: {
    backgroundColor: colors.surface1,
    borderRadius: CARD_RADIUS,
    padding: spacing.lg,
  },
  actions: {
    flexDirection: "row",
    gap: spacing.md,
    marginTop: spacing.lg,
  },
  actionButton: {
    flex: 1,
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.surface2,
  },
  deleteButton: {
    backgroundColor: "rgba(248,113,113,0.12)",
  },
  actionText: {
    fontFamily: fonts.textMedium,
    fontSize: 14,
    color: colors.primary,
  },
  deleteText: {
    color: colors.tertiary,
  },
  cardPressed: {
    opacity: 0.85,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.lg,
  },
  cardTitle: {
    ...typography.body,
    fontSize: 16,
    fontWeight: "600",
    color: colors.text,
    flexShrink: 1,
  },
  meta: {
    ...typography.body,
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  progressRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: spacing.lg,
  },
  progressText: {
    ...typography.body,
    fontSize: 13,
    color: colors.text,
  },
  progressStrong: {
    fontWeight: "700",
    color: colors.primary,
  },
  track: {
    height: 6,
    borderRadius: 999,
    backgroundColor: TRACK,
    marginTop: spacing.xs,
    overflow: "hidden",
  },
  fill: {
    height: "100%",
    borderRadius: 999,
    backgroundColor: colors.primary,
  },
  continueButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.xs,
    minHeight: 48,
    marginTop: spacing.lg,
    borderRadius: 999,
    backgroundColor: TRACK,
  },
  continueText: {
    ...typography.body,
    fontWeight: "600",
    color: colors.text,
  },
});