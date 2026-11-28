import { Alert, StyleSheet } from 'react-native';
import * as Haptics from 'expo-haptics';
import { screen } from 'expo-router/testing-library';

import {
  answerDialog,
  expectAvailable,
  partialText,
  press,
  savingsBlock,
  startApp,
  type,
} from '../test-support/app';

jest.mock('expo-sqlite', () => jest.requireActual('../test-support/fake-sqlite').expoSqliteMock);

const alertSpy = jest.spyOn(Alert, 'alert');
const haptic = Haptics.performAndroidHapticsAsync as jest.Mock;

beforeEach(() => haptic.mockClear());
afterEach(() => {
  alertSpy.mockClear();
  jest.useRealTimers();
});

const TODAY: [number, number, number] = [2026, 10, 7];
const salary = (cents: number) => ({ date: '2026-11-01', kind: 'income', amountCents: cents, note: 'Salary' }) as const;
const saving = (cents: number) => ({ date: '2026-11-02', kind: 'savings', amountCents: cents, note: 'Piggy bank' }) as const;
const spending = (cents: number, note = 'Rent') => ({ date: '2026-11-03', kind: 'expense', amountCents: cents, note }) as const;

const bar = () => screen.queryByTestId('savings-goal-bar', { includeHiddenElements: true });
const fillWidth = () => {
  const fill = (bar()!.children[0] as unknown as { props: { style: unknown } }).props.style;
  return (StyleSheet.flatten(fill as never) as { width: string }).width;
};
/** The red layer on top of the green month card: opacity 1 is red, 0 is green. */
const redLayerOpacity = () => {
  type Node = { parent: Node | null; children: unknown[]; props: { style?: unknown } };
  // The layout may change, so walk up from the figure to the card whose first child is the red layer.
  for (let n = screen.getByLabelText(/^Available: /).parent as unknown as Node | null; n; n = n.parent) {
    const first = n.children[0] as Node | string | undefined;
    if (first && typeof first !== 'string') {
      const opacity = (StyleSheet.flatten(first.props.style as never) as { opacity?: number } | undefined)?.opacity;
      if (opacity !== undefined) return opacity;
    }
  }
  return undefined;
};
const textOf = (node: unknown): string =>
  typeof node === 'string' ? node : ((node as { children?: unknown[] }).children ?? []).map(textOf).join('');
/** The cents the card currently writes, read from its visible text (e.g. "1 187,50 €" is 118750). */
const shownLeft = () => {
  // The accessible name holds the final amount; the visible digits are the ones that count up.
  const text = textOf(screen.getByLabelText(/^Available: /)).replace(/^Available/, '');
  const [, sign, whole, cents] = text.match(/^(-?)([\d\s\u00a0\u202f]+),(\d\d)/)!;
  return (sign ? -1 : 1) * (Number(whole.replace(/\D/g, '')) * 100 + Number(cents));
};

describe('See savings progress at a glance', () => {
  it('Partly saved: a goal of 400,00 € and 100,00 € saved show a bar a quarter full under "of 400 €"', async () => {
    await startApp({ today: TODAY, entries: [salary(200000), saving(10000)] });

    expect(savingsBlock().getByText(partialText('of 400 €'))).toBeOnTheScreen();
    expect(bar()).toBeTruthy();
    expect(fillWidth()).toBe('25%');
  });

  it('Goal reached: 400,00 € saved of a 400,00 € goal gives a full bar and "Goal reached"', async () => {
    await startApp({ today: TODAY, entries: [salary(200000), saving(40000)] });

    expect(fillWidth()).toBe('100%');
    expect(savingsBlock().getByText('Goal reached')).toBeOnTheScreen();
  });

});

describe('Notice when the month is overspent', () => {
  it('Overspent: income 1000,00 €, 300,00 € saved and 900,00 € spent turn the card red with -200,00 € available', async () => {
    await startApp({ today: TODAY, entries: [salary(100000), saving(30000), spending(90000)] });

    await expectAvailable('-200,00 €');
    expect(redLayerOpacity()).toBe(1);
  });

  it('Back in budget: deleting expenses until available is 0 or more makes the card green again', async () => {
    await startApp({ today: TODAY, entries: [salary(100000), saving(30000), spending(90000)] });
    expect(redLayerOpacity()).toBe(1);

    await press(/Rent/);
    await press('Delete');
    await answerDialog('Delete');

    await expectAvailable('700,00 €');
    expect(redLayerOpacity()).toBe(0);
  });

  it('No income: a month with expenses but no income shows -50,00 € and a red card (035)', async () => {
    await startApp({ today: TODAY, entries: [spending(5000)] });

    expect(screen.getByText("Add this month's income")).toBeOnTheScreen();
    expect(shownLeft()).toBe(-5000);
    expect(redLayerOpacity()).toBe(1);
  });

  it('No income: money carried in keeps the card green', async () => {
    await startApp({ today: TODAY, entries: [{ date: '2026-10-01', kind: 'income', amountCents: 50000, note: 'Old pay' }] });

    expect(screen.getByText("Add this month's income")).toBeOnTheScreen();
    expect(shownLeft()).toBe(50000);
    expect(redLayerOpacity()).toBe(0);
  });

});

describe('Feel that an action worked', () => {
  it('Saved: adding an entry gives one success vibration', async () => {
    await startApp({ today: TODAY, entries: [salary(200000)] });
    await press('Add expense');
    await type('Amount', '12,50');
    haptic.mockClear();
    await press('Add expense');

    expect(haptic).toHaveBeenCalledTimes(1);
    expect(haptic).toHaveBeenCalledWith(Haptics.AndroidHaptics.Confirm);
  });

  it('Deleted: cancelling the delete does not vibrate', async () => {
    await startApp({ today: TODAY, entries: [salary(200000), spending(1250, 'Cinema')] });
    await press(/Cinema/);
    await press('Delete');
    haptic.mockClear();
    await answerDialog('Cancel');

    expect(haptic).not.toHaveBeenCalled();
  });

});
