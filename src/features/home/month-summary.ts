/** How a month is going against the plan. Pure logic, money in integer cents. */
import { countsInMonth, movedIntoMain, totalsByKind, type Entry, type Move } from '@/features/entries/rules';
import { savingsGoal } from '@/features/plan/rules';
import type { EntryKind } from '@/shared/kinds';
import { monthKey } from '@/shared/months';

export type MonthSummary = {
  income: number;
  saved: number;
  spent: number;
  /** What the plan asks to save this month. */
  goal: number;
  /** What Main brought from earlier months: negative when they ended short (specs/035-carry-over). */
  carried: number;
  /** Main's money at the month's end: what was carried in plus the month's own money not yet spent
   * or saved. Negative when more went out than there was. */
  available: number;
};

/**
 * One rule for every month: available is what was carried in from earlier months plus the income
 * and what was moved into Main from pockets, minus what was spent and what was saved
 * (specs/034-available-money, specs/035-carry-over). The goal, the percentage of the month's own
 * income, is only shown as progress and never taken out. Moved and carried money is neither income
 * nor savings, so the goal does not change (specs/028-move-money).
 */
export function monthSummary(
  totals: Record<EntryKind, number>,
  savingsPercent: number,
  movedInCents = 0,
  unitCents = 1,
  carriedCents = 0,
): MonthSummary {
  const { income, savings: saved, expense: spent } = totals;
  const goal = savingsGoal(income, savingsPercent, unitCents);
  return { income, saved, spent, goal, carried: carriedCents, available: carriedCents + income + movedInCents - spent - saved };
}

/**
 * What Main carries into `month`: everything recorded before it, counted the way a month counts it
 * (income in, expenses not paid from a pocket and savings out, money moved into Main in). Like a
 * bank account, a short month carries its shortfall on (specs/035-carry-over).
 */
export function carriedInto(
  entriesBefore: readonly Pick<Entry, 'kind' | 'amountCents' | 'pocketId' | 'date'>[],
  moves: readonly Pick<Move, 'date' | 'toPocketId' | 'amountCents'>[],
  month: string,
): number {
  let cents = 0;
  for (const entry of entriesBefore) {
    if (entry.date.slice(0, 7) >= month || !countsInMonth(entry)) continue;
    cents += entry.kind === 'income' ? entry.amountCents : -entry.amountCents;
  }
  for (const move of moves) {
    if (move.toPocketId === null && move.date.slice(0, 7) < month) cents += move.amountCents;
  }
  return cents;
}

/**
 * The one way a month's figures are worked out from what was recorded, for home and the spaces
 * sheet alike: expenses paid from a pocket are left out (026), money moved into Main is added (028)
 * and so is what earlier months carried in (035).
 */
export function monthFigures(
  entries: readonly Pick<Entry, 'kind' | 'amountCents' | 'pocketId'>[],
  moves: readonly Pick<Move, 'date' | 'toPocketId' | 'amountCents'>[],
  savingsPercent: number,
  month: string,
  /** The currency's smallest unit in hundredths (`Money.unitCents`); the goal is rounded down to it. */
  unitCents = 1,
  /** What Main carries in from earlier months (`carriedInto`). */
  carriedCents = 0,
): MonthSummary {
  return monthSummary(totalsByKind(entries.filter(countsInMonth)), savingsPercent, movedIntoMain(moves, month), unitCents, carriedCents);
}

/** What can be spent each remaining day of the current month, today included. */
export type DailyAllowance = { cents: number; daysLeft: number };

/**
 * Available shared over the days left in the month, today included, rounded down to the cent
 * so following it never overspends. Null in other months than today's or with nothing available.
 */
export function dailyAllowance(availableCents: number, today: Date, month: string): DailyAllowance | null {
  if (month !== monthKey(today) || availableCents <= 0) return null;
  const lastDay = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
  const daysLeft = lastDay - today.getDate() + 1;
  return { cents: Math.floor(availableCents / daysLeft), daysLeft };
}

/** The month's spending day by day against the plan's pace. Money in cents; days are 1-based. */
export type SpendingPace = {
  daysInMonth: number;
  /** The last day drawn: today in the current month, else the month's last day. */
  lastDay: number;
  /** Expenses added up to the end of each day, from the 1st to `lastDay`. */
  steps: { day: number; cents: number }[];
  /** Where the pace line starts: the month's expenses that repeat every month. */
  startCents: number;
  /** Where it ends: what the month can spend, never below the start. */
  endCents: number;
  /** Spent up to `lastDay`. */
  spentCents: number;
  /** The pace at the end of today; null in a past month. */
  paceTodayCents: number | null;
};

type PaceEntry = { date: string; kind: EntryKind; amountCents: number; recurringId: number | null };

/** The pace line at the end of day `day`: a straight line from the start to the end of the month. */
export function paceAt(pace: Pick<SpendingPace, 'startCents' | 'endCents' | 'daysInMonth'>, day: number): number {
  return pace.startCents + Math.floor(((pace.endCents - pace.startCents) * day) / pace.daysInMonth);
}

/**
 * One rule for the curve and the line: both start from the expenses that repeat every month (they
 * are recorded on the 1st), so fixed costs never make the month look ahead of its pace. The line
 * ends at what the month can spend: what was carried in plus the income and moves into Main minus
 * what was saved (034, 035).
 */
export function spendingPace(entries: readonly PaceEntry[], spendableCents: number, month: string, today: Date): SpendingPace {
  const [year, monthNumber] = month.split('-').map(Number);
  const daysInMonth = new Date(year, monthNumber, 0).getDate();
  const isCurrent = month === monthKey(today);
  const lastDay = isCurrent ? today.getDate() : daysInMonth;

  const byDay = new Array<number>(daysInMonth + 1).fill(0);
  let startCents = 0;
  for (const entry of entries) {
    if (entry.kind !== 'expense' || entry.date.slice(0, 7) !== month) continue;
    byDay[Number(entry.date.slice(8, 10))] += entry.amountCents;
    if (entry.recurringId !== null) startCents += entry.amountCents;
  }

  const steps: SpendingPace['steps'] = [];
  let total = 0;
  for (let day = 1; day <= lastDay; day++) {
    total += byDay[day];
    steps.push({ day, cents: total });
  }

  const endCents = Math.max(startCents, spendableCents);
  const pace = { startCents, endCents, daysInMonth };
  return {
    daysInMonth,
    lastDay,
    steps,
    startCents,
    endCents,
    spentCents: total,
    paceTodayCents: isCurrent ? paceAt(pace, lastDay) : null,
  };
}

/** Spent so far against the pace, in neutral words. */
export function paceSentence(spentCents: number, paceCents: number, format: (cents: number) => string): string {
  if (spentCents === paceCents) return 'Right on your pace';
  return spentCents > paceCents
    ? `${format(spentCents - paceCents)} over your pace`
    : `${format(paceCents - spentCents)} under your pace`;
}
