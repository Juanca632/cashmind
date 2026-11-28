import { screen, within } from 'expo-router/testing-library';

import {
  answerDialog,
  exactText,
  expectAvailable,
  openSpaces,
  partialText,
  press,
  savingsBlock,
  startApp,
  type,
} from '../test-support/app';

jest.mock('expo-sqlite', () => jest.requireActual('../test-support/fake-sqlite').expoSqliteMock);

afterEach(() => {
  jest.useRealTimers();
});

// 22 December: 10 days left, today included.
const DEC_22: [number, number, number] = [2026, 11, 22];
const PLAN_20: [number, string][] = [[20, '2026-01']];

const income = (date: string, amountCents: number, note = 'Salary') => ({ date, kind: 'income', amountCents, note }) as const;
const expense = (date: string, amountCents: number, note = 'Groceries') => ({ date, kind: 'expense', amountCents, note }) as const;
const saving = (date: string, amountCents: number, note = 'Piggy bank') => ({ date, kind: 'savings', amountCents, note }) as const;

/** November ends with 300,00 available: 2000,00 income, 1500,00 spent, 200,00 saved. */
const november = [income('2026-11-01', 200000), expense('2026-11-10', 150000), saving('2026-11-12', 20000)];
const december = [income('2026-12-01', 210000), expense('2026-12-03', 40000, 'Furniture')];

const chart = () => screen.getByLabelText(/^Spending pace:/);

describe('What is left carries into the next month (035 US1)', () => {
  it('Carry: November ends with 300,00 available, December with 2100,00 income and 400,00 spent shows 2000,00 available', async () => {
    await startApp({ today: DEC_22, plans: PLAN_20, entries: [...november, ...december] });

    await expectAvailable('2 000,00 €');
  });

  it('Goal from new income only: December goal is 420,00 € (20 % of 2100,00 €), not counting the 300,00 € carried', async () => {
    await startApp({ today: DEC_22, plans: PLAN_20, entries: [...november, ...december] });

    expect(savingsBlock().getByText(partialText('of 420 €'))).toBeOnTheScreen();
    expect(within(screen.getByRole('button', { name: 'Income' })).getByText(exactText('2 100 €'))).toBeOnTheScreen();
  });

  it('Negative carries too: -100,00 € from November and 1000,00 € income show 900,00 € available', async () => {
    await startApp({
      today: DEC_22,
      plans: PLAN_20,
      entries: [income('2026-11-01', 100000), expense('2026-11-05', 110000), income('2026-12-01', 100000)],
    });

    await expectAvailable('900,00 €');
  });

  it('Over many months: September 50,00, October 20,00 and November -10,00 of their own leave December 60,00 before its entries', async () => {
    await startApp({
      today: DEC_22,
      plans: PLAN_20,
      entries: [
        income('2026-09-01', 100000), expense('2026-09-02', 95000),
        income('2026-10-01', 100000), expense('2026-10-02', 88000), saving('2026-10-03', 10000),
        income('2026-11-01', 100000), expense('2026-11-02', 100500), saving('2026-11-03', 500),
      ],
    });

    await expectAvailable('60,00 €');
  });

  it('Past months: October shows what came in from September plus its own figures, as it stood at its end', async () => {
    await startApp({
      today: DEC_22,
      plans: PLAN_20,
      entries: [
        income('2026-09-01', 100000), expense('2026-09-02', 95000),
        income('2026-10-01', 100000), expense('2026-10-02', 88000), saving('2026-10-03', 10000),
        income('2026-11-01', 100000), expense('2026-11-02', 100500), saving('2026-11-03', 500),
      ],
    });
    await press(/^Month:/);
    await press('Oct');
    await expectAvailable('70,00 €');

    await press(/^Month:/);
    await press('Nov');
    await expectAvailable('60,00 €');
  });

  it('Pocket expenses and old moves: a pocket expense never counts, a move into Main carries on like the rest', async () => {
    await startApp({
      today: DEC_22,
      plans: PLAN_20,
      pockets: [{ name: 'Japan trip', startingCents: 100000 }],
      entries: [
        income('2026-11-01', 100000),
        { date: '2026-11-04', kind: 'expense', amountCents: 30000, note: 'Flights', pocketId: 1 },
        expense('2026-11-05', 20000),
      ],
      moves: [{ date: '2026-11-20', amountCents: 5000, from: 1, to: null }],
    });

    await expectAvailable('850,00 €');
  });

  it('Correcting the past: editing then deleting an earlier month entry changes December by the same amount', async () => {
    await startApp({ today: DEC_22, plans: PLAN_20, entries: [...november, ...december] });
    await expectAvailable('2 000,00 €');

    await press(/^Month:/);
    await press('Nov');
    await press(/Groceries/);
    await type('Amount', '1400,00');
    await press('Save changes');
    await press('Back to current month');
    await expectAvailable('2 100,00 €');

    await press(/^Month:/);
    await press('Nov');
    await press(/Groceries/);
    await press('Delete');
    await answerDialog('Delete');
    await press('Back to current month');
    await expectAvailable('3 500,00 €');
  });
});

describe('A month without income yet (035 US2)', () => {
  it('Shown at once: 300,00 € left from November show Available, "Add this month\'s income", Add income and Repeat; no Overview', async () => {
    await startApp({ today: [2026, 11, 2], plans: PLAN_20, entries: november });

    await expectAvailable('300,00 €');
    expect(screen.getByText("Add this month's income")).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Add income' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Repeat last income' })).toHaveTextContent(/Repeat 2.000.€/);
    expect(screen.queryByText('Overview')).not.toBeOnTheScreen();
    expect(screen.queryByText('Spending pace')).not.toBeOnTheScreen();
    expect(screen.queryByLabelText(/^Savings$/)).not.toBeOnTheScreen();
  });

  it('Nothing ever recorded: a new phone shows Available 0,00 € with the line and the Add income pill', async () => {
    await startApp({ today: [2026, 11, 2] });

    await expectAvailable('0,00 €');
    expect(screen.getByText("Add this month's income")).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Add income' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Repeat last income' })).not.toBeOnTheScreen();
  });

  it('Adding the income brings the Overview and counts the carried amount', async () => {
    await startApp({ today: [2026, 11, 2], plans: PLAN_20, entries: november });

    await press('Add income');
    await type('Amount', '1000');
    await press('Add income');

    await expectAvailable('1 300,00 €');
    expect(screen.getByText('Overview')).toBeOnTheScreen();
    expect(savingsBlock().getByText(partialText('of 200 €'))).toBeOnTheScreen();
  });
});

describe('Daily budget and pace include what was carried (035 US3)', () => {
  it('Daily budget: 300,00 € carried, 2100,00 € income and 400,00 € spent with 10 days left say "≈ 200,00 € / day · 10 days left"', async () => {
    await startApp({ today: DEC_22, plans: PLAN_20, entries: [...november, ...december] });

    expect(screen.getByText(exactText('≈ 200,00 € / day · 10 days left'))).toBeOnTheScreen();
  });

  it('Pace line: it ends at carried + income - savings, here 2400,00 €', async () => {
    await startApp({ today: DEC_22, plans: PLAN_20, entries: [...november, ...december] });

    expect(chart().props.accessibilityLabel).toMatch(partialText('to 2 400,00 €.'));
  });

  it('Spaces sheet: Main shows the current month Available, carried amount included', async () => {
    await startApp({ today: DEC_22, plans: PLAN_20, entries: [...november, ...december] });
    await openSpaces();

    expect(screen.getByRole('radio', { name: exactText('Main, 2 000,00 €') })).toBeOnTheScreen();
  });
});
