import { fireEvent, screen, testRouter } from 'expo-router/testing-library';

import { answerDialog, choose, expectDialog, press, startApp, type, typeNote } from '../test-support/app';
import { seedDevice } from '../test-support/fake-sqlite';

jest.mock('expo-sqlite', () => jest.requireActual('../test-support/fake-sqlite').expoSqliteMock);

afterEach(() => jest.useRealTimers());

const NOV_20: [number, number, number] = [2026, 10, 20];

const cafe = (date: string) => ({ date, kind: 'expense', amountCents: 250, note: 'Café', category: 'eating_out' }) as const;
const CAFES = [cafe('2026-11-03'), cafe('2026-11-10'), cafe('2026-11-18')];
const FILL_CAFE = 'Fill with Café, Eating out, 2,50 €';

const suggestion = (name: string | RegExp) => screen.queryByRole('button', { name });
const fillButtons = () => screen.queryAllByRole('button', { name: /^Fill with / });
const savedEntries = async () => {
  let rows: any[] = [];
  await seedDevice(async (db) => {
    rows = await db.getAllAsync('SELECT date, kind, category, amount_cents, note, recurring_id FROM entry ORDER BY id');
  });
  return rows;
};
const amountField = () => screen.getByLabelText('Amount');
const noteField = () => screen.getByLabelText('Note (optional)');

describe('US1 Fill a new expense from one I often record', () => {
  it('Shown: with Café 2,50 € on 3, 10 and 18 November, adding an expense shows "Often recorded" with the suggestion', async () => {
    await startApp({ today: NOV_20, entries: CAFES });
    await press('Add expense');

    expect(screen.getByText('Often recorded')).toBeOnTheScreen();
    expect(suggestion(FILL_CAFE)).toBeOnTheScreen();
    expect(screen.getByText(/Café · 2,50/)).toBeOnTheScreen();
  });

  it('Fill: tapping it sets amount, category and note; kind, date and the repeat switch keep their values', async () => {
    await startApp({ today: NOV_20, entries: CAFES });
    await press('Add expense');
    expect(screen.getByRole('button', { name: /^Date: Fri 20 Nov/ })).toBeOnTheScreen();
    await type('Amount', '99');
    await choose('Transport');
    await typeNote('Bus');
    await press(FILL_CAFE);

    expect(amountField().props.value).toMatch(/^2[,.]50$/);
    expect(screen.getByRole('radio', { name: 'Eating out' })).toBeSelected();
    expect(noteField().props.value).toBe('Café');
    expect(screen.getByRole('radio', { name: 'Expense' })).toBeSelected();
    expect(screen.getByRole('button', { name: /^Date: Fri 20 Nov/ })).toBeOnTheScreen();
    expect(screen.getByRole('switch', { name: 'Repeat every month' })).not.toBeChecked();
  });

  it('Nothing saved by the tap: nothing is recorded until the add button, then an ordinary expense with the form date', async () => {
    await startApp({ today: NOV_20, entries: CAFES });
    await press('Add expense');
    await press(FILL_CAFE);
    expect(await savedEntries()).toHaveLength(3);
    expect(screen).toHavePathname('/entry');

    await press('Add expense');
    const rows = await savedEntries();
    expect(rows).toHaveLength(4);
    expect(rows[3]).toMatchObject({ date: '2026-11-20', kind: 'expense', category: 'eating_out', amount_cents: 250, note: 'Café', recurring_id: null });
    expect(screen).toHavePathname('/');
  });

  it('Still editable: changing the amount to 3,00 after the fill records 3,00 €', async () => {
    await startApp({ today: NOV_20, entries: CAFES });
    await press('Add expense');
    await press(FILL_CAFE);
    await type('Amount', '3,00');
    await press('Add expense');

    const rows = await savedEntries();
    expect(rows[3]).toMatchObject({ amount_cents: 300, category: 'eating_out', note: 'Café' });
  });

  it('Leaving: after a fill, going back asks before discarding, and discarding records nothing', async () => {
    await startApp({ today: NOV_20, entries: CAFES });
    await press('Add expense');
    await press(FILL_CAFE);
    await testRouter.back();

    expectDialog('Discard changes?');
    await answerDialog('Discard');
    expect(screen).toHavePathname('/');
    expect(await savedEntries()).toHaveLength(3);
  });

  it('Past month: adding an expense in October from the month view shows the same suggestions and keeps the October date', async () => {
    await startApp({ today: NOV_20, entries: CAFES });
    await press(/^Month:/);
    await press('Oct');
    await press('Add expense');
    expect(suggestion(FILL_CAFE)).toBeOnTheScreen();
    await press(FILL_CAFE);
    await press('Add expense');

    const rows = await savedEntries();
    expect(rows).toHaveLength(4);
    expect(rows[3].date).toMatch(/^2026-10-/);
    expect(rows[3]).toMatchObject({ amount_cents: 250, note: 'Café' });
  });
});

describe('US2 Which suggestions show (form)', () => {
  it('Expenses only: income and savings entries are not suggested, and switching kind hides and restores the row', async () => {
    const income = (date: string) => ({ date, kind: 'income', amountCents: 5000, note: 'Gift', category: 'other' }) as const;
    await startApp({ today: NOV_20, entries: [...CAFES, income('2026-11-02'), income('2026-11-03')] });
    await press('Add expense');
    expect(fillButtons()).toHaveLength(1);

    await choose('Income');
    expect(fillButtons()).toHaveLength(0);
    expect(screen.queryByText('Often recorded')).not.toBeOnTheScreen();
    await choose('Savings');
    expect(fillButtons()).toHaveLength(0);
    expect(screen.queryByText('Often recorded')).not.toBeOnTheScreen();
    await choose('Expense');
    expect(screen.getByText('Often recorded')).toBeOnTheScreen();
    expect(fillButtons()).toHaveLength(1);
    expect(suggestion(FILL_CAFE)).toBeOnTheScreen();
  });

  it('Nothing to suggest: with no repeated expense the row and its title are not shown', async () => {
    await startApp({ today: NOV_20, entries: [cafe('2026-11-03')] });
    await press('Add expense');

    expect(fillButtons()).toHaveLength(0);
    expect(fillButtons()).toHaveLength(0);
    expect(screen.queryByText('Often recorded')).not.toBeOnTheScreen();
  });

  it('Editing: opening an existing entry shows no suggestions', async () => {
    await startApp({ today: NOV_20, entries: CAFES });
    await fireEvent.press(screen.getAllByRole('button', { name: /Café/ })[0]);

    expect(screen.getByRole('button', { name: 'Save changes' })).toBeOnTheScreen();
    expect(fillButtons()).toHaveLength(0);
    expect(fillButtons()).toHaveLength(0);
    expect(screen.queryByText('Often recorded')).not.toBeOnTheScreen();
  });
});
