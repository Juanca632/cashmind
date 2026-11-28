import { carriedInto, monthFigures, spendingPace } from '../month-summary';

const inc = (date: string, amountCents: number) => ({ kind: 'income' as const, amountCents, pocketId: null, date });
const exp = (date: string, amountCents: number, pocketId: number | null = null) => ({ kind: 'expense' as const, amountCents, pocketId, date });
const sav = (date: string, amountCents: number) => ({ kind: 'savings' as const, amountCents, pocketId: null, date });

describe('What is left carries into the next month (035 Story 1)', () => {
  it('Carry: November with 2000 income, 1500 spent, 200 saved carries 300,00 \u20ac into December', () => {
    const november = [inc('2026-11-01', 200000), exp('2026-11-10', 150000), sav('2026-11-12', 20000)];
    expect(carriedInto(november, [], '2026-12')).toBe(30000);
  });

  it('Carry: December shows 2000,00 \u20ac available (300 + 2100 - 400)', () => {
    const december = [inc('2026-12-01', 210000), exp('2026-12-03', 40000)];
    expect(monthFigures(december, [], 20, '2026-12', 1, 30000).available).toBe(200000);
    expect(monthFigures(december, [], 20, '2026-12', 1, 30000).carried).toBe(30000);
  });

  it('Goal from new income only: the 20 % goal is 420,00 \u20ac, the carried 300,00 \u20ac is not counted', () => {
    const december = [inc('2026-12-01', 210000), exp('2026-12-03', 40000)];
    expect(monthFigures(december, [], 20, '2026-12', 1, 30000).goal).toBe(42000);
  });

  it('Negative carries too: -100,00 \u20ac and 1000,00 \u20ac income show 900,00 \u20ac', () => {
    const november = [inc('2026-11-01', 100000), exp('2026-11-05', 110000)];
    expect(carriedInto(november, [], '2026-12')).toBe(-10000);
    expect(monthFigures([inc('2026-12-01', 100000)], [], 20, '2026-12', 1, -10000).available).toBe(90000);
  });

  it('Over many months: 50 + 20 - 10 = 60,00 \u20ac before December own entries', () => {
    const history = [
      inc('2026-09-01', 100000), exp('2026-09-02', 95000),
      inc('2026-10-01', 100000), exp('2026-10-02', 88000), sav('2026-10-03', 10000),
      inc('2026-11-01', 100000), exp('2026-11-02', 100500), sav('2026-11-03', 500),
    ];
    expect(carriedInto(history, [], '2026-12')).toBe(6000);
    expect(carriedInto(history, [], '2026-10')).toBe(5000);
  });

  it('Pocket expenses and old moves: pocket expenses never count, moves into Main dated before carry on', () => {
    const entries = [inc('2026-11-01', 100000), exp('2026-11-02', 30000, 7), exp('2026-11-03', 20000)];
    const moves = [
      { date: '2026-11-15', toPocketId: null, amountCents: 5000 },
      { date: '2026-11-16', toPocketId: 7, amountCents: 9000 },
      { date: '2026-12-02', toPocketId: null, amountCents: 4000 },
    ];
    expect(carriedInto(entries, moves, '2026-12')).toBe(85000);
  });

  it('Nothing recorded carries 0', () => {
    expect(carriedInto([], [], '2026-12')).toBe(0);
  });
});


describe('Carry across the year end and over empty months (035)', () => {
  it('Year end: December 2026 with 1000,00 income and 400,00 spent carries 600,00 into January 2027', () => {
    const december = [inc('2026-12-01', 100000), exp('2026-12-20', 40000)];
    expect(carriedInto(december, [], '2027-01')).toBe(60000);
    expect(monthFigures([inc('2027-01-01', 50000)], [], 20, '2027-01', 1, 60000).available).toBe(110000);
  });

  it('Year end: January 2027 does not carry December 2027 entries and December 2026 is not lost in 2028', () => {
    const entries = [inc('2026-12-01', 100000), exp('2027-12-05', 10000)];
    expect(carriedInto(entries, [], '2027-01')).toBe(100000);
    expect(carriedInto(entries, [], '2028-01')).toBe(90000);
  });

  it('Months with nothing recorded: September leaves 600,00 and the empty October and November still carry it into December', () => {
    const september = [inc('2026-09-01', 100000), exp('2026-09-02', 40000)];
    expect(carriedInto(september, [], '2026-10')).toBe(60000);
    expect(carriedInto(september, [], '2026-11')).toBe(60000);
    expect(carriedInto(september, [], '2026-12')).toBe(60000);
  });

  it('Months with nothing recorded: an overspent month carries its negative amount over empty months too', () => {
    expect(carriedInto([exp('2026-08-10', 25000)], [], '2026-12')).toBe(-25000);
  });
});

describe('The plan never changes what is carried (035)', () => {
  it('Carried and available are the same at 0, 20 and 100 %; only the goal follows the percentage', () => {
    const november = [inc('2026-11-01', 200000), exp('2026-11-10', 150000), sav('2026-11-12', 20000)];
    const carried = carriedInto(november, [], '2026-12');
    const december = [inc('2026-12-01', 210000), exp('2026-12-03', 40000)];
    const at = (percent: number) => monthFigures(december, [], percent, '2026-12', 1, carried);

    expect(carried).toBe(30000);
    expect([at(0).carried, at(20).carried, at(100).carried]).toEqual([30000, 30000, 30000]);
    expect([at(0).available, at(20).available, at(100).available]).toEqual([200000, 200000, 200000]);
    expect([at(0).goal, at(20).goal, at(100).goal]).toEqual([0, 42000, 210000]);
  });
});

describe('The spending pace ends at carried + income + moves into Main - savings (035, 034)', () => {
  const pe = (date: string, kind: 'income' | 'expense' | 'savings', amountCents: number) =>
    ({ date, kind, amountCents, pocketId: null, recurringId: null });
  const entries = [pe('2026-12-01', 'income', 210000), pe('2026-12-03', 'expense', 40000), pe('2026-12-04', 'savings', 20000)];
  const moves = [{ date: '2026-12-02', toPocketId: null, amountCents: 5000 }];
  const today = new Date(2026, 11, 22, 12);

  it('300,00 carried + 2100,00 income + 50,00 moved in - 200,00 saved ends the line at 2250,00', () => {
    const figures = monthFigures(entries, moves, 20, '2026-12', 1, 30000);
    const pace = spendingPace(entries, figures.available + figures.spent, '2026-12', today);

    expect(pace.endCents).toBe(30000 + 210000 + 5000 - 20000);
    expect(pace.endCents).toBe(225000);
  });

  it('without carried, moves or savings it ends at the income', () => {
    const only = [pe('2026-12-01', 'income', 210000)];
    const figures = monthFigures(only, [], 20, '2026-12', 1, 0);

    expect(spendingPace(only, figures.available + figures.spent, '2026-12', today).endCents).toBe(210000);
  });
});
