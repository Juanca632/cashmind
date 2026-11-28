import { screen } from 'expo-router/testing-library';

import {
  answerDialog,
  choose,
  expectPocketBalance,
  press,
  reopenApp,
  showPocket,
  spaceRows,
  startApp,
} from '../test-support/app';
import { seedDevice } from '../test-support/fake-sqlite';

jest.mock('expo-sqlite', () => jest.requireActual('../test-support/fake-sqlite').expoSqliteMock);

afterEach(() => {
  jest.useRealTimers();
});

const TODAY: [number, number, number] = [2026, 10, 12];
const DEC_4: [number, number, number] = [2026, 11, 4];
const salary = { date: '2026-11-01', kind: 'income', amountCents: 200000, note: 'Pay' } as const;
const pockets = [{ name: 'Emergency', emoji: '🛟' }, { name: 'Travel', emoji: '✈️' }, { name: 'Investing', emoji: '📈' }];

const savingsInDb = async () => {
  let rows: any[] = [];
  await seedDevice(async (db) => {
    rows = await db.getAllAsync("SELECT date, amount_cents, note, pocket_id, recurring_id FROM entry WHERE kind = 'savings' ORDER BY id");
  });
  return rows;
};


const repeatSwitch = () => screen.queryByRole('switch', { name: 'Repeat every month' });
const oldRepeatingSaving = [
  "INSERT INTO recurring (id, kind, category, amount_cents, note, active, last_month, pocket_id) VALUES (1, 'savings', 'other', 30000, 'Plan', 1, '2026-11', 1);",
  "INSERT INTO entry (date, kind, category, amount_cents, note, recurring_id, pocket_id) VALUES ('2026-11-02', 'savings', 'other', 30000, 'Plan', 1, 1);",
];

describe('No more repeating savings', () => {
  it('Switch: the entry form shows "Repeat every month" for expenses and income but not for Savings', async () => {
    await startApp({ today: TODAY, entries: [salary], pockets });
    await press('Add expense');
    expect(repeatSwitch()).toBeOnTheScreen();

    await choose('Savings');
    expect(repeatSwitch()).not.toBeOnTheScreen();

    await choose('Income');
    expect(repeatSwitch()).toBeOnTheScreen();

    await choose('Expense');
    expect(repeatSwitch()).toBeOnTheScreen();
  });

  it('Switch: editing an existing saving shows no repeat switch either', async () => {
    await startApp({
      today: TODAY,
      entries: [salary, { date: '2026-11-03', kind: 'savings', amountCents: 5000, note: 'Coins', pocketId: 1 }],
      pockets,
    });
    await press(/Coins/);

    expect(screen).toHavePathname('/entry');
    expect(repeatSwitch()).not.toBeOnTheScreen();
  });

  it('Existing repeating savings: a new month does not record it', async () => {
    await startApp({ today: TODAY, entries: [salary], pockets, raw: oldRepeatingSaving });
    await reopenApp(DEC_4);

    await expectPocketBalance('Emergency', '300,00 €');
    expect((await savingsInDb()).filter((s) => s.date >= '2026-12-01')).toEqual([]);
  });

  it('Existing repeating savings: My plan\'s "Every month" section does not list it', async () => {
    await startApp({ today: TODAY, entries: [salary], pockets, raw: oldRepeatingSaving });
    await press('My plan');

    expect(screen).toHavePathname('/plan');
    expect(screen.queryByRole('button', { name: /^Plan, / })).not.toBeOnTheScreen();
    expect(screen.queryByText('Plan')).not.toBeOnTheScreen();
  });

  it('Existing repeating savings: other items still repeat and are listed', async () => {
    await startApp({
      today: TODAY,
      entries: [salary],
      pockets,
      raw: [
        ...oldRepeatingSaving,
        "INSERT INTO recurring (id, kind, category, amount_cents, note, active, last_month) VALUES (2, 'expense', 'housing', 90000, 'Rent', 1, '2026-11');",
      ],
    });
    await press('My plan');
    expect(screen).toHavePathname('/plan');
    expect(screen.getByRole('button', { name: /^Rent, / })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /^Plan, / })).not.toBeOnTheScreen();
  });

  it('Existing repeating savings: their stored data stays unchanged', async () => {
    await startApp({ today: TODAY, entries: [salary], pockets, raw: oldRepeatingSaving });
    await reopenApp(DEC_4);
    await press('My plan');

    let rows: any[] = [];
    await seedDevice(async (db) => {
      rows = await db.getAllAsync('SELECT kind, amount_cents, note, active, last_month, pocket_id FROM recurring');
    });
    expect(rows).toEqual([{ kind: 'savings', amount_cents: 30000, note: 'Plan', active: 1, last_month: '2026-11', pocket_id: 1 }]);
  });

  it('History kept: a saving recorded earlier by a repeat stays, with its repeat icon', async () => {
    await startApp({ today: TODAY, entries: [salary], pockets, raw: oldRepeatingSaving });

    expect(screen.getByRole('button', { name: /^Plan, .*, recorded by a repeat$/ })).toBeOnTheScreen();
    await expectPocketBalance('Emergency', '300,00 €');
  });
});

describe('No more repeating savings - Add from My plan', () => {
  it('Add from My plan: the entry form offers only Expense and Income', async () => {
    await startApp({ today: TODAY, entries: [salary], pockets });
    await press('My plan');
    await press('Add a monthly entry');

    expect(screen).toHavePathname('/entry');
    expect(screen.getByRole('radio', { name: 'Expense' })).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'Income' })).toBeOnTheScreen();
    expect(screen.queryByRole('radio', { name: 'Savings' })).not.toBeOnTheScreen();
    expect(screen.getByRole('switch', { name: 'Repeat every month' })).toBeOnTheScreen();
  });
});

describe('No more repeating savings - deleting a pocket with an old repeating saving', () => {
  const orphan = "INSERT INTO recurring (id, kind, category, amount_cents, note, active, last_month, pocket_id) VALUES (1, 'savings', 'other', 30000, 'Plan', 1, '2026-11', 1);";
  const recurringRows = async () => {
    let rows: any[] = [];
    await seedDevice(async (db) => {
      rows = await db.getAllAsync('SELECT id FROM recurring');
    });
    return rows;
  };

  it('Pocket delete: with no saving, expense or move, an old repeating saving no entry points to does not block deleting, and goes with the pocket', async () => {
    await startApp({ today: TODAY, entries: [salary], pockets: [{ name: 'Car' }], raw: [orphan] });
    await showPocket('Car');
    await press('Edit Car');
    await press('Delete pocket');
    await answerDialog('Delete');

    await expectNoPocket('Car');
    expect(await recurringRows()).toEqual([]);
  });

  it('Pocket delete: an old repeating saving that an entry points to still keeps the pocket', async () => {
    await startApp({
      today: TODAY,
      entries: [salary],
      pockets: [{ name: 'Car' }],
      raw: [
        orphan,
        "INSERT INTO entry (date, kind, category, amount_cents, note, recurring_id, pocket_id) VALUES ('2026-11-02', 'savings', 'other', 30000, 'Plan', 1, 1);",
      ],
    });
    await showPocket('Car');
    await press('Edit Car');

    expect(screen.queryByRole('button', { name: 'Delete pocket' })).not.toBeOnTheScreen();
    expect(await recurringRows()).toHaveLength(1);
  });
});

async function expectNoPocket(name: string) {
  expect((await spaceRows()).some((row: string) => row.startsWith(`${name}, `))).toBe(false);
}
