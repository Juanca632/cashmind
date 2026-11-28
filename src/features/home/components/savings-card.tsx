import { Feather } from '@react-native-vector-icons/feather';
import { StyleSheet, View } from 'react-native';

import { useMoney } from '@/shared/hooks/use-money';
import { BORDER_WIDTH, elevation, IconSize, Layout, Radius } from '@/shared/theme/theme';
import { useTheme } from '@/shared/theme/use-theme';
import { KIND_ICONS } from '@/shared/ui/kind-badge';
import { GoalBar } from '@/shared/ui/goal-bar';
import { PressableScale } from '@/shared/ui/pressable-scale';
import { ThemedText } from '@/shared/ui/themed-text';

type SavingsCardProps = {
  savedCents: number;
  goalCents: number;
  /** Only the current month says how much is still to save; a past month can no longer change. */
  isCurrentMonth: boolean;
  /** Whether home's list shows only savings. */
  selected: boolean;
  onSelect: () => void;
};

/**
 * The month's savings in one wide block under the income and spent tiles: what was saved against
 * the goal, as information only; the goal is never taken out of Available (specs/034-available-money).
 * Like those tiles, tapping it lists only that kind of entry.
 */
export function SavingsCard({ savedCents, goalCents, isCurrentMonth, selected, onSelect }: SavingsCardProps) {
  const money = useMoney();
  const theme = useTheme();
  const ink = theme.kindInk.savings;
  const hasGoal = goalCents > 0;
  const figure = hasGoal ? `${money.formatCompact(savedCents)} of ${money.formatCompact(goalCents)}` : money.formatCompact(savedCents);
  const status = !hasGoal
    ? 'No goal'
    : savedCents >= goalCents
      ? 'Goal reached'
      : isCurrentMonth
        ? `${money.format(goalCents - savedCents)} more to reach your goal`
        : null;

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel="Savings"
      accessibilityValue={{ text: [figure, status].filter(Boolean).join(', ') }}
      accessibilityState={{ selected }}
      onPress={onSelect}
      style={[
        styles.card,
        // Tapped to filter the list, so it floats like the income and spent tiles.
        elevation(theme, 'raised'),
        { backgroundColor: theme.kindTint.savings, borderColor: selected ? ink : 'transparent' },
      ]}>
      <View style={styles.row}>
        <Feather name={KIND_ICONS.savings} size={IconSize.small} color={ink} />
        <ThemedText type="smallBold" style={[styles.grow, { color: ink }]}>
          Savings
        </ThemedText>
        <ThemedText type="tileValue" numberOfLines={1} style={{ color: ink }}>
          {figure}
        </ThemedText>
      </View>
      {hasGoal ? <GoalBar progress={Math.min(savedCents / goalCents, 1)} color={ink} /> : null}
      {status ? (
        <ThemedText type="small" style={{ color: ink }}>
          {status}
        </ThemedText>
      ) : null}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.card,
    borderWidth: BORDER_WIDTH,
    gap: Layout.itemGap,
    padding: Layout.tilePadding,
  },
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: Layout.tightGap,
  },
  grow: {
    flex: 1,
  },
});
