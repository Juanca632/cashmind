import { screen } from 'expo-router/testing-library';

import {
  DEFAULT_POCKET,
  answerDialog,
  exactText,
  expectAvailable,
  partialText,
  press,
  record,
  savedPart,
  savingsBlock,
  startApp,
  type,
} from '../test-support/app';

jest.mock('expo-sqlite', () => jest.requireActual('../test-support/fake-sqlite').expoSqliteMock);

afterEach(() => {
  jest.useRealTimers();
});

const TODAY: [number, number, number] = [2026, 10, 12];
const income = (cents: number, date = '2026-11-01') => ({ date, kind: 'income', amountCents: cents, note: 'Pay' }) as const;
const saving = (cents: number, date = '2026-11-02', note = 'Piggy bank') => ({ date, kind: 'savings', amountCents: cents, note }) as const;
const expense = (cents: number, date = '2026-11-03', note = 'Rent') => ({ date, kind: 'expense', amountCents: cents, note }) as const;
const PLAN_20: [number, string][] = [[20, '2026-01']];
const POCKET = [{ name: DEFAULT_POCKET }];

describe('Available is the money not yet spent or saved (034 Story 1)', () => {
  it('Nothing saved: a 20 % plan and 2000,00 € of income show the card titled "Available" with 2000,00 €', async () => {
    await startApp({ today: TODAY, plans: PLAN_20, entries: [income(200000)] });

    expect(screen.getByText('Available')).toBeOnTheScreen();
    expect(screen.queryByText('Left to spend')).not.toBeOnTheScreen();
    await expectAvailable('2 000,00 €');
    expect(savingsBlock().getByText(partialText('of 400 €'))).toBeOnTheScreen();
  });

  it('Round saving: saving 1300,00 € with the form and spending 500,00 € of a 6625,00 € income leaves 4825,00 €', async () => {
    await startApp({ today: TODAY, plans: PLAN_20, pockets: POCKET, entries: [income(662500), expense(50000)] });
    await expectAvailable('6 125,00 €');

    await record('Savings', '1300', 'Round saving');

    await expectAvailable('4 825,00 €');
    expect(savingsBlock().getByText(savedPart('1 300 €'))).toBeOnTheScreen();
    expect(savingsBlock().getByText(partialText('of 1 325 €'))).toBeOnTheScreen();
  });

  it('Saved above the goal: 600,00 € saved and 900,00 € spent of 2000,00 € leave 500,00 €', async () => {
    await startApp({ today: TODAY, plans: PLAN_20, entries: [income(200000), saving(60000), expense(90000)] });

    await expectAvailable('500,00 €');
  });

  it('Negative: 1000,00 € income, 300,00 € saved and 900,00 € spent show -200,00 €', async () => {
    await startApp({ today: TODAY, plans: PLAN_20, entries: [income(100000), saving(30000), expense(90000)] });

    await expectAvailable('-200,00 €');
  });

  it('Old moves into Main: a stored move of 50,00 € into Main this month adds 50,00 € to Available', async () => {
    await startApp({
      today: TODAY,
      plans: PLAN_20,
      pockets: [{ name: 'Emergency', startingCents: 100000 }],
      entries: [income(200000)],
      moves: [{ date: '2026-11-05', amountCents: 5000, from: 1, to: null }],
    });

    await expectAvailable('2 050,00 €');
  });
});

describe('Available follows savings, income and the plan at once (034 Edge Cases)', () => {
  it('Recording, editing and deleting a saving changes Available by the same amount', async () => {
    await startApp({ today: TODAY, plans: PLAN_20, pockets: POCKET, entries: [income(200000)] });
    await expectAvailable('2 000,00 €');

    await record('Savings', '300', 'Coins');
    await expectAvailable('1 700,00 €');

    await press(/Coins/);
    await type('Amount', '350');
    await press('Save changes');
    await expectAvailable('1 650,00 €');

    await press(/Coins/);
    await press('Delete');
    await answerDialog('Delete');
    await expectAvailable('2 000,00 €');
  });

  it('Changing the plan percentage changes only the goal and the progress, never Available', async () => {
    await startApp({ today: TODAY, plans: PLAN_20, entries: [income(200000), saving(10000), expense(30000)] });
    await expectAvailable('1 600,00 €');
    expect(savingsBlock().getByText(partialText('of 400 €'))).toBeOnTheScreen();
    expect(savingsBlock().getByText(exactText('300,00 € more to reach your goal'))).toBeOnTheScreen();

    await press('My plan');
    await type('Savings percentage', '50');
    await press('Save plan');

    expect(savingsBlock().getByText(partialText('of 1 000 €'))).toBeOnTheScreen();
    expect(savingsBlock().getByText(exactText('900,00 € more to reach your goal'))).toBeOnTheScreen();
    await expectAvailable('1 600,00 €');
  });

  it('Income changes later: Available and the "more to reach" line follow the new income at once', async () => {
    await startApp({ today: TODAY, plans: PLAN_20, entries: [income(200000), saving(10000)] });
    await expectAvailable('1 900,00 €');
    expect(savingsBlock().getByText(exactText('300,00 € more to reach your goal'))).toBeOnTheScreen();

    await record('Income', '500', 'Bonus');

    await expectAvailable('2 400,00 €');
    expect(savingsBlock().getByText(partialText('of 500 €'))).toBeOnTheScreen();
    expect(savingsBlock().getByText(exactText('400,00 € more to reach your goal'))).toBeOnTheScreen();
  });
});

describe('The goal is shown as progress only (034 Story 2)', () => {
  it('Below the goal: 1300,00 € saved of a 1325,00 € goal show "1 300 € of 1 325 €", the bar and "25,00 € more to reach your goal"', async () => {
    await startApp({ today: TODAY, plans: PLAN_20, entries: [income(662500), saving(130000)] });

    expect(savingsBlock().getByText(partialText('Savings'))).toBeOnTheScreen();
    expect(savingsBlock().getByText(savedPart('1 300 €'))).toBeOnTheScreen();
    expect(savingsBlock().getByText(partialText('of 1 325 €'))).toBeOnTheScreen();
    expect(screen.getByTestId('savings-goal-bar', { includeHiddenElements: true })).toBeTruthy();
    expect(savingsBlock().getByText(exactText('25,00 € more to reach your goal'))).toBeOnTheScreen();
    expect(savingsBlock().queryByText('Goal reached')).not.toBeOnTheScreen();
  });

  it('Below the goal: the block is a button; tapping it filters home to savings and leaves the figures alone', async () => {
    await startApp({ today: TODAY, plans: PLAN_20, entries: [income(662500), saving(130000), expense(1500, '2026-11-03', 'Dinner')] });

    expect(screen.getByRole('button', { name: /Savings/ })).toBeOnTheScreen();
    await press(/Savings/);

    expect(screen).toHavePathname('/');
    expect(screen.getByText('Piggy bank')).toBeOnTheScreen();
    expect(screen.queryByText('Dinner')).not.toBeOnTheScreen();
    expect(screen.getByText(exactText('25,00 € more to reach your goal'))).toBeOnTheScreen();
  });

  it.each([132500, 150000])('Reached: %i cents saved of a 1325,00 € goal say "Goal reached" and no "more to reach" line', async (cents) => {
    await startApp({ today: TODAY, plans: PLAN_20, entries: [income(662500), saving(cents)] });

    expect(savingsBlock().getByText('Goal reached')).toBeOnTheScreen();
    expect(savingsBlock().queryByText(partialText('more to reach your goal'))).not.toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /Savings/ })).toBeOnTheScreen();
  });

  it('Progress line: saving the missing 25,00 € turns the line into "Goal reached"', async () => {
    await startApp({ today: TODAY, plans: PLAN_20, entries: [income(662500), saving(130000)] });

    await record('Savings', '25', 'Last bit');

    expect(savingsBlock().getByText('Goal reached')).toBeOnTheScreen();
    expect(savingsBlock().queryByText(partialText('more to reach your goal'))).not.toBeOnTheScreen();
  });

  it('No goal: a 0 % plan shows what was saved and "No goal", without a bar or line', async () => {
    await startApp({ today: TODAY, plans: [[0, '2026-01']], entries: [income(200000), saving(10000)] });

    expect(savingsBlock().getByText(exactText('100 €'))).toBeOnTheScreen();
    expect(savingsBlock().getByText('No goal')).toBeOnTheScreen();
    expect(screen.queryByTestId('savings-goal-bar', { includeHiddenElements: true })).toBeNull();
    expect(savingsBlock().queryByText(partialText('more to reach your goal'))).not.toBeOnTheScreen();
    expect(savingsBlock().queryByText('Goal reached')).not.toBeOnTheScreen();
  });

  it('Past month: below the goal the block shows saved of goal and the bar, and no "more to reach" line', async () => {
    await startApp({
      today: TODAY,
      plans: PLAN_20,
      entries: [income(200000, '2026-10-01'), saving(10000, '2026-10-05'), income(200000)],
    });
    await press(/^Month:/);
    await press('Oct');

    expect(screen.getByRole('button', { name: 'Month: October 2026' })).toBeOnTheScreen();
    expect(savingsBlock().getByText(savedPart('100 €'))).toBeOnTheScreen();
    expect(savingsBlock().getByText(partialText('of 400 €'))).toBeOnTheScreen();
    expect(screen.getByTestId('savings-goal-bar', { includeHiddenElements: true })).toBeTruthy();
    expect(savingsBlock().queryByText(partialText('more to reach your goal'))).not.toBeOnTheScreen();
    expect(savingsBlock().queryByText('Goal reached')).not.toBeOnTheScreen();
  });

  it('Past month: when the goal was reached the block says "Goal reached"', async () => {
    await startApp({
      today: TODAY,
      plans: PLAN_20,
      entries: [income(200000, '2026-10-01'), saving(40000, '2026-10-05'), income(200000)],
    });
    await press(/^Month:/);
    await press('Oct');

    expect(savingsBlock().getByText('Goal reached')).toBeOnTheScreen();
  });

  it('No split: there is no "to split" strip, no "✓ In N pockets" text and no Split button, with or without savings', async () => {
    await startApp({ today: TODAY, plans: PLAN_20, entries: [income(200000)] });
    expect(screen.queryByText(partialText('to split'))).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /Split/ })).not.toBeOnTheScreen();
    expect(screen.queryByLabelText('Split savings')).not.toBeOnTheScreen();

    await startApp({ today: TODAY, plans: PLAN_20, entries: [income(200000), saving(40000)] });
    expect(screen.queryByText(/^✓ In \d+ pockets?$/)).not.toBeOnTheScreen();
    expect(screen.queryByText(partialText('to split'))).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /Split/ })).not.toBeOnTheScreen();
  });

  it('No split: savings are still recorded with Save from the entry form', async () => {
    await startApp({ today: TODAY, plans: PLAN_20, pockets: POCKET, entries: [income(200000)] });

    await record('Savings', '100', 'Coins');

    expect(savingsBlock().getByText(savedPart('100 €'))).toBeOnTheScreen();
  });
});

describe('Daily budget follows Available (034 Story 3)', () => {
  it('Daily budget: on 21 November (10 days left) with 1000,00 € available the card says "≈ 100,00 € / day · 10 days left"; the goal is not taken out', async () => {
    await startApp({ today: [2026, 10, 21], plans: PLAN_20, entries: [income(100000)] });

    expect(screen.getByText(exactText('≈ 100,00 € / day · 10 days left'))).toBeOnTheScreen();
  });

  it('Daily budget: saving lowers it, 300,00 € saved leaves 700,00 € and "≈ 70,00 € / day · 10 days left"', async () => {
    await startApp({ today: [2026, 10, 21], plans: PLAN_20, entries: [income(100000), saving(30000)] });

    expect(screen.getByText(exactText('≈ 70,00 € / day · 10 days left'))).toBeOnTheScreen();
  });

  it('Daily budget: on the last day it says "Today: X"; nothing while Available is 0 or less', async () => {
    await startApp({ today: [2026, 10, 30], plans: PLAN_20, entries: [income(100000), expense(97500)] });
    expect(screen.getByText(partialText('Today: 25,00 €'))).toBeOnTheScreen();

    await record('Expense', '25', 'Last coffee');
    await expectAvailable('0,00 €');
    expect(screen.queryByText(partialText('Today:'))).not.toBeOnTheScreen();
    expect(screen.queryByText(partialText('/ day'))).not.toBeOnTheScreen();
  });
});

describe('The spaces sheet shows Available on the Main row (034)', () => {
  it('Main row: income 2000,00 €, 400,00 € saved and 100,00 € spent show "Main, 1 500,00 €"', async () => {
    await startApp({ today: TODAY, plans: PLAN_20, entries: [income(200000), saving(40000), expense(10000)] });
    await press(/^Space: Main/);

    expect(screen.getByRole('radio', { name: /^Main, 1.500,00.€$/ })).toBeOnTheScreen();
  });
});
