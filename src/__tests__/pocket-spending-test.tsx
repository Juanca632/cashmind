import { act, screen, testRouter, within } from 'expo-router/testing-library';

import { seedDevice } from '../test-support/fake-sqlite';
import {
  answerDialog,
  choose,
  exactText,
  expectBalance,
  expectAvailable,
  expectPocketBalance,
  headerTitles,
  openSpaces,
  pickSpace,
  partialText,
  press,
  showPocket,
  startApp,
  type,
  typeNote,
} from '../test-support/app';

jest.mock('expo-sqlite', () => jest.requireActual('../test-support/fake-sqlite').expoSqliteMock);

afterEach(() => {
  jest.useRealTimers();
});

const TODAY: [number, number, number] = [2026, 10, 12];
const salary = { date: '2026-11-01', kind: 'income', amountCents: 400000, note: 'Pay' } as const;
const groceries = { date: '2026-11-03', kind: 'expense', amountCents: 10000, note: 'Shop', category: 'groceries' } as const;
const japan = { name: 'Japan trip', startingCents: 170000, emoji: '✈️' };
const dinner = { date: '2026-11-05', kind: 'expense', amountCents: 3500, note: 'Dinner', category: 'eating_out', pocketId: 1 } as const;
const DINNER = /Dinner/;

const tile = (name: string) => within(screen.getByRole('button', { name }));
const pocketRow = expectPocketBalance;
const labelOf = (re: RegExp) => screen.getByLabelText(re).props.accessibilityLabel as string;
const splitLabels = () =>
  screen
    .queryAllByLabelText(/: .*, \d+\s?%$/)
    .map((n) => (n.props.accessibilityLabel as string).split(':')[0]);
const rows = async (sql: string) => {
  let result: any[] = [];
  await seedDevice(async (db) => {
    result = await db.getAllAsync(sql);
  });
  return result;
};
const monthFigures = () => ({
  available: labelOf(/^Available/),
  pace: labelOf(/^Spending pace/),
});

describe('Pay a trip expense from its pocket', () => {
  it('From the pocket: "Spend from this pocket" opens the expense form with "Paid from" set to the pocket', async () => {
    await startApp({ today: TODAY, entries: [salary], pockets: [japan] });
    await showPocket('Japan trip');
    await press('Spend from');

    expect(screen).toHavePathname('/entry');
    expect(screen.getByRole('radio', { name: 'Expense' })).toBeSelected();
    expect(screen.getByRole('radio', { name: 'Japan trip' })).toBeSelected();
    expect(screen.getByRole('radio', { name: 'Main' })).not.toBeSelected();
  });

  it('Recorded: a dinner of 35,00 € in Eating out leaves "Japan trip" at 1 665,00 € and is listed on its screen', async () => {
    await startApp({ today: TODAY, entries: [salary], pockets: [japan] });
    await showPocket('Japan trip');
    await press('Spend from');
    await type('Amount', '35');
    await choose('Eating out');
    await typeNote('Dinner');
    await press('Add expense');

    expect(screen).toHavePathname('/');
    expect(screen.getByRole('button', { name: 'Space: Japan trip, change' })).toBeOnTheScreen();
    await expectBalance('1 665,00 €');
    expect(within(screen.getByRole('button', { name: DINNER })).getByText(partialText('35,00'))).toBeOnTheScreen();
    expect(await rows("SELECT kind, amount_cents, category, pocket_id FROM entry WHERE kind = 'expense'")).toEqual([
      { kind: 'expense', amount_cents: 3500, category: 'eating_out', pocket_id: 1 },
    ]);
  });

  it('Not this month\'s spending: Spent, available, the daily budget, the pace and the split are the same as before the dinner', async () => {
    const setup = { today: TODAY, plans: [[25, '2026-01']] as [number, string][], pockets: [japan] };
    await startApp({ ...setup, entries: [salary, groceries] });
    const before = monthFigures();
    const spentBefore = tile('Spent').getByText(exactText('100 €'));
    expect(spentBefore).toBeOnTheScreen();
    await press('Spent');
    const splitBefore = splitLabels();
    expect(splitBefore).toEqual(['Groceries']);

    await startApp({ ...setup, entries: [salary, groceries, dinner] });
    expect(monthFigures()).toEqual(before);
    expect(tile('Spent').getByText(exactText('100 €'))).toBeOnTheScreen();
    await press('Spent');
    expect(splitLabels()).toEqual(splitBefore);
    expect(screen.queryByLabelText(/^Eating out: /)).not.toBeOnTheScreen();
  });

  it('Not this month\'s spending: with only a pocket expense the month shows nothing spent and the full budget', async () => {
    await startApp({ today: TODAY, plans: [[25, '2026-01']], entries: [salary, dinner], pockets: [japan] });
    await expectAvailable('4 000,00 €');
    expect(tile('Spent').getByText(exactText('0 €'))).toBeOnTheScreen();
  });

  it('Not this month\'s spending: Trends does not count it', async () => {
    await startApp({ today: TODAY, plans: [[25, '2026-01']], entries: [salary, dinner], pockets: [japan] });
    await press(/^See trends/);

    expect(screen.queryByText(partialText('35'))).not.toBeOnTheScreen();
    expect(screen.queryByLabelText(/35,00/)).not.toBeOnTheScreen();
  });

  it('Only in the pocket\'s list: Main\'s list and Activity leave the dinner out, its pocket lists it, also when Main is filtered to Spent', async () => {
    const more = [1, 2, 3, 4, 5].map((d) => ({ date: `2026-11-0${d}`, kind: 'expense', amountCents: 100, note: `Extra ${d}` }) as const);
    await startApp({ today: TODAY, entries: [salary, ...more, dinner], pockets: [japan] });

    expect(screen.queryByRole('button', { name: DINNER })).not.toBeOnTheScreen();
    expect(screen.queryByText(partialText('from ✈️ Japan trip'))).not.toBeOnTheScreen();
    await press('Spent');
    expect(screen.queryByRole('button', { name: DINNER })).not.toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /Extra 5/ })).toBeOnTheScreen();
    await press('Spent');

    await press('See all 6 entries');
    expect(headerTitles()).toContain('Activity · November 2026');
    expect(screen.queryByRole('button', { name: DINNER })).not.toBeOnTheScreen();
    await act(async () => testRouter.back());

    await showPocket('Japan trip');
    const row = within(screen.getByRole('button', { name: DINNER }));
    expect(row.getByText('Thu 5 Nov')).toBeOnTheScreen();
    expect(row.getByText(partialText('35,00'))).toBeOnTheScreen();
    expect(screen.queryByText(partialText('from ✈️ Japan trip'))).not.toBeOnTheScreen();
  });

  it('From the expense form: picking "Japan trip" under "Paid from" gives the same result', async () => {
    await startApp({ today: TODAY, plans: [[25, '2026-01']], entries: [salary, groceries], pockets: [japan] });
    const before = monthFigures();
    await press('Add expense');
    await type('Amount', '35');
    await choose('Eating out');
    await typeNote('Dinner');
    await choose('Japan trip');
    await press('Add expense');

    expect(screen).toHavePathname('/');
    expect(monthFigures()).toEqual(before);
    expect(screen.queryByRole('button', { name: DINNER })).not.toBeOnTheScreen();
    await pocketRow('Japan trip', '1 665,00 €');
  });

  it('Default: "Paid from" starts on "Main", and an expense paid from the month counts as before', async () => {
    await startApp({ today: TODAY, plans: [[25, '2026-01']], entries: [salary], pockets: [japan] });
    await press('Add expense');
    expect(screen.getByRole('radio', { name: 'Main' })).toBeSelected();
    await type('Amount', '35');
    await press('Add expense');

    await expectAvailable('3 965,00 €');
    expect(tile('Spent').getByText(exactText('35 €'))).toBeOnTheScreen();
    await pocketRow('Japan trip', '1 700,00 €');
    expect(await rows("SELECT pocket_id FROM entry WHERE kind = 'expense'")).toEqual([{ pocket_id: null }]);
  });

  it('Change later: switching "Paid from" between "Main" and a pocket moves the expense in the figures and the balance', async () => {
    await startApp({ today: TODAY, plans: [[25, '2026-01']], entries: [salary, { ...groceries, note: 'Shop', pocketId: null }], pockets: [japan] });
    await expectAvailable('3 900,00 €');

    await press(/Shop/);
    expect(screen.getByRole('radio', { name: 'Main' })).toBeSelected();
    await choose('Japan trip');
    await press('Save changes');
    await expectAvailable('4 000,00 €');
    await pocketRow('Japan trip', '1 600,00 €');

    await showPocket('Japan trip');
    await press(/Shop/);
    expect(screen.getByRole('radio', { name: 'Japan trip' })).toBeSelected();
    await choose('Main');
    await press('Save changes');
    await pickSpace(/^Main/);
    await expectAvailable('3 900,00 €');
    await pocketRow('Japan trip', '1 700,00 €');
  });

  it('No pockets: the expense form shows no "Paid from" choice', async () => {
    await startApp({ today: TODAY, entries: [salary] });
    await press('Add expense');

    expect(screen.queryByLabelText('Paid from')).not.toBeOnTheScreen();
    expect(screen.queryByRole('radio', { name: 'Main' })).not.toBeOnTheScreen();
  });

  it('Income is never paid from a pocket: the choice is not offered and switching kind resets it', async () => {
    await startApp({ today: TODAY, entries: [salary], pockets: [japan] });
    await press('Add expense');
    await choose('Japan trip');
    await choose('Income');
    expect(screen.queryByRole('radio', { name: 'Main' })).not.toBeOnTheScreen();

    await choose('Expense');
    expect(screen.getByRole('radio', { name: 'Main' })).toBeSelected();
    expect(screen.getByRole('radio', { name: 'Japan trip' })).not.toBeSelected();
  });
});

describe('See what a pocket spent, and when it runs out', () => {
  const withSpending = {
    today: TODAY,
    plans: [[25, '2026-01']] as [number, string][],
    pockets: [japan],
    entries: [
      salary,
      { date: '2026-11-02', kind: 'savings', amountCents: 20000, note: 'Bonus', pocketId: 1 },
      { ...dinner, date: '2026-11-04' },
      { date: '2026-11-06', kind: 'expense', amountCents: 6500, note: 'Train', category: 'transport', pocketId: 1 },
      { date: '2026-11-07', kind: 'expense', amountCents: 1500, note: 'Snack', category: 'eating_out', pocketId: 1 },
    ],
  } satisfies Parameters<typeof startApp>[0];

  it('Balance: starting amount plus savings minus expenses: 1 700,00 + 200,00 - 35,00 - 65,00 - 15,00 = 1 785,00', async () => {
    await startApp(withSpending);
    await pocketRow('Japan trip', '1 785,00 €');
    await showPocket('Japan trip');
    await expectBalance('1 785,00 €');
  });

  it('In and out: no Overview or tiles: the title row ends with the pill "Spent, 115,00 €" and the list has savings and expenses together, newest first', async () => {
    await startApp(withSpending);
    await showPocket('Japan trip');

    expect(screen.queryByRole('button', { name: 'Saved' })).not.toBeOnTheScreen();
    expect(screen.queryByText('Overview')).not.toBeOnTheScreen();
    expect(screen.getByRole('button', { name: exactText('Spent, 115,00 €') })).toBeOnTheScreen();
    const notes = screen.getAllByText(/^(Bonus|Dinner|Train|Snack)$/).map((n) => n.props.children);
    expect(notes).toEqual(['Snack', 'Train', 'Dinner', 'Bonus']);
  });

  it('In and out: there is no Saved tile, tapping Spent lists only expenses, and tapping again shows all', async () => {
    await startApp(withSpending);
    await showPocket('Japan trip');
    const listed = () => screen.queryAllByText(/^(Bonus|Dinner|Train|Snack)$/).map((n) => n.props.children);

    expect(screen.queryByRole('button', { name: 'Saved' })).not.toBeOnTheScreen();
    await press(/^Spent, /);
    expect(screen.getByRole('button', { name: /^Spent, / })).toBeSelected();
    expect(listed()).toEqual(['Snack', 'Train', 'Dinner']);
    expect(screen.getByText(/^Activity/)).toBeOnTheScreen();
    expect(screen.queryByText(/^Spent ·/)).not.toBeOnTheScreen();
    await press(/^Spent, /);
    expect(screen.getByRole('button', { name: /^Spent, / })).not.toBeSelected();
    expect(listed()).toEqual(['Snack', 'Train', 'Dinner', 'Bonus']);
  });

  it('In and out: nothing spent shows the pill "Spent, 0,00 €" and no category split', async () => {
    await startApp({ today: TODAY, pockets: [japan], entries: [salary, { date: '2026-11-02', kind: 'savings', amountCents: 20000, note: 'Bonus', pocketId: 1 }] });
    await showPocket('Japan trip');

    expect(screen.getByRole('button', { name: exactText('Spent, 0,00 €') })).toBeOnTheScreen();
    expect(screen.queryByText('By category')).not.toBeOnTheScreen();
  });

  it('By category: with Spent selected "By category" lists each category with amount and share, largest first', async () => {
    await startApp(withSpending);
    await showPocket('Japan trip');
    expect(screen.queryByText('By category')).not.toBeOnTheScreen();
    await press(/^Spent, /);

    expect(screen.getByText('By category')).toBeOnTheScreen();
    expect(splitLabels()).toEqual(['Transport', 'Eating out']);
    expect(screen.getByLabelText(/^Transport: 65,00.€, 57.%$/)).toBeOnTheScreen();
    expect(screen.getByLabelText(/^Eating out: 50,00.€, 43.%$/)).toBeOnTheScreen();
  });

  it('Overspent: paying 150,00 € from "Car" holding 100,00 € is saved and shows "-50,00 €" with "This pocket is 50,00 € short."', async () => {
    await startApp({
      today: TODAY,
      pockets: [{ name: 'Car', startingCents: 10000 }],
      entries: [salary],
    });
    await showPocket('Car');
    await press('Spend from');
    await type('Amount', '150');
    await press('Add expense');

    expect(screen).toHavePathname('/');
    await expectBalance('-50,00 €');
    expect(screen.getByText('This pocket is 50,00 € short.')).toBeOnTheScreen();
    expect(await rows('SELECT amount_cents, pocket_id FROM entry WHERE kind = \'expense\'')).toEqual([{ amount_cents: 15000, pocket_id: 1 }]);

    await pocketRow('Car', '-50,00 €');
  });

  it('Overspent: the balance is written as the currency formatter writes it, "-50,00 €"', async () => {
    await startApp({ today: TODAY, pockets: [{ name: 'Car', startingCents: 10000 }], entries: [salary, { date: '2026-11-04', kind: 'expense', amountCents: 15000, note: 'Repair', pocketId: 1 }] });
    await pocketRow('Car', '-50,00 €');
    await showPocket('Car');
    await expectBalance('-50,00 €');
  });

  it('Overspent: a pocket in credit shows no "short" text', async () => {
    await startApp(withSpending);
    await showPocket('Japan trip');
    expect(screen.queryByText(/short\.$/)).not.toBeOnTheScreen();
  });

  it('Total: "In pockets" adds up the balances, negative ones included', async () => {
    await startApp({
      today: TODAY,
      pockets: [{ name: 'Car', startingCents: 10000 }, japan],
      entries: [salary, { date: '2026-11-04', kind: 'expense', amountCents: 15000, note: 'Repair', category: 'transport', pocketId: 1 }],
    });
    await openSpaces();
    expect(screen.getByText(/^In pockets/)).toHaveTextContent(/1.650,00.€$/);
  });
});

describe('Edge cases of spending from a pocket', () => {
  const rent = (pocket: string) =>
    `INSERT INTO recurring (id, kind, category, amount_cents, note, active, last_month, pocket_id) VALUES (1, 'expense', 'housing', 90000, 'Rent', 1, '2026-11', ${pocket});
     INSERT INTO entry (date, kind, category, amount_cents, note, recurring_id, pocket_id) VALUES ('2026-11-02', 'expense', 'housing', 90000, 'Rent', 1, ${pocket});`;
  const netflix = `INSERT INTO recurring (id, kind, category, amount_cents, note, active, last_month, pocket_id) VALUES (2, 'expense', 'subscriptions', 1299, 'Netflix', 1, '2026-11', NULL);
     INSERT INTO entry (date, kind, category, amount_cents, note, recurring_id, pocket_id) VALUES ('2026-11-03', 'expense', 'subscriptions', 1299, 'Netflix', 2, NULL);`;

  it('Monthly expenses from a pocket: My plan\'s "Fixed costs" leaves them out', async () => {
    await startApp({ today: TODAY, pockets: [japan], entries: [salary], raw: [rent('1'), netflix] });
    await press('My plan');

    expect(screen.getByText(partialText('Fixed costs: 12,99 € a month'))).toBeOnTheScreen();
  });

  it('Monthly expenses from a pocket: the monthly entry form offers "Paid from" and keeps the choice', async () => {
    await startApp({ today: TODAY, pockets: [japan], entries: [salary], raw: [rent('NULL')] });
    await press('My plan');
    await press(/Rent/);

    expect(screen.getByRole('radio', { name: 'Main' })).toBeSelected();
    await choose('Japan trip');
    await press(/^Save/);

    expect(await rows('SELECT pocket_id FROM recurring')).toEqual([{ pocket_id: 1 }]);
  });

  it('Monthly expenses from a pocket: next month\'s entry is paid from the pocket too', async () => {
    await startApp({ today: [2026, 11, 4], pockets: [japan], entries: [salary], raw: [rent('1')] });

    expect(await rows("SELECT date, pocket_id FROM entry WHERE recurring_id = 1 ORDER BY date")).toEqual([
      { date: '2026-11-02', pocket_id: 1 },
      { date: '2026-12-01', pocket_id: 1 },
    ]);
  });

  it('Quick add: expenses paid from a pocket are not suggested', async () => {
    const ramen = (date: string) => ({ date, kind: 'expense', amountCents: 900, note: 'Ramen', category: 'eating_out', pocketId: 1 }) as const;
    await startApp({ today: [2026, 10, 20], pockets: [japan], entries: [ramen('2026-11-03'), ramen('2026-11-10'), ramen('2026-11-18')] });
    await press('Add expense');

    expect(screen.queryByText('Often recorded')).not.toBeOnTheScreen();
  });

  it('Deleting a pocket: one with only an expense paid from it has no delete button and says why', async () => {
    await startApp({ today: TODAY, pockets: [{ name: 'Car' }], entries: [salary, { date: '2026-11-04', kind: 'expense', amountCents: 500, note: 'Fuel', pocketId: 1 }] });
    await showPocket('Car');
    await press('Edit Car');

    expect(screen.queryByRole('button', { name: 'Delete pocket' })).not.toBeOnTheScreen();
    expect(screen.getByText("A pocket with savings, spending or moves can't be deleted. You can rename it.")).toBeOnTheScreen();
  });

  it('Deleting an expense paid from a pocket gives its money back to the pocket', async () => {
    await startApp({ today: TODAY, pockets: [japan], entries: [salary, dinner] });
    await showPocket('Japan trip');
    await press(/Dinner/);
    await press('Delete');
    await answerDialog('Delete');

    await pocketRow('Japan trip', '1 700,00 €');
  });
});
