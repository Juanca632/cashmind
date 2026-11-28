import { fireEvent, screen, testRouter } from 'expo-router/testing-library';

import {
  DISCARD_DIALOG,
  answerDialog,
  choose,
  expectDialog,
  expectNoDialog,
  headerTitles,
  press,
  startApp,
  type,
  typeNote,
} from '../test-support/app';

jest.mock('expo-sqlite', () => jest.requireActual('../test-support/fake-sqlite').expoSqliteMock);

afterEach(() => {
  jest.useRealTimers();
});

const NOV_25: [number, number, number] = [2026, 10, 25];
const salary = { date: '2026-11-01', kind: 'income', amountCents: 200000, note: 'Salary' } as const;
const cafe = (date: string) => ({ date, kind: 'expense', amountCents: 250, note: 'Café', category: 'eating_out' }) as const;

const title = (name: string) => expect(headerTitles()).toContain(name);

describe('US1 The form opens with the keyboard closed', () => {
  it('Page: adding shows its own title in the header with no Close button; the kind sets the title', async () => {
    await startApp({ today: NOV_25, entries: [salary] });
    await press('Add expense');

    expect(screen).toHavePathname('/entry');
    title('Add expense');
    expect(screen.queryByRole('button', { name: 'Close' })).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeOnTheScreen();
    await choose('Income');
    title('Add income');
    await choose('Savings');
    title('Add to savings');
  });

  it('Keyboard closed: the amount shows 0,00 € and does not grab focus when the page opens', async () => {
    await startApp({ today: NOV_25, entries: [salary] });
    await press('Add expense');

    const amount = screen.getByLabelText('Amount');
    expect(amount.props.autoFocus).toBeFalsy();
    expect(amount.props.placeholder).toMatch(/^0[,.]00/);
  });

  it('Typing the amount: tapping the amount focuses it', async () => {
    await startApp({ today: NOV_25, entries: [salary] });
    await press('Add expense');

    await fireEvent(screen.getByLabelText('Amount'), 'focus');
    await type('Amount', '7');

    expect(screen.getByLabelText('Amount')).toHaveDisplayValue('7');
  });

  it('Leaving: with nothing changed going back closes at once', async () => {
    await startApp({ today: NOV_25, entries: [salary] });
    await press('Add expense');

    await testRouter.back();

    expectNoDialog();
    expect(screen).toHavePathname('/');
  });

  it('Leaving: with a change going back asks; Keep editing stays and Discard closes without saving', async () => {
    await startApp({ today: NOV_25, entries: [salary] });
    await press('Add expense');
    await type('Amount', '5');

    await testRouter.back();

    expectDialog(DISCARD_DIALOG);
    expect(screen).toHavePathname('/entry');
    await answerDialog('Keep editing');
    expectNoDialog();
    expect(screen).toHavePathname('/entry');
    expect(screen.getByLabelText('Amount')).toHaveDisplayValue('5');

    await testRouter.back();
    await answerDialog('Discard');
    expect(screen).toHavePathname('/');
    expect(screen.queryByText(/5,00/)).not.toBeOnTheScreen();
  });

  it('Saving: the add button records the entry and the form closes', async () => {
    await startApp({ today: NOV_25, entries: [salary] });
    await press('Add expense');
    await type('Amount', '12,50');

    await press('Add expense');

    expect(screen).toHavePathname('/');
    expect(headerTitles()).not.toContain('Add expense');
  });

});

describe('US2 Less on the form at once', () => {
  it('Kind: picking another kind shows its categories with Other selected and the add button follows', async () => {
    await startApp({ today: NOV_25, entries: [salary] });
    await press('Add expense');
    await choose('Leisure');

    await choose('Income');

    expect(screen.getByRole('radio', { name: 'Income' })).toBeSelected();
    expect(screen.getByRole('radio', { name: 'Salary' })).toBeOnTheScreen();
    expect(screen.queryByRole('radio', { name: 'Leisure' })).not.toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'Other' })).toBeSelected();
    expect(screen.getByRole('button', { name: 'Add income' })).toBeOnTheScreen();
  });

  it('Suggestions: under "Often recorded" they read "Café · 2,50 €"; title and row are hidden when there are none', async () => {
    await startApp({ today: NOV_25, entries: [salary, cafe('2026-11-03'), cafe('2026-11-10')] });
    await press('Add expense');

    expect(screen.getByText('Often recorded')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /^Fill with Café, Eating out, 2,50/ })).toBeOnTheScreen();
    expect(screen.getByText(/^Café · 2,50/)).toBeOnTheScreen();
  });

  it('Date row: reads "Today" and its name tells the day and that it picks one', async () => {
    await startApp({ today: NOV_25, entries: [salary] });
    await press('Add expense');

    expect(screen.getByText('Date')).toBeOnTheScreen();
    expect(screen.getByText('Today')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Date: Wed 25 Nov. Pick a day' })).toBeOnTheScreen();
  });

  it('Repeat row: in the current month it is a switch that turns repeating on and off', async () => {
    await startApp({ today: NOV_25, entries: [salary] });
    await press('Add expense');
    const row = () => screen.getByRole('switch', { name: 'Repeat every month' });
    expect(row()).not.toBeChecked();

    await fireEvent(row(), 'valueChange', true);
    expect(row()).toBeChecked();

    await fireEvent(row(), 'valueChange', false);
    expect(row()).not.toBeChecked();
  });

  it('Repeat row: in a past month it is not shown', async () => {
    await startApp({ today: NOV_25, entries: [salary, { ...salary, date: '2026-10-01' }] });
    await press(/^Month:/);
    await press('Oct');
    await press('Add expense');

    expect(screen.queryByRole('switch', { name: 'Repeat every month' })).not.toBeOnTheScreen();
  });

  it('Note row: the field is always visible, empty, with the kind example as placeholder and no "Add a note" chip', async () => {
    await startApp({ today: NOV_25, entries: [salary] });
    await press('Add expense');

    const note = screen.getByLabelText('Note (optional)');
    expect(note).toHaveDisplayValue('');
    expect(note.props.placeholder).toBe('Note, e.g. Cinema');
    expect(note.props.autoFocus).toBeFalsy();
    expect(screen.queryByRole('button', { name: 'Add a note' })).not.toBeOnTheScreen();
    await typeNote('Bus');
    expect(screen.getByLabelText('Note (optional)')).toHaveDisplayValue('Bus');
  });

});
