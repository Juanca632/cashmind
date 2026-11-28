import { router } from 'expo-router';
import { act, fireEvent, screen, within } from 'expo-router/testing-library';

import { exactText, partialText, choose, press, record, startApp, headerTitles, type SeedEntry } from '../test-support/app';

jest.mock('expo-sqlite', () => jest.requireActual('../test-support/fake-sqlite').expoSqliteMock);

afterEach(() => jest.useRealTimers());

const NOV_16: [number, number, number] = [2026, 10, 16];
const exp = (date: string, amountCents: number, category: SeedEntry['category'] = 'other'): SeedEntry => ({
  date,
  kind: 'expense',
  amountCents,
  category,
  note: 'x',
});
const inc = (date: string, amountCents: number): SeedEntry => ({ date, kind: 'income', amountCents, category: 'salary', note: 'Pay' });
const sav = (date: string, amountCents: number): SeedEntry => ({ date, kind: 'savings', amountCents, category: 'goal', note: 'Save' });

const SIX: SeedEntry[] = [
  inc('2026-11-01', 300000),
  exp('2026-06-05', 100000),
  exp('2026-07-05', 120000),
  exp('2026-08-05', 140000),
  exp('2026-09-05', 130000),
  exp('2026-10-05', 110000),
  exp('2026-11-05', 50000),
];

async function openTrends() {
  await press(/^See trends/);
}
const bar = (name: RegExp) => screen.getByRole('button', { name });

describe('US1 See the last 6 months of one kind', () => {
  it('Entry point: home shows "See trends ›" in Spending pace and tapping it opens Trends', async () => {
    await startApp({ today: NOV_16, plans: [[20, '2026-01']], entries: SIX });
    expect(screen.getByText('Spending pace')).toBeOnTheScreen();
    await openTrends();
    expect(screen).toHavePathname('/trends');
  });

  it('Entry point: without income there is no Spending pace section and no link', async () => {
    await startApp({ today: NOV_16, entries: [exp('2026-11-03', 1000)] });
    expect(screen.queryByText('See trends ›')).not.toBeOnTheScreen();
  });

  it('Opening state: Spent is selected, six bars June to November, November selected', async () => {
    await startApp({ today: NOV_16, plans: [[20, '2026-01']], entries: SIX });
    await openTrends();
    expect(screen.getByRole('radio', { name: 'Spent' })).toBeSelected();
    for (const m of ['Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov']) expect(screen.getByText(m)).toBeOnTheScreen();
    const bars = ['June', 'July', 'August', 'September', 'October', 'November'].map((m) => bar(new RegExp(`^${m}`)));
    expect(bars[5]).toBeSelected();
    expect(bars[0]).not.toBeSelected();
    expect(screen.getAllByText(/^November/).length).toBeGreaterThan(0);
  });

  it('Big number: November expenses of 1 240,50 € show "November" and "1 240,50 €"', async () => {
    await startApp({ today: NOV_16, entries: [inc('2026-11-01', 300000), exp('2026-11-05', 100000), exp('2026-11-09', 24050)] });
    await openTrends();
    expect(screen.getByText('November 2026')).toBeOnTheScreen();
    expect(screen.getAllByText(exactText('1 240,50 €')).length).toBeGreaterThan(0);
  });

  it('Average: November says "So far, 700,00 € less than your average"', async () => {
    await startApp({ today: NOV_16, plans: [[20, '2026-01']], entries: SIX });
    await openTrends();
    expect(screen.getByText(exactText('So far, 700,00 € less than your average'))).toBeOnTheScreen();
  });

  it('Unfinished month: "so far" shows under the current month only, selected or not', async () => {
    await startApp({ today: NOV_16, plans: [[20, '2026-01']], entries: SIX });
    await openTrends();
    expect(screen.getAllByText('so far')).toHaveLength(1);
    expect(bar(/^November/).props.accessibilityLabel).toMatch(/so far/);
    await fireEvent.press(bar(/^August/));
    expect(bar(/^August/)).toBeSelected();
    expect(screen.getAllByText('so far')).toHaveLength(1);
    expect(bar(/^August/).props.accessibilityLabel).not.toMatch(/so far/);
  });

  it('Past month sentence: tapping August selects it without navigating', async () => {
    await startApp({ today: NOV_16, plans: [[20, '2026-01']], entries: SIX });
    await openTrends();
    await fireEvent.press(bar(/^August/));
    expect(bar(/^August/)).toBeSelected();
    expect(screen).toHavePathname('/trends');
    expect(screen.getAllByText(exactText('1 400,00 €')).length).toBeGreaterThan(0);
    expect(screen.getByText(exactText('200,00 € more than your average'))).toBeOnTheScreen();
  });

  it('Other pills: Saved and Income show their own totals and keep the selected month', async () => {
    await startApp({
      today: NOV_16,
      plans: [[20, '2026-01']],
      entries: [...SIX, sav('2026-08-10', 30000), sav('2026-10-10', 10000), inc('2026-08-01', 250000)],
    });
    await openTrends();
    await fireEvent.press(bar(/^August/));
    await choose('Saved');
    expect(screen.getByRole('radio', { name: 'Saved' })).toBeSelected();
    expect(bar(/^August/)).toBeSelected();
    expect(screen.getAllByText(exactText('300,00 €')).length).toBeGreaterThan(0);
    await choose('Income');
    expect(bar(/^August/)).toBeSelected();
    expect(screen.getAllByText(exactText('2 500,00 €')).length).toBeGreaterThan(0);
  });

  it('Open the month: "Open August ›" opens home on August 2026', async () => {
    await startApp({ today: NOV_16, plans: [[20, '2026-01']], entries: SIX });
    await openTrends();
    await fireEvent.press(bar(/^August/));
    expect(screen.getByText(exactText('Open August ›'))).toBeOnTheScreen();
    await press(/^Open August/);
    expect(screen).toHavePathname('/');
    expect(screen.getByText(/August 2026/)).toBeOnTheScreen();
  });

});

describe('US2 The selected month by category', () => {
  const CATS: SeedEntry[] = [
    inc('2026-11-01', 300000),
    exp('2026-11-02', 65000, 'housing'),
    exp('2026-11-03', 31000, 'groceries'),
    exp('2026-11-04', 18000, 'eating_out'),
    exp('2026-11-05', 10000, 'transport'),
    exp('2026-10-05', 5000, 'leisure'),
  ];

  it('List: "By category" shows the four categories largest first with their amounts', async () => {
    await startApp({ today: NOV_16, entries: CATS });
    await openTrends();
    expect(screen.getByText('By category')).toBeOnTheScreen();
    const order = JSON.stringify(screen.toJSON());
    const at = (t: string) => order.indexOf(`"${t}"`);
    expect(at('Housing')).toBeGreaterThan(-1);
    expect(at('Housing')).toBeLessThan(at('Groceries'));
    expect(at('Groceries')).toBeLessThan(at('Eating out'));
    expect(at('Eating out')).toBeLessThan(at('Transport'));
    for (const a of ['650,00 €', '310,00 €', '180,00 €', '100,00 €']) {
      expect(screen.getAllByText(exactText(a)).length).toBeGreaterThan(0);
    }
  });

  it('Hidden empty: categories without an amount that month are not listed', async () => {
    await startApp({ today: NOV_16, entries: CATS });
    await openTrends();
    expect(screen.queryByText('Leisure')).not.toBeOnTheScreen();
    expect(screen.queryByText('Health')).not.toBeOnTheScreen();
  });

  it('Follows selection: selecting October shows its categories; selecting Income shows income categories', async () => {
    await startApp({ today: NOV_16, entries: CATS });
    await openTrends();
    await fireEvent.press(bar(/^October/));
    expect(screen.getByText('Leisure')).toBeOnTheScreen();
    expect(screen.queryByText('Housing')).not.toBeOnTheScreen();
    await fireEvent.press(bar(/^November/));
    await choose('Income');
    expect(screen.getByText('Salary')).toBeOnTheScreen();
    expect(screen.queryByText('Housing')).not.toBeOnTheScreen();
  });

  it('Empty month: shows 0,00 € and "Nothing recorded this month" instead of the list', async () => {
    await startApp({ today: NOV_16, entries: CATS });
    await openTrends();
    await fireEvent.press(bar(/^June/));
    expect(screen.getAllByText(exactText('0,00 €')).length).toBeGreaterThan(0);
    expect(screen.getByText('Nothing recorded this month')).toBeOnTheScreen();
    expect(screen.getByText('By category')).toBeOnTheScreen();
  });
});

describe('US2 The selected month by category (against usual)', () => {
  // Groceries: Aug 200,00 / Sep 300,00 / Oct 265,00 => usual 255,00; Housing only in November
  const U: SeedEntry[] = [
    inc('2026-11-01', 300000),
    exp('2026-08-05', 20000, 'groceries'),
    exp('2026-09-05', 30000, 'groceries'),
    exp('2026-10-05', 26500, 'groceries'),
    exp('2026-11-05', 31000, 'groceries'),
    exp('2026-11-06', 10000, 'housing'),
  ];
  const row = (name: RegExp) => screen.getByRole('button', { name });

  it('Against usual: a category above its usual says "X more than usual"', async () => {
    await startApp({ today: NOV_16, entries: U });
    await openTrends();
    await fireEvent.press(bar(/^September/));
    expect(screen.getByText(exactText('45,00 € more than usual'))).toBeOnTheScreen();
  });

  it('Against usual: a category below its usual says "X less than usual"', async () => {
    await startApp({ today: NOV_16, entries: U });
    await openTrends();
    await fireEvent.press(bar(/^August/));
    expect(screen.getByText(exactText('55,00 € less than usual'))).toBeOnTheScreen();
  });

  it('Readable: a category row label has its name, amount and the usual sentence', async () => {
    await startApp({ today: NOV_16, entries: U });
    await openTrends();
    const label = row(/^Groceries/).props.accessibilityLabel as string;
    expect(label).toMatch(partialText('Groceries'));
    expect(label).toMatch(partialText('310,00 €'));
    expect(label).toMatch(partialText('So far, 55,00 € more than usual'));
    expect(row(/^Housing/).props.accessibilityLabel).toMatch(partialText('100,00 €'));
  });
});

describe('US3 One category\'s history', () => {
  const G: SeedEntry[] = [
    inc('2026-11-01', 300000),
    exp('2026-11-03', 31000, 'groceries'),
    exp('2026-10-03', 29000, 'groceries'),
    exp('2026-09-03', 27000, 'groceries'),
  ];

  async function openGroceries() {
    await startApp({ today: NOV_16, entries: G });
    await openTrends();
    await press(/Groceries/);
  }

  it('Open: a screen titled "Groceries" shows six bars, November highlighted, and "Usually 280,00 € / month"', async () => {
    await openGroceries();
    expect(screen).toHavePathname('/trend-category');
    expect(headerTitles()).toContain('Groceries');
    for (const m of ['Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov']) expect(screen.getByText(m)).toBeOnTheScreen();
    expect(bar(/^November/)).toBeSelected();
    expect(screen.getByText(partialText('Usually 280,00 € / month'))).toBeOnTheScreen();
  });

  it('Sentence: November 310,00 € against 280,00 € says "So far, 30,00 € more than usual"', async () => {
    await openGroceries();
    expect(screen.getByText(exactText('So far, 30,00 € more than usual'))).toBeOnTheScreen();
  });

  it('Back: Trends shows the same pill and selected month as before', async () => {
    await startApp({ today: NOV_16, entries: [...G, exp('2026-10-04', 1000, 'groceries'), sav('2026-10-05', 5000)] });
    await openTrends();
    await fireEvent.press(bar(/^October/));
    await choose('Saved');
    await choose('Spent');
    await press(/Groceries/);
    await act(async () => router.back());
    expect(screen).toHavePathname('/trends');
    expect(screen.getByRole('radio', { name: 'Spent' })).toBeSelected();
    expect(bar(/^October/)).toBeSelected();
  });
});

describe('US4 Savings goals across months', () => {
  const ENTRIES: SeedEntry[] = [
    ...['06', '07', '08', '09', '10', '11'].map((m) => inc(`2026-${m}-01`, 100000)),
    sav('2026-06-10', 20000),
    sav('2026-08-10', 30000),
    sav('2026-10-10', 20000),
    sav('2026-09-10', 100),
  ];

  it('Count: reached in June, August and October, November not yet, says "Goal reached in 3 of the last 6 months"', async () => {
    await startApp({ today: NOV_16, plans: [[20, '2026-01']], entries: ENTRIES });
    await openTrends();
    await choose('Saved');
    expect(screen.getByText('Goal reached in 3 of the last 6 months')).toBeOnTheScreen();
  });

  it('Goal marks: the key says "Goal" on Saved only', async () => {
    await startApp({ today: NOV_16, plans: [[20, '2026-01']], entries: ENTRIES });
    await openTrends();
    expect(screen.queryByText('Goal')).not.toBeOnTheScreen();
    await choose('Saved');
    expect(screen.getByText('Goal')).toBeOnTheScreen();
    await choose('Income');
    expect(screen.queryByText('Goal')).not.toBeOnTheScreen();
  });

  it('Goal marks: bar labels say the goal and "reached" or "not reached"; no goal, no mention', async () => {
    await startApp({ today: NOV_16, plans: [[20, '2026-01']], entries: ENTRIES });
    await openTrends();
    await choose('Saved');
    expect(bar(/^June/).props.accessibilityLabel).toMatch(/goal 200,00[\s\u00a0\u202f]€, reached/);
    expect(bar(/^September/).props.accessibilityLabel).toMatch(/goal 200,00[\s\u00a0\u202f]€, not reached/);
    expect(bar(/^November/).props.accessibilityLabel).toMatch(/not reached/);
    await choose('Spent');
    expect(bar(/^June/).props.accessibilityLabel).not.toMatch(/goal|reached/);
  });

});

describe('Journey: home to Trends to category and back', () => {
  it('Trends, a category, back, then Open month goes to home on that month', async () => {
    await startApp({
      today: NOV_16,
      entries: [inc('2026-11-01', 300000), exp('2026-10-03', 29000, 'groceries'), exp('2026-11-03', 31000, 'groceries'), exp('2026-09-03', 1000, 'housing')],
    });
    await openTrends();
    await fireEvent.press(bar(/^October/));
    await press(/Groceries/);
    expect(screen).toHavePathname('/trend-category');
    await act(async () => router.back());
    expect(screen).toHavePathname('/trends');
    expect(bar(/^October/)).toBeSelected();
    await press(/^Open October/);
    expect(screen).toHavePathname('/');
    expect(screen.getByText(/October 2026/)).toBeOnTheScreen();
  });
});


describe('Spending pace on home', () => {
  const NOV_14: [number, number, number] = [2026, 10, 14];
  const PLAN_20: [number, string][] = [[20, '2026-01']];

  const salary = { date: '2026-11-01', kind: 'income', amountCents: 200000, note: 'Pay' } as const;
  const expense = (date: string, amountCents: number, note: string) => ({ date, kind: 'expense', amountCents, note }) as const;

  /** Rent 900,00 € as a repeating item already recorded on the 1st (id 1). */
  const rentRaw = (cents = 90000) => [
    `INSERT INTO recurring (id, kind, category, amount_cents, note, active, last_month) VALUES (1, 'expense', 'housing', ${cents}, 'Rent', 1, '2026-11');`,
    `INSERT INTO entry (date, kind, category, amount_cents, note, recurring_id) VALUES ('2026-11-01', 'expense', 'housing', ${cents}, 'Rent', 1);`,
  ];
  const spent = [expense('2026-11-03', 10000, 'Books'), expense('2026-11-10', 24000, 'Shoes')];

  const tile = (name: string) => within(screen.getByRole('button', { name }));
  const chart = () => screen.getByLabelText(/^Spending pace:/);

  describe('US1 See the month\'s spending pace', () => {
    it('Section: with income home shows "Spending pace" below the tiles and above Activity, with a chart and one sentence', async () => {
      await startApp({ today: NOV_14, plans: PLAN_20, entries: [salary, ...spent], raw: rentRaw() });

      expect(screen.getByText('Spending pace')).toBeOnTheScreen();
      expect(chart()).toBeOnTheScreen();
      expect(screen.getAllByText(/ your pace$|^Right on your pace$/)).toHaveLength(1);

      const order = JSON.stringify(screen.toJSON());
      const at = (text: string) => order.indexOf(`"${text}"`);
      expect(at('Overview')).toBeGreaterThan(-1);
      expect(at('Spending pace')).toBeGreaterThan(at('Overview'));
      expect(at('Activity')).toBeGreaterThan(at('Spending pace'));
    });

    it('Spending curve: on 14 November the chart says 1 240,00 € spent so far (900 + 100 + 240) and the pace today is 1 413,33 €', async () => {
      await startApp({ today: NOV_14, plans: PLAN_20, entries: [salary, ...spent], raw: rentRaw() });

      expect(chart().props.accessibilityLabel).toMatch(partialText('1 240,00 € spent so far'));
      expect(chart().props.accessibilityLabel).toMatch(partialText('1 413,33 €'));
    });

    it('Section: the sentence comes before the chart and the spent amount is not repeated in the section', async () => {
      await startApp({ today: NOV_14, plans: PLAN_20, entries: [salary, ...spent], raw: rentRaw() });

      const tree = JSON.stringify(screen.toJSON());
      expect(tree.indexOf('under your pace')).toBeGreaterThan(-1);
      expect(tree.indexOf('under your pace')).toBeLessThan(tree.indexOf('Spending pace: '));
      // The Spent tile shows the total; the section does not repeat it as text.
      expect(tile('Spent').getByText(exactText('1 240 €'))).toBeOnTheScreen();
      expect(screen.queryByText(exactText('1 240,00 €'))).not.toBeOnTheScreen();
      expect(screen.getAllByText(exactText('1 240 €'))).toHaveLength(1);
    });

    it('Past month: the chart shows the whole month with its total and the line\'s end, and nothing else', async () => {
      await startApp({
        today: [2026, 11, 4],
        plans: PLAN_20,
        entries: [salary, ...spent, { ...salary, date: '2026-12-01' }],
        raw: rentRaw(),
      });
      expect(screen.getByText(/ your pace$/)).toBeOnTheScreen();

      await press(/^Month:/);
      await press('Nov');

      expect(chart().props.accessibilityLabel).toMatch(partialText('1 240,00 €'));
      expect(chart().props.accessibilityLabel).toMatch(partialText('goes from 900,00 € to 2 000,00 €'));
      expect(screen.queryByText(/your pace$/)).not.toBeOnTheScreen();
      expect(within(chart()).getByText('30 Nov')).toBeOnTheScreen();
      expect(screen.queryByText(exactText('1 240,00 €'))).not.toBeOnTheScreen();
    });

    it('No income: the section is not shown', async () => {
      await startApp({ today: NOV_14, plans: PLAN_20, entries: [expense('2026-11-03', 10000, 'Books')] });

      expect(screen.queryByText('Spending pace')).not.toBeOnTheScreen();
      expect(screen.queryByLabelText(/^Spending pace:/)).not.toBeOnTheScreen();
      expect(screen.queryByText(/your pace$/)).not.toBeOnTheScreen();
    });

    it('Follows changes: adding an expense updates the sentence when home shows again', async () => {
      await startApp({ today: NOV_14, plans: PLAN_20, entries: [salary, ...spent], raw: rentRaw() });
      expect(screen.getByText(exactText('173,33 € under your pace'))).toBeOnTheScreen();

      await record('Expense', '60', 'Taxi');

      expect(screen.getByText(exactText('113,33 € under your pace'))).toBeOnTheScreen();
      expect(chart().props.accessibilityLabel).toMatch(partialText('1 300,00 € spent so far'));
    });

  });

  describe('US2 Titled sections on home', () => {
    it('Titles: with income the tiles are titled "Overview", the chart "Spending pace" and the list "Activity"', async () => {
      await startApp({ today: NOV_14, plans: PLAN_20, entries: [salary] });

      expect(screen.getByText('Overview')).toBeOnTheScreen();
      expect(screen.getByText('Spending pace')).toBeOnTheScreen();
      expect(screen.getByText('Activity')).toBeOnTheScreen();
    });

    it('No income: neither "Overview" nor "Spending pace" is shown', async () => {
      await startApp({ today: NOV_14, plans: PLAN_20 });

      expect(screen.queryByText('Overview')).not.toBeOnTheScreen();
      expect(screen.queryByText('Spending pace')).not.toBeOnTheScreen();
    });
  });
});
