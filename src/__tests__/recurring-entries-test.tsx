import { AppState } from 'react-native';
import { act, fireEvent, screen, testRouter } from 'expo-router/testing-library';

import {
  answerDialog,
  expectPocketBalance,
  showPocket,
  spaceRows,
  choose,
  expectDialog,
  press,
  reopenApp,
  startApp,
  type,

  typeNote,
} from '../test-support/app';
import { seedDevice } from '../test-support/fake-sqlite';

jest.mock('expo-sqlite', () => jest.requireActual('../test-support/fake-sqlite').expoSqliteMock);

afterEach(() => jest.useRealTimers());

const NOV_15: [number, number, number] = [2026, 10, 15];
const DEC_4: [number, number, number] = [2026, 11, 4];
const JAN_9: [number, number, number] = [2027, 0, 9];

const salaryEntry = { date: '2026-11-01', kind: 'income', amountCents: 200000, note: 'Salary', category: 'salary' } as const;
const plainSalary = { ...salaryEntry, note: 'Pay' } as const;

/** Raw rows: an item and the November entry it was marked from (id 1 = Rent, id 2 = Salary, id 3 = Netflix). */
const item = (id: number, kind: string, category: string, cents: number, note: string, active = 1, lastMonth = '2026-11') =>
  `INSERT INTO recurring (id, kind, category, amount_cents, note, active, last_month) VALUES (${id}, '${kind}', '${category}', ${cents}, '${note}', ${active}, '${lastMonth}');`;
const linked = (date: string, kind: string, category: string, cents: number, note: string, recurringId: number) =>
  `INSERT INTO entry (date, kind, category, amount_cents, note, recurring_id) VALUES ('${date}', '${kind}', '${category}', ${cents}, '${note}', ${recurringId});`;

const RENT = [item(1, 'expense', 'housing', 90000, 'Rent'), linked('2026-11-02', 'expense', 'housing', 90000, 'Rent', 1)];
const SALARY = [item(2, 'income', 'salary', 200000, 'Salary'), linked('2026-11-01', 'income', 'salary', 200000, 'Salary', 2)];
const NETFLIX = [item(3, 'expense', 'subscriptions', 1299, 'Netflix'), linked('2026-11-03', 'expense', 'subscriptions', 1299, 'Netflix', 3)];

const money = (text: string) => new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '[\\s\\u00a0\\u202f]'));
/** An entry row on a list, by the start of its accessible name. */
const row = (label: string) => screen.queryByRole('button', { name: new RegExp(label) });
const repeating = (label: string) => screen.queryByRole('button', { name: new RegExp(`^${label}, .*, recorded by a repeat$`) });
const rowsOf = (label: string) => screen.queryAllByRole('button', { name: new RegExp(label) });
const repeatSwitch = () => screen.queryByRole('switch', { name: 'Repeat every month' });
const toggleRepeat = () => {
  const control = screen.getByRole('switch', { name: 'Repeat every month' });
  return fireEvent(control, 'valueChange', !control.props.value);
};
const entryDates = async (note: string) => {
  let rows: any[] = [];
  await seedDevice(async (db) => {
    rows = await db.getAllAsync('SELECT date, amount_cents FROM entry WHERE note = ? ORDER BY date, id', note);
  });
  return rows.map((r) => [r.date, r.amount_cents]);
};
const openPlan = () => press('My plan');
const openPicker = () => press(/^Month:/);

describe('US1 Mark an entry as monthly', () => {
  it('Switch: the form of the current month shows "Repeat every month", off by default, when adding and when editing', async () => {
    await startApp({ today: NOV_15, entries: [plainSalary, { date: '2026-11-05', kind: 'expense', amountCents: 1250, note: 'Cinema' }] });
    await press('Add expense');
    expect(repeatSwitch()).toBeOnTheScreen();
    expect(repeatSwitch()).not.toBeChecked();
    await testRouter.back();

    await press(/Cinema/);
    expect(repeatSwitch()).toBeOnTheScreen();
    expect(repeatSwitch()).not.toBeChecked();
  });

  it('Mark on a new entry: Rent, Housing, 900,00 € on 15 November with the switch on is saved as usual and listed in My plan', async () => {
    await startApp({ today: NOV_15, entries: [plainSalary] });
    await press('Add expense');
    await type('Amount', '900');
    await choose('Housing');
    await typeNote('Rent');
    await toggleRepeat();
    expect(repeatSwitch()).toBeChecked();
    await press('Add expense');

    expect(screen).toHavePathname('/');
    expect(screen.getByRole('button', { name: /^Rent, Today, 900,00.€, recorded by a repeat$/ })).toBeOnTheScreen();
    expect(screen.getByText(money('900,00 €'))).toBeOnTheScreen();

    await openPlan();
    expect(screen.getByRole('button', { name: /^Rent, 900,00.€, every month$/ })).toBeOnTheScreen();
  });

  it('Mark an existing entry: turning the switch on and saving makes it repeat from next month', async () => {
    await startApp({ today: NOV_15, entries: [plainSalary, { date: '2026-11-05', kind: 'expense', amountCents: 90000, note: 'Rent', category: 'housing' }] });
    expect(repeating('Rent')).not.toBeOnTheScreen();
    await press(/Rent/);
    await toggleRepeat();
    await press('Save changes');
    expect(screen).toHavePathname('/');
    // The entry of this month keeps one row; it now repeats.
    expect(rowsOf('Rent')).toHaveLength(1);
    expect(repeating('Rent')).toBeOnTheScreen();

    await openPlan();
    expect(screen.getByRole('button', { name: /^Rent, 900,00.€, every month$/ })).toBeOnTheScreen();

    await reopenApp(DEC_4);
    expect(screen.getAllByRole('button', { name: /^Rent, Tue 1 Dec, 900,00.€, recorded by a repeat$/ })).toHaveLength(1);
  });

  it('Icon: entries that repeat or were recorded by a repeat are marked in the home list, others are not', async () => {
    await startApp({
      today: NOV_15,
      entries: [{ date: '2026-11-05', kind: 'expense', amountCents: 1250, note: 'Cinema' }],
      raw: [...SALARY, ...RENT],
    });
    expect(repeating('Salary')).toBeOnTheScreen();
    expect(repeating('Rent')).toBeOnTheScreen();
    expect(row('Cinema')).toBeOnTheScreen();
    expect(repeating('Cinema')).not.toBeOnTheScreen();
  });

});

describe('US2 New month starts filled in', () => {
  it('Recorded on the 1st: opening the app on 4 December shows Rent and Salary dated 1 December with the same category and amount', async () => {
    await startApp({ today: NOV_15, raw: [...RENT, ...SALARY] });
    await reopenApp(DEC_4);

    expect(screen.getByRole('button', { name: 'Month: December 2026' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /^Rent, Tue 1 Dec, 900,00.€, recorded by a repeat$/ })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /^Salary, Tue 1 Dec, \+2.000,00.€, recorded by a repeat$/ })).toBeOnTheScreen();
    expect(screen.queryByText("Add this month's income")).not.toBeOnTheScreen();

    await press(/Rent/);
    expect(screen.getByRole('radio', { name: 'Housing' })).toBeSelected();
    expect(screen.getByLabelText('Note (optional)')).toHaveDisplayValue('Rent');
  });

  it('Recorded on the 1st: Available counts the fixed costs from day one', async () => {
    await startApp({ today: NOV_15, raw: [...RENT, ...SALARY] });
    await reopenApp(DEC_4);
    await act(async () => {
      jest.advanceTimersByTime(500);
    });
    // November's 1 100 carried + 2 000 income - 900 rent = 2 200; the 400 goal is not taken out
    expect(screen.getByLabelText(/^Available: 2[\s\u00a0\u202f]200,00.€/)).toBeOnTheScreen();
  });

  it('Once per month: opening the app again in December adds nothing a second time', async () => {
    await startApp({ today: NOV_15, raw: [...RENT, ...SALARY] });
    await reopenApp(DEC_4);
    await reopenApp([2026, 11, 20]);
    await reopenApp([2026, 11, 28]);
    expect(rowsOf('Rent')).toHaveLength(1);
    expect(rowsOf('Salary')).toHaveLength(1);
  });

  it('Deleted stays deleted: December Rent does not come back in December and is recorded again in January', async () => {
    await startApp({ today: NOV_15, raw: [...RENT, ...SALARY] });
    await reopenApp(DEC_4);
    await press(/Rent/);
    await press('Delete');
    await answerDialog('Delete');
    expect(row('Rent')).not.toBeOnTheScreen();

    await reopenApp([2026, 11, 20]);
    expect(row('Rent')).not.toBeOnTheScreen();
    expect(row('Salary')).toBeOnTheScreen();

    await reopenApp(JAN_9);
    expect(screen.getByRole('button', { name: /^Rent, Fri 1 Jan, 900,00.€, recorded by a repeat$/ })).toBeOnTheScreen();
  });

  it('Edited stays edited: changing December Rent to 950,00 € leaves January Rent at 900,00 €', async () => {
    await startApp({ today: NOV_15, raw: [...RENT, ...SALARY] });
    await reopenApp(DEC_4);
    await press(/Rent/);
    await type('Amount', '950,00');
    await press('Save changes');
    expect(await screen.findByRole('button', { name: /^Rent, Tue 1 Dec, 950,00.€,/ })).toBeOnTheScreen();

    await reopenApp(JAN_9);
    expect(screen.getByRole('button', { name: /^Rent, Fri 1 Jan, 900,00.€,/ })).toBeOnTheScreen();
    await openPicker();
    await press('Previous year');
    await press('Dec');
    expect(screen.getByRole('button', { name: /^Rent, Tue 1 Dec, 950,00.€,/ })).toBeOnTheScreen();
  });

  it('Repeat last income: when Salary repeats the new month already has income and no call to action is shown', async () => {
    await startApp({ today: NOV_15, raw: [...SALARY] });
    await reopenApp(DEC_4);
    expect(screen.queryByText("Add this month's income")).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Repeat last income' })).not.toBeOnTheScreen();
    expect(screen.getByLabelText(/^Available: /)).toBeOnTheScreen();
  });

  it('Repeat last income: when only an expense repeats, "Add this month\'s income" and "Repeat last income" work as before', async () => {
    await startApp({ today: NOV_15, entries: [plainSalary], raw: [...RENT] });
    await reopenApp(DEC_4);

    expect(screen.getByText("Add this month's income")).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Repeat last income' })).toBeOnTheScreen();
    await press('Repeat last income');
    expect(screen.queryByText("Add this month's income")).not.toBeOnTheScreen();
    expect(screen.getByText('Monthly income')).toBeOnTheScreen();
    expect(repeating('Rent')).toBeOnTheScreen();
  });

  it('Stopped items are not recorded in the new month', async () => {
    await startApp({
      today: NOV_15,
      raw: [...SALARY, item(1, 'expense', 'housing', 90000, 'Rent', 0), linked('2026-11-02', 'expense', 'housing', 90000, 'Rent', 1)],
    });
    await reopenApp(DEC_4);
    expect(row('Salary')).toBeOnTheScreen();
    expect(row('Rent')).not.toBeOnTheScreen();
  });
});

describe('US3 Review what repeats', () => {
  it('List and Total: Salary +2 000,00 €, Rent 900,00 € and Netflix 12,99 € show with "Fixed costs: 912,99 € a month"', async () => {
    await startApp({ today: NOV_15, raw: [...SALARY, ...RENT, ...NETFLIX] });
    await openPlan();

    expect(screen.getByText('Every month')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /^Salary, \+2.000,00.€, every month$/ })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /^Rent, 900,00.€, every month$/ })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /^Netflix, 12,99.€, every month$/ })).toBeOnTheScreen();
    expect(screen.getByText(money('Fixed costs: 912,99 € a month'))).toBeOnTheScreen();
  });

  it('Empty: with nothing repeating My plan says "Nothing repeats yet." and offers Add', async () => {
    await startApp({ today: NOV_15, entries: [plainSalary] });
    await openPlan();
    expect(screen.getByText('Every month')).toBeOnTheScreen();
    expect(screen.getByText('Nothing repeats yet.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Add a monthly entry' })).toBeOnTheScreen();
    expect(screen.queryByText(/Fixed costs/)).not.toBeOnTheScreen();
  });

  it('Add: the form opens for today with "Repeat every month" on; saving records today\'s entry and lists the item', async () => {
    await startApp({ today: NOV_15, entries: [plainSalary] });
    await openPlan();
    await press('Add a monthly entry');

    expect(screen).toHavePathname('/entry');
    expect(screen.getByRole('button', { name: /^Date: Sun 15 Nov/ })).toBeOnTheScreen();
    expect(repeatSwitch()).toBeChecked();
    await type('Amount', '12,99');
    await choose('Subscriptions');
    await typeNote('Netflix');
    await press('Add expense');

    // Back where it came from, with the item listed.
    expect(screen.getByRole('button', { name: /^Netflix, 12,99.€, every month$/ })).toBeOnTheScreen();
    expect(screen.getByText(money('Fixed costs: 12,99 € a month'))).toBeOnTheScreen();
    expect(await entryDates('Netflix')).toEqual([['2026-11-15', 1299]]);
  });

  it('Change: Rent changed to 950,00 € shows in the list, next month records it and this month keeps 900,00 €', async () => {
    await startApp({ today: NOV_15, entries: [plainSalary], raw: [...RENT] });
    await openPlan();
    await press(/^Rent, .*every month$/);
    expect(screen).toHavePathname('/recurring');
    expect(screen.getByLabelText('Amount')).toBeOnTheScreen();
    await type('Amount', '950,00');
    await press('Save changes');

    expect(screen).toHavePathname('/plan');
    expect(screen.getByRole('button', { name: /^Rent, 950,00.€, every month$/ })).toBeOnTheScreen();
    expect(screen.getByText(money('Fixed costs: 950,00 € a month'))).toBeOnTheScreen();
    expect(await entryDates('Rent')).toEqual([['2026-11-02', 90000]]);

    await reopenApp(DEC_4);
    expect(await entryDates('Rent')).toEqual([['2026-11-02', 90000], ['2026-12-01', 95000]]);
  });

  it('Stop: after confirming, Rent leaves the list, is not recorded later and the entries already recorded stay', async () => {
    await startApp({ today: NOV_15, entries: [plainSalary], raw: [...RENT] });
    await openPlan();
    await press(/^Rent, .*every month$/);
    await press('Stop repeating');
    expectDialog('Stop repeating?');
    expect(screen.getByText('Past entries stay.')).toBeOnTheScreen();
    await answerDialog('Stop');

    expect(screen).toHavePathname('/plan');
    expect(screen.queryByRole('button', { name: /^Rent, 900,00.€, every month$/ })).not.toBeOnTheScreen();
    expect(screen.getByText('Nothing repeats yet.')).toBeOnTheScreen();

    await reopenApp(DEC_4);
    expect(row('Rent')).not.toBeOnTheScreen();
    await openPicker();
    await press('Nov');
    expect(row('Rent')).toBeOnTheScreen();
  });

  it('Stop from the entry: turning the switch off on an entry of the item and saving stops it', async () => {
    await startApp({ today: NOV_15, entries: [plainSalary], raw: [...RENT] });
    await press(/Rent/);
    expect(repeatSwitch()).toBeChecked();
    await toggleRepeat();
    await press('Save changes');

    // Entries of a stopped item keep their repeat icon (FR-006).
    expect(repeating('Rent')).toBeOnTheScreen();
    await openPlan();
    expect(screen.getByText('Nothing repeats yet.')).toBeOnTheScreen();
    await reopenApp(DEC_4);
    expect(row('Rent')).not.toBeOnTheScreen();
  });

});

describe('No more repeating savings', () => {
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

    it('Existing repeating savings: a new month does not record it', async () => {
      await startApp({ today: TODAY, entries: [salary], pockets, raw: oldRepeatingSaving });
      await reopenApp(DEC_4);

      await expectPocketBalance('Emergency', '300,00 €');
      expect((await savingsInDb()).filter((s) => s.date >= '2026-12-01')).toEqual([]);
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
});

describe('US2 New month starts filled in (while the app stays open)', () => {
  it('Month changes while open: returning on 1 December fills in December', async () => {
    const listen = jest.spyOn(AppState, 'addEventListener');
    await startApp({ today: [2026, 10, 30], raw: [...RENT, ...SALARY] });
    expect(screen.getByRole('button', { name: 'Month: November 2026' })).toBeOnTheScreen();

    jest.setSystemTime(new Date(2026, 11, 1, 9));
    await act(async () => {
      for (const [event, handler] of listen.mock.calls) if (event === 'change') (handler as (state: string) => void)('active');
    });

    expect(screen.getByRole('button', { name: 'Month: December 2026' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /^Rent, Today, 900,00.€, recorded by a repeat$/ })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /^Salary, Today, \+2.000,00.€, recorded by a repeat$/ })).toBeOnTheScreen();
    expect(screen.queryByText("Add this month's income")).not.toBeOnTheScreen();
    expect(rowsOf('Rent')).toHaveLength(1);
    listen.mockRestore();
  });
});
