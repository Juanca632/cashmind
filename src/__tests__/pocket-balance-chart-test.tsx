import { screen, within } from 'expo-router/testing-library';

import {
  exactText,
  expectBalance,
  partialText,
  press,
  showPocket,
  startApp,
  type,
} from '../test-support/app';

jest.mock('expo-sqlite', () => jest.requireActual('../test-support/fake-sqlite').expoSqliteMock);

afterEach(() => jest.useRealTimers());

const TODAY: [number, number, number] = [2026, 10, 25];
const salary = { date: '2026-11-01', kind: 'income', amountCents: 200000, note: 'Pay' } as const;
/** Japan trip is pocket 1 (500,00 € to start), Car pocket 2 (100,00 €). */
const japan = { name: 'Japan trip', startingCents: 50000 };
const car = { name: 'Car', startingCents: 10000 };
const saving = (date: string, amountCents: number, pocketId = 1) => ({ date, kind: 'savings', amountCents, note: 'Put aside', pocketId }) as const;
const expense = (date: string, amountCents: number, pocketId = 1) =>
  ({ date, kind: 'expense', amountCents, note: 'Ticket', category: 'transport', pocketId }) as const;

const chart = () => screen.getByLabelText(/^Balance this month:/);
const label = () => chart().props.accessibilityLabel as string;

describe('See how a pocket moved this month', () => {
  it('Section: "Japan trip" shows "This month" after the round actions, with no Overview, with a sentence and a chart with "1 Nov" and "30 Nov" under it', async () => {
    await startApp({ today: TODAY, pockets: [japan], entries: [salary, saving('2026-11-03', 25000)] });
    await showPocket('Japan trip');

    expect(screen.getByText('This month')).toBeOnTheScreen();
    expect(chart()).toBeOnTheScreen();
    expect(screen.getAllByText(/^(Up .* this month|Down .* this month|No change this month)$/)).toHaveLength(1);
    expect(within(chart()).getByText('1 Nov')).toBeOnTheScreen();
    expect(within(chart()).getByText('30 Nov')).toBeOnTheScreen();
    expect(within(chart()).queryByText(/€/)).not.toBeOnTheScreen();

    const tree = JSON.stringify(screen.toJSON());
    expect(screen.queryByText('Overview')).not.toBeOnTheScreen();
    expect(tree.indexOf('"Move"')).toBeGreaterThan(-1);
    expect(tree.indexOf('"This month"')).toBeGreaterThan(tree.indexOf('"Move"'));
    expect(tree.indexOf('"Activity"')).toBeGreaterThan(tree.indexOf('"This month"'));
  });

  it('Section: Main\'s space has no "This month" card', async () => {
    await startApp({ today: TODAY, pockets: [japan], entries: [salary] });

    expect(screen.queryByText('This month')).not.toBeOnTheScreen();
    expect(screen.queryByLabelText(/^Balance this month:/)).not.toBeOnTheScreen();
  });

  it('Line and sentence: 500,00 € to start, +250,00 € saved, -50,00 € spent, -100,00 € moved to Main, +30,00 € moved in goes from 500,00 € to 630,00 € and says "Up 130,00 € this month"', async () => {
    await startApp({
      today: TODAY,
      pockets: [japan, car],
      entries: [salary, saving('2026-11-03', 25000), expense('2026-11-05', 5000)],
      moves: [
        { date: '2026-11-10', amountCents: 10000, from: 1, to: null },
        { date: '2026-11-12', amountCents: 3000, from: 2, to: 1 },
      ],
    });
    await showPocket('Japan trip');

    expect(screen.getByText(exactText('Up 130,00 € this month'))).toBeOnTheScreen();
    expect(label()).toMatch(partialText('from 500,00 € on the 1st to 630,00 € today'));
  });

});

describe('Journey: the chart follows what the user records', () => {
  it('Saving into the pocket from home raises today\'s value and the sentence', async () => {
    await startApp({ today: TODAY, pockets: [japan], entries: [salary] });
    await showPocket('Japan trip');
    expect(screen.getByText('No change this month')).toBeOnTheScreen();

    await press('Save into');
    await type('Amount', '40');
    await press('Add to savings');

    expect(screen.getByText(exactText('Up 40,00 € this month'))).toBeOnTheScreen();
    expect(label()).toMatch(partialText('to 540,00 € today'));
    await expectBalance('540,00 €');
  });

  it('Moving money out of the pocket to another pocket lowers today\'s value and the sentence says "Down 300,00 € this month"', async () => {
    await startApp({ today: TODAY, pockets: [{ name: 'Emergency fund', startingCents: 100000 }, { name: 'Car' }], entries: [salary] });
    await showPocket('Emergency fund');
    await press('Move');
    await type('Amount', '300');
    await press('Move');

    expect(screen.getByText(exactText('Down 300,00 € this month'))).toBeOnTheScreen();
    expect(label()).toMatch(partialText('from 1 000,00 € on the 1st to 700,00 € today'));
    await expectBalance('700,00 €');
  });
});
