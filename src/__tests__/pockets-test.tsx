import { act, screen, testRouter, within } from 'expo-router/testing-library';

import { seedDevice } from '../test-support/fake-sqlite';
import {
  answerDialog,
  choose,
  DISCARD_DIALOG,
  exactText,
  expectBalance,
  expectDialog,
  expectAvailable,
  expectNoDialog,
  expectPocketBalance,
  headerTitles,
  openSpaces,
  partialText,
  pickSpace,
  press,
  reopenApp,
  savedPart,
  savingsBlock,
  showPocket,
  spaceRows,
  startApp,
  startAppOnReleasedVersion,
  type,
  typeNote,
} from '../test-support/app';
import { RELAX_TABLES } from '../test-support/damaged-data';

jest.mock('expo-sqlite', () => jest.requireActual('../test-support/fake-sqlite').expoSqliteMock);

afterEach(() => {
  jest.useRealTimers();
});

const TODAY: [number, number, number] = [2026, 10, 12];
const DEC_4: [number, number, number] = [2026, 11, 4];
const salary = { date: '2026-11-01', kind: 'income', amountCents: 400000, note: 'Pay' } as const;
const tile = (name: string) => within(screen.getByRole('button', { name }));
/** The balance of a pocket as the sheet of spaces shows it. */
const pocketRow = expectPocketBalance;
/** The pockets the sheet lists, as "<name>, <balance>", without "Main". */
const pocketsListed = async () => (await spaceRows()).filter((row) => !row.startsWith('Main'));
const pocketListed = async (name: string) => (await pocketsListed()).some((row) => row.startsWith(`${name}, `));
const totalInPockets = () => screen.getByText(/^In pockets/);
const radioNames = () => screen.getAllByRole('radio').map((r) => r.props.accessibilityLabel as string);
/** Everything on the form after the three kinds. */
const choicesOnForm = () => radioNames().slice(3);

const rows = async (sql: string) => {
  let result: any[] = [];
  await seedDevice(async (db) => {
    result = await db.getAllAsync(sql);
  });
  return result;
};
const START = 'Money already in it (optional)';
const pocketsInDb = () => rows('SELECT name, starting_cents FROM pocket ORDER BY id');

/** Creates a pocket from the sheet of spaces; home then shows it. */
async function createPocket(name: string, amount?: string) {
  await openSpaces();
  await press(/New pocket$/);
  await type('Name', name);
  if (amount) await type('Amount', amount);
  await press('Create pocket');
}

describe('Create my pockets, with what I already have', () => {
  it('Opening: the "See pockets ›" link is gone from the Overview and the My pockets route no longer exists', async () => {
    await startApp({ today: TODAY, entries: [salary], pockets: [{ name: 'Car' }] });

    expect(screen.queryByText('See pockets ›')).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'See my pockets' })).not.toBeOnTheScreen();
    expect(screen.getByText('Overview')).toBeOnTheScreen();
  });

  it('No income this month: the sheet lists the pockets, and "Main" shows its Available (0,00 € on a new phone)', async () => {
    await startApp({ today: TODAY, pockets: [{ name: 'Japan trip', startingCents: 150000 }] });
    expect(screen.queryByText('See pockets ›')).not.toBeOnTheScreen();

    expect(await spaceRows()).toEqual([expect.stringMatching(/^Main, 0,00.€$/), expect.stringMatching(/^Japan trip, 1.500,00.€$/)]);
  });

  it('No pockets: the sheet lists only "Main", no "In pockets" line, and a "New pocket" button', async () => {
    await startApp({ today: TODAY, entries: [salary] });
    await openSpaces();

    expect(screen.getAllByRole('radio')).toHaveLength(1);
    expect(screen.queryByText(/^In pockets/)).not.toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /New pocket$/ })).toBeOnTheScreen();
  });

  it('Create: "Japan trip" starting at 1 500,00 shows it on home, lists "Japan trip, 1 500,00 €" and "In pockets 1 500,00 €"', async () => {
    await startApp({ today: TODAY, entries: [salary] });
    await openSpaces();
    await press(/New pocket$/);

    expect(screen).toHavePathname('/pocket-edit');
    expect(headerTitles().at(-1)).toBe('New pocket');
    await type('Name', 'Japan trip');
    await type('Amount', '1500,00');
    await press('Create pocket');

    expect(screen).toHavePathname('/');
    expect(screen.getByRole('button', { name: 'Space: Japan trip, change' })).toBeOnTheScreen();
    expect(screen.getByText('Balance')).toBeOnTheScreen();
    await openSpaces();
    expect(screen.getByRole('radio', { name: exactText('Japan trip, 1 500,00 €') })).toBeOnTheScreen();
    expect(totalInPockets()).toHaveTextContent(/^In pockets.1.500,00.€$/);
  });

  it('No starting amount: the amount may be left empty and the pocket starts at 0,00 €', async () => {
    await startApp({ today: TODAY, entries: [salary] });
    await createPocket('Car');

    expect(screen).toHavePathname('/');
    expect(screen.getByRole('button', { name: 'Space: Car, change' })).toBeOnTheScreen();
    await pocketRow('Car', '0,00 €');
    expect(await pocketsInDb()).toEqual([{ name: 'Car', starting_cents: 0 }]);
  });

  it('Not this month\'s savings: the Savings tile, available and the savings figure do not change', async () => {
    await startApp({ today: TODAY, plans: [[25, '2026-01']], entries: [salary] });
    await expectAvailable('4 000,00 €');
    expect(savingsBlock().getByText(savedPart('0 €'))).toBeOnTheScreen();
    expect(savingsBlock().getByText(partialText('of 1 000 €'))).toBeOnTheScreen();

    await createPocket('Japan trip', '1500');
    await pickSpace(/^Main/);

    expect(screen).toHavePathname('/');
    await expectAvailable('4 000,00 €');
    expect(savingsBlock().getByText(savedPart('0 €'))).toBeOnTheScreen();
    expect(savingsBlock().getByText(partialText('of 1 000 €'))).toBeOnTheScreen();
  });

  it('Name required: an empty or blank name says "Give the pocket a name." and saves nothing', async () => {
    await startApp({ today: TODAY, entries: [salary] });
    await openSpaces();
    await press(/New pocket$/);
    await type('Amount', '10');
    await press('Create pocket');

    expect(screen.getByText('Give the pocket a name.')).toBeOnTheScreen();
    expect(screen).toHavePathname('/pocket-edit');

    await type('Name', '   ');
    await press('Create pocket');
    expect(screen.getByText('Give the pocket a name.')).toBeOnTheScreen();
    expect(screen).toHavePathname('/pocket-edit');
    expect(await pocketsInDb()).toEqual([]);
  });

  it('Leaving: leaving the form with unsaved changes asks before discarding', async () => {
    await startApp({ today: TODAY, entries: [salary] });
    await openSpaces();
    await press(/New pocket$/);
    await type('Name', 'Japan trip');

    await testRouter.back();
    expectDialog(DISCARD_DIALOG);
    await answerDialog('Keep editing');
    expectNoDialog();
    expect(screen).toHavePathname('/pocket-edit');

    await testRouter.back();
    await answerDialog('Discard');
    expect(screen).toHavePathname('/');
    expect(screen.getByRole('button', { name: 'Space: Main, change' })).toBeOnTheScreen();
    expect(await pocketsInDb()).toEqual([]);
  });

  it('Two pockets with the same name are allowed and listed separately', async () => {
    await startApp({ today: TODAY, entries: [salary] });
    await createPocket('Trip', '100');
    await createPocket('Trip', '200');

    expect(await pocketsListed()).toEqual([expect.stringMatching(/^Trip, 100,00.€$/), expect.stringMatching(/^Trip, 200,00.€$/)]);
    await openSpaces();
    expect(totalInPockets()).toHaveTextContent(/300,00.€$/);
  });
});

describe('Save into a pocket', () => {
  const japan = { name: 'Japan trip', startingCents: 150000 };

  it('Choose a pocket: with Savings the form shows the pockets as radio buttons and a "New pocket" choice, not the savings categories', async () => {
    await startApp({ today: TODAY, entries: [salary], pockets: [japan, { name: 'Car' }] });
    await press('Add expense');
    await choose('Savings');

    expect(screen.getByRole('radio', { name: 'Japan trip' })).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'Car' })).toBeOnTheScreen();
    expect(screen.getByText('New pocket')).toBeOnTheScreen();
    for (const category of ['Emergency fund', 'Investments', 'Travel', 'Goal', 'Other']) {
      expect(screen.queryByRole('radio', { name: category })).not.toBeOnTheScreen();
    }
    expect(choicesOnForm().slice(0, 2)).toEqual(['Japan trip', 'Car']);
  });

  it('Choose a pocket: income shows no pockets; an expense offers them as "Paid from" (026)', async () => {
    await startApp({ today: TODAY, entries: [salary], pockets: [japan] });
    await press('Add expense');
    expect(screen.getByRole('radio', { name: 'Japan trip' })).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'Main' })).toBeSelected();
    await choose('Income');
    expect(screen.queryByRole('radio', { name: 'Japan trip' })).not.toBeOnTheScreen();
  });

  it('Saved: saving 200,00 € into "Japan trip" grows this month\'s savings by 200,00 € and the pocket shows 1 700,00 €', async () => {
    await startApp({ today: TODAY, plans: [[25, '2026-01']], entries: [salary], pockets: [japan] });
    await press('Add expense');
    await choose('Savings');
    await choose('Japan trip');
    await type('Amount', '200');
    await press('Add to savings');

    expect(screen).toHavePathname('/');
    expect(savingsBlock().getByText(savedPart('200 €'))).toBeOnTheScreen();
    await expectAvailable('3 800,00 €');
    await pocketRow('Japan trip', '1 700,00 €');
    await openSpaces();
    expect(totalInPockets()).toHaveTextContent(/1.700,00.€$/);
  });

  it('Pocket required: saving with no pocket chosen says "Pick a pocket." and saves nothing', async () => {
    await startApp({ today: TODAY, entries: [salary], pockets: [japan] });
    await press('Add expense');
    await choose('Savings');
    await type('Amount', '200');
    await press('Add to savings');

    expect(screen.getByText('Pick a pocket.')).toBeOnTheScreen();
    expect(screen).toHavePathname('/entry');
    expect(await rows("SELECT * FROM entry WHERE kind = 'savings'")).toEqual([]);
  });

  it('New pocket from the form: creating "Car" and coming back lists it among the choices and keeps what was typed', async () => {
    await startApp({ today: TODAY, entries: [salary], pockets: [japan] });
    await press('Add expense');
    await choose('Savings');
    await type('Amount', '75,50');
    await typeNote('Spare change');
    await press(/New pocket$/);

    expect(screen).toHavePathname('/pocket-edit');
    await type('Name', 'Car');
    await press('Create pocket');

    expect(screen).toHavePathname('/entry');
    expect(screen.getByRole('radio', { name: 'Car' })).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'Japan trip' })).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'Savings' })).toBeSelected();
    expect(screen.getByLabelText('Amount')).toHaveDisplayValue('75,50');
    expect(screen.getByLabelText('Note (optional)')).toHaveDisplayValue('Spare change');

    await choose('Car');
    await press('Add to savings');
    await pocketRow('Car', '75,50 €');
  });

  it('Titles: a saving with no note is titled with its pocket in home and in Activity; a note wins', async () => {
    await startApp({
      today: TODAY,
      entries: [salary],
      pockets: [japan, { name: 'Car' }],
      raw: [
        "INSERT INTO entry (date, kind, category, amount_cents, note, pocket_id) VALUES ('2026-11-02', 'savings', 'other', 10000, '', 1)",
        "INSERT INTO entry (date, kind, category, amount_cents, note, pocket_id) VALUES ('2026-11-03', 'savings', 'other', 20000, 'Bonus', 2)",
      ],
    });

    expect(screen.getByText('Japan trip')).toBeOnTheScreen();
    expect(screen.getByText('Bonus')).toBeOnTheScreen();
    expect(screen.queryByText('Car')).not.toBeOnTheScreen();
  });

  it('Moving a saving: editing it into another pocket changes both balances', async () => {
    await startApp({
      today: TODAY,
      entries: [salary, { date: '2026-11-02', kind: 'savings', amountCents: 20000, note: 'Bonus', pocketId: 1 }],
      pockets: [japan, { name: 'Car', startingCents: 5000 }],
    });
    await pocketRow('Japan trip', '1 700,00 €');
    await pocketRow('Car', '50,00 €');

    await press(/Bonus/);
    expect(screen.getByRole('radio', { name: 'Japan trip' })).toBeSelected();
    await choose('Car');
    await press('Save changes');

    await pocketRow('Japan trip', '1 500,00 €');
    await pocketRow('Car', '250,00 €');
  });

  it('Moving a saving: a saving changed from savings to an expense leaves its pocket', async () => {
    await startApp({
      today: TODAY,
      entries: [salary, { date: '2026-11-02', kind: 'savings', amountCents: 20000, note: 'Oops', pocketId: 1 }],
      pockets: [japan],
    });
    await press(/Oops/);
    await choose('Expense');
    await press('Save changes');

    await pocketRow('Japan trip', '1 500,00 €');
  });

  it('Deleting a saving lowers its pocket\'s balance', async () => {
    await startApp({
      today: TODAY,
      entries: [salary, { date: '2026-11-02', kind: 'savings', amountCents: 20000, note: 'Bonus', pocketId: 1 }],
      pockets: [japan],
    });
    await press(/Bonus/);
    await press('Delete');
    await answerDialog('Delete');

    await pocketRow('Japan trip', '1 500,00 €');
  });

  it('The balance counts savings of every month', async () => {
    await startApp({
      today: TODAY,
      entries: [
        salary,
        { date: '2026-09-02', kind: 'savings', amountCents: 10000, note: 'Sep', pocketId: 1 },
        { date: '2026-10-02', kind: 'savings', amountCents: 20000, note: 'Oct', pocketId: 1 },
        { date: '2026-11-02', kind: 'savings', amountCents: 5, note: 'Nov', pocketId: 1 },
      ],
      pockets: [{ name: 'Car', startingCents: 1 }],
    });
    await pocketRow('Car', '300,06 €');
  });
});

describe('See and manage a pocket', () => {
  const withSaving = {
    today: TODAY,
    pockets: [{ name: 'Japan trip', startingCents: 150000 }, { name: 'Car' }],
    entries: [
      salary,
      { date: '2026-10-05', kind: 'savings', amountCents: 10000, note: 'Older', pocketId: 1 },
      { date: '2026-11-03', kind: 'savings', amountCents: 20000, note: 'Newer', pocketId: 1 },
      { date: '2026-11-04', kind: 'savings', amountCents: 999, note: 'Elsewhere', pocketId: 2 },
    ],
  } satisfies Parameters<typeof startApp>[0];

  async function openJapan() {
    await startApp(withSaving);
    await showPocket('Japan trip');
  }

  it('Pocket view: home shows the balance, no "Started with" line, and its savings of every month newest first', async () => {
    await openJapan();

    expect(screen).toHavePathname('/');
    expect(screen.getByRole('button', { name: 'Space: Japan trip, change' })).toBeOnTheScreen();
    await expectBalance('1 800,00 €');
    expect(screen.queryByText(/Started with/)).not.toBeOnTheScreen();
    const notes = screen.getAllByText(/^(Older|Newer|Elsewhere)$/).map((n) => n.props.children);
    expect(notes).toEqual(['Newer', 'Older']);
  });

  it('Pocket view: a saving opens the entry form', async () => {
    await openJapan();
    await press(/Newer/);

    expect(screen).toHavePathname('/entry');
    expect(screen.getByRole('radio', { name: 'Savings' })).toBeSelected();
    expect(screen.getByRole('radio', { name: 'Japan trip' })).toBeSelected();
  });

  it('Pocket view: an empty pocket says "No savings or spending yet."', async () => {
    await startApp({ today: TODAY, entries: [salary], pockets: [{ name: 'Car' }] });
    await showPocket('Car');

    expect(screen.getByText('No savings or spending yet.')).toBeOnTheScreen();
  });

  it('Edit: the form has no starting amount field; saving changes the name and keeps the balance', async () => {
    await openJapan();
    await press('Edit Japan trip');

    expect(screen).toHavePathname('/pocket-edit');
    expect(headerTitles().at(-1)).toBe('Edit pocket');
    expect(screen.getByLabelText('Name')).toHaveDisplayValue('Japan trip');
    expect(screen.queryByText(START)).not.toBeOnTheScreen();
    expect(screen.queryByLabelText('Amount')).not.toBeOnTheScreen();
    expect(screen.queryByText(/Money already in it/)).not.toBeOnTheScreen();

    await type('Name', 'Tokyo');
    await press('Save changes');

    expect(screen).toHavePathname('/');
    expect(screen.getByRole('button', { name: 'Space: Tokyo, change' })).toBeOnTheScreen();
    await expectBalance('1 800,00 €');
    await pocketRow('Tokyo', '1 800,00 €');
    expect(await pocketListed('Japan trip')).toBe(false);
    expect((await pocketsInDb())[0]).toEqual({ name: 'Tokyo', starting_cents: 150000 });
  });

  it('New pocket: the starting amount is labelled "Money already in it (optional)" with its helper', async () => {
    await startApp({ today: TODAY, entries: [salary] });
    await openSpaces();
    await press(/New pocket$/);

    expect(screen.getByText(START)).toBeOnTheScreen();
    expect(screen.getByLabelText('Amount')).toBeOnTheScreen();
    expect(screen.getByText("Can't be changed later. Not counted as this month's savings.")).toBeOnTheScreen();
  });

  it('Delete an empty pocket: after confirming it is gone and home shows Main', async () => {
    await startApp({ today: TODAY, entries: [salary], pockets: [{ name: 'Car' }, { name: 'Boat' }] });
    await showPocket('Car');
    await press('Edit Car');
    await press('Delete pocket');

    expectDialog('Delete Car?');
    expect(screen.getByText("This can't be undone.")).toBeOnTheScreen();
    await answerDialog('Delete');

    expect(screen).toHavePathname('/');
    expect(screen.getByRole('button', { name: 'Space: Main, change' })).toBeOnTheScreen();
    expect(screen.getByLabelText(/^Available: /)).toBeOnTheScreen();
    expect(await pocketListed('Car')).toBe(false);
    await pocketRow('Boat', '0,00 €');
    expect(await pocketsInDb()).toEqual([{ name: 'Boat', starting_cents: 0 }]);
  });

  it('Delete an empty pocket: cancelling the dialog keeps it', async () => {
    await startApp({ today: TODAY, entries: [salary], pockets: [{ name: 'Car' }] });
    await showPocket('Car');
    await press('Edit Car');
    await press('Delete pocket');
    await answerDialog('Cancel');

    expectNoDialog();
    expect(await pocketsInDb()).toEqual([{ name: 'Car', starting_cents: 0 }]);
  });

  it('Cannot delete with savings: no delete button, the text explains and renaming is still possible', async () => {
    await openJapan();
    await press('Edit Japan trip');

    expect(screen.queryByRole('button', { name: 'Delete pocket' })).not.toBeOnTheScreen();
    expect(screen.getByText("A pocket with savings, spending or moves can't be deleted. You can rename it.")).toBeOnTheScreen();
    await type('Name', 'Tokyo');
    await press('Save changes');
    expect(screen.getByRole('button', { name: 'Space: Tokyo, change' })).toBeOnTheScreen();
  });

  it('A new pocket form has no delete button', async () => {
    await startApp({ today: TODAY, entries: [salary] });
    await openSpaces();
    await press(/New pocket$/);
    expect(screen.queryByRole('button', { name: 'Delete pocket' })).not.toBeOnTheScreen();
  });

});

describe('My savings so far move into pockets', () => {
  const V8_DATA = `
    INSERT INTO plan_version VALUES ('2026-07', 20);
    INSERT INTO entry (date, kind, amount_cents, note, category) VALUES ('2026-11-01', 'income', 400000, 'Pay', 'salary');
    INSERT INTO entry (date, kind, amount_cents, note, category) VALUES ('2026-10-04', 'savings', 30000, 'Flights', 'travel');
    INSERT INTO entry (date, kind, amount_cents, note, category) VALUES ('2026-11-02', 'savings', 10000, '', 'emergency_fund');
    INSERT INTO entry (date, kind, amount_cents, note, category) VALUES ('2026-11-03', 'savings', 5000, 'Hotel', 'travel');
    INSERT INTO entry (date, kind, amount_cents, note, category) VALUES ('2026-11-05', 'expense', 1250, 'Cinema', 'leisure');
    INSERT INTO recurring (kind, category, amount_cents, note, active, last_month) VALUES ('savings', 'investments', 20000, 'Fund', 1, '2026-11');
  `;

  it('Update: Emergency fund, Investments and Travel are listed in that order with every saving of the old category and no starting amount', async () => {
    await startAppOnReleasedVersion(TODAY, 8, V8_DATA);

    const listed = await pocketsListed();
    expect(listed.map((row) => row.split(',')[0])).toEqual(['Emergency fund', 'Investments', 'Travel']);
    await pocketRow('Emergency fund', '100,00 €');
    await pocketRow('Investments', '0,00 €');
    await pocketRow('Travel', '350,00 €');
    await openSpaces();
    expect(totalInPockets()).toHaveTextContent(/450,00.€$/);
    expect(await pocketsInDb()).toEqual([
      { name: 'Emergency fund', starting_cents: 0 },
      { name: 'Investments', starting_cents: 0 },
      { name: 'Travel', starting_cents: 0 },
    ]);
  });

  it('Update: the old monthly saving is not recorded next month (030)', async () => {
    await startAppOnReleasedVersion(TODAY, 8, V8_DATA);
    await reopenApp(DEC_4);

    await pocketRow('Investments', '0,00 €');
    await pocketRow('Emergency fund', '100,00 €');
  });

  it('Unused categories: Goal and Other become no pocket', async () => {
    await startAppOnReleasedVersion(TODAY, 8, V8_DATA);

    expect(await pocketListed('Goal')).toBe(false);
    expect(await pocketListed('Other')).toBe(false);
  });

  it('Nothing changes elsewhere: entries keep date, amount and note, and the month figures stay the same', async () => {
    await startAppOnReleasedVersion(TODAY, 8, V8_DATA);

    // 3 837,50 of November's own figures minus the 300,00 saved in October, carried in (035).
    await expectAvailable('3 537,50 €');
    expect(tile('Income').getByText(exactText('4 000 €'))).toBeOnTheScreen();
    expect(tile('Spent').getByText(exactText('12,50 €'))).toBeOnTheScreen();
    expect(savingsBlock().getByText(savedPart('150 €'))).toBeOnTheScreen();
    expect(savingsBlock().getByText(partialText('of 800 €'))).toBeOnTheScreen();
    expect(screen.getByText('Hotel')).toBeOnTheScreen();
    expect(screen.getByText('Cinema')).toBeOnTheScreen();
    // The saving with no note is titled with its new pocket.
    expect(screen.getByText('Emergency fund')).toBeOnTheScreen();
  });
});

describe('Edge cases', () => {
  it('Trends: with Savings selected there is the chart and goals, but no category list', async () => {
    await startApp({
      today: TODAY,
      plans: [[25, '2026-01']],
      entries: [salary, { date: '2026-11-03', kind: 'savings', amountCents: 10000, note: 'x' }],
    });
    await press(/^See trends/);
    await choose('Saved');

    expect(screen.queryByText('By category')).not.toBeOnTheScreen();
    expect(screen.getByText(partialText('100,00 €'))).toBeOnTheScreen();
  });

  it('Unreadable data: a saving with no pocket shows "Some of your data could not be read" on home', async () => {
    await startApp({
      today: TODAY,
      entries: [salary],
      pockets: [{ name: 'Car' }],
      raw: [
        ...RELAX_TABLES,
        "INSERT INTO entry (date, kind, amount_cents, note, category) VALUES ('2026-11-03', 'savings', 100, 'orphan', 'other')",
      ],
    });

    expect(screen.getByText(/some of your data could not be read/i)).toBeOnTheScreen();
  });
});


describe('Spending from a pocket', () => {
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

    it('In and out: no Overview or tiles: the title row ends with the pill "Spent, 115,00 €" and the list has savings and expenses together, newest first', async () => {
      await startApp(withSpending);
      await showPocket('Japan trip');

      expect(screen.queryByRole('button', { name: 'Saved' })).not.toBeOnTheScreen();
      expect(screen.queryByText('Overview')).not.toBeOnTheScreen();
      expect(screen.getByRole('button', { name: exactText('Spent, 115,00 €') })).toBeOnTheScreen();
      const notes = screen.getAllByText(/^(Bonus|Dinner|Train|Snack)$/).map((n) => n.props.children);
      expect(notes).toEqual(['Snack', 'Train', 'Dinner', 'Bonus']);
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
});
