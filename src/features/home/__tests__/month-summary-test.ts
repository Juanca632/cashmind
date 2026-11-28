import { monthFigures, monthSummary } from '../month-summary';

const totals = (income: number, savings: number, expense: number) => ({ income, savings, expense });

describe('Available is the money not yet spent or saved (034 Story 1)', () => {
  it('Nothing saved: 20 % plan and 2000,00 € of income show 2000,00 € available; the 400,00 € goal is not taken out', () => {
    expect(monthSummary(totals(200000, 0, 0), 20)).toEqual({
      income: 200000,
      saved: 0,
      spent: 0,
      goal: 40000,
      carried: 0,
      available: 200000,
    });
  });

  it('Round saving: 1300,00 € saved and 500,00 € spent of 6625,00 € income leave 4825,00 €', () => {
    expect(monthSummary(totals(662500, 130000, 50000), 20).available).toBe(482500);
    expect(monthSummary(totals(662500, 130000, 50000), 20).goal).toBe(132500);
  });

  it('Saved above the goal: 600,00 € saved and 900,00 € spent of 2000,00 € leave 500,00 €', () => {
    expect(monthSummary(totals(200000, 60000, 90000), 20).available).toBe(50000);
  });

  it('Saved below the goal: the goal is not held back', () => {
    expect(monthSummary(totals(200000, 15000, 90000), 20).available).toBe(95000);
  });

  it('Negative: 1000,00 € income, 300,00 € saved and 900,00 € spent leave -200,00 €', () => {
    expect(monthSummary(totals(100000, 30000, 90000), 20).available).toBe(-20000);
  });

  it('Saving exactly the goal makes no difference to the rule', () => {
    expect(monthSummary(totals(200000, 40000, 90000), 20).available).toBe(70000);
  });

  it('With no income and some spending, available is negative', () => {
    expect(monthSummary(totals(0, 0, 2500), 20)).toMatchObject({ goal: 0, available: -2500 });
  });

  it('Changing the plan percentage changes only the goal, never Available', () => {
    const at20 = monthSummary(totals(200000, 15000, 90000), 20);
    const at30 = monthSummary(totals(200000, 15000, 90000), 30);
    expect(at20.available).toBe(at30.available);
    expect(at20.goal).toBe(40000);
    expect(at30.goal).toBe(60000);
  });

  it('With 0 % there is no goal and available is income minus expenses minus savings', () => {
    expect(monthSummary(totals(200000, 10000, 50000), 0)).toMatchObject({ goal: 0, available: 140000 });
  });

  it('The goal follows the income and rounds down to the cent', () => {
    expect(monthSummary(totals(250000, 0, 0), 20).goal).toBe(50000);
    expect(monthSummary(totals(80000, 0, 0), 30).goal).toBe(24000);
    expect(monthSummary(totals(100001, 0, 0), 20).goal).toBe(20000);
  });
});

describe('Old moves into Main (034 Story 1 scenario 5)', () => {
  it('a stored move of 50,00 € into Main adds 50,00 € to Available', () => {
    expect(monthSummary(totals(200000, 0, 90000), 20, 5000).available).toBe(115000);
  });

  it('income 2 000,00, spent 1 800,00: 200,00 available, and 500,00 after 300,00 moved in', () => {
    expect(monthSummary(totals(200000, 0, 180000), 0).available).toBe(20000);
    expect(monthSummary(totals(200000, 0, 180000), 0, 30000).available).toBe(50000);
  });

  it('available = income + moved in - expenses - savings, whatever the goal', () => {
    expect(monthSummary(totals(200000, 15000, 90000), 20, 10000).available).toBe(200000 + 10000 - 90000 - 15000);
    expect(monthSummary(totals(200000, 60000, 90000), 20, 10000).available).toBe(200000 + 10000 - 90000 - 60000);
  });

  it('it is not income, not savings: income, saved, spent and goal are the same with or without it', () => {
    expect(monthSummary(totals(200000, 15000, 90000), 20, 25000)).toMatchObject({ income: 200000, saved: 15000, spent: 90000, goal: 40000 });
  });

  it('omitting it is the same as 0', () => {
    expect(monthSummary(totals(200000, 15000, 90000), 20)).toEqual(monthSummary(totals(200000, 15000, 90000), 20, 0));
  });
});

describe('Pesos never show cents: available (032, 034)', () => {
  it('income $ 1.234.567, spent $ 100.000, 20 %: goal $ 246.913 and available $ 1.134.567', () => {
    const summary = monthSummary(totals(123456700, 0, 10000000), 20, 0, 100);
    expect(summary.goal).toBe(24691300);
    expect(summary.available).toBe(113456700);
  });

  it('without a unit the goal keeps its cents', () => {
    const summary = monthSummary(totals(123456700, 0, 10000000), 20);
    expect(summary.goal).toBe(24691340);
    expect(summary.available).toBe(113456700);
  });

  it('monthFigures passes the unit on', () => {
    const entries = [
      { kind: 'income', amountCents: 123456700, pocketId: null },
      { kind: 'expense', amountCents: 10000000, pocketId: null },
    ] as const;
    expect(monthFigures(entries, [], 20, '2026-11', 100).goal).toBe(24691300);
    expect(monthFigures(entries, [], 20, '2026-11', 100).available).toBe(113456700);
    expect(monthFigures(entries, [], 20, '2026-11').goal).toBe(24691340);
  });
});
