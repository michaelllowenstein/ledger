import { loan, mortgage, investment, savingsGoal, retirement, debtPayoff, cashFlow, months } from './finance.mjs';

const field = (key, label, value, min, max, unit) => ({key, label, value, min, max, unit});
const amount = (key, label, value, min = 0) => field(key, label, value, min, 1e12, 'currency');
const rate = (key, label, value, min = 0) => field(key, label, value, min, 100, '%');
const years = value => field('years', 'Term', value, 0.08, 100, 'years');
const apr = value => rate('apr', 'Annual interest rate', value);
const extra = amount('extra', 'Extra monthly payment', 0);
const initial = amount('initial', 'Starting balance', 10000);
const contribution = amount('contribution', 'Monthly contribution', 500);
const growthRate = rate('rate', 'Effective annual return', 7, -50);
const inflation = rate('inflation', 'Annual inflation', 2.5, -10);

export const calculators = [
  {id: 'loan', title: 'Loan', group: 'Borrowing', calculate: loan,
    description: 'Estimate payments and see how extra payments change your payoff date.',
    note: 'Fixed rate divided by 12, monthly payments, and no origination fees. Extra payments reduce principal immediately. The final payment may be smaller.',
    fields: [amount('principal', 'Loan amount', 35000, 0.01), apr(6.5), years(5), extra]},
  {id: 'mortgage', title: 'Mortgage', group: 'Borrowing', calculate: mortgage,
    description: 'Estimate your monthly housing outlay over a fixed-rate mortgage.',
    note: 'Uses the annual rate divided by 12. Taxes, insurance and association fees stay constant. Closing costs and separate mortgage insurance are excluded unless you include them in your inputs where applicable.',
    fields: [amount('price', 'Purchase price', 500000, 0.01), amount('down', 'Down payment', 100000),
      apr(5), years(25), extra, amount('tax', 'Annual property tax', 3600),
      amount('insurance', 'Annual insurance', 1200), amount('hoa', 'Monthly association fees', 0)]},
  {id: 'debt', title: 'Debt payoff', group: 'Borrowing', calculate: debtPayoff,
    description: 'Find the payoff date for a balance with a fixed monthly payment.',
    note: 'Uses a fixed annual rate divided by 12. Assumes no new charges, fees or rate changes.',
    fields: [amount('balance', 'Current balance', 8000, 0.01), apr(19.99),
      amount('payment', 'Monthly payment', 300), extra]},
  {id: 'investment', title: 'Investment growth', group: 'Planning', calculate: investment,
    description: 'Project compound growth and see how inflation affects purchasing power.',
    note: 'Effective annual return and inflation are converted to monthly rates. Contributions arrive at month end. Returns are constant and exclude tax and fees.',
    fields: [initial, contribution, growthRate, years(20), inflation]},
  {id: 'goal', title: 'Savings goal', group: 'Planning', calculate: savingsGoal,
    description: 'Work out the monthly deposit needed to reach a future balance.',
    note: 'The goal is a future amount. Deposits arrive at month end. Return is constant and excludes tax and fees.',
    fields: [amount('goal', 'Target balance', 50000, 0.01), initial, growthRate, years(5)]},
  {id: 'retirement', title: 'Retirement', group: 'Planning', calculate: retirement,
    description: 'Compare projected savings with a target based on your desired retirement income.',
    note: 'Target equals annual income divided by the withdrawal rate. Income and target use today’s purchasing power. Contributions grow once per year. The model assumes constant returns and does not simulate retirement drawdown, taxes or fees.',
    fields: [initial, contribution, growthRate, {...years(30), label: 'Years until retirement'}, inflation,
      rate('growth', 'Annual contribution increase', 2, -50), amount('income', 'Target annual income in today’s money', 60000, 0.01),
      field('withdrawal', 'Initial withdrawal rate', 4, 0.1, 100, '%')]},
  {id: 'cash-flow', title: 'NPV & IRR', group: 'Analysis', calculate: cashFlow,
    description: 'Evaluate a series of annual cash flows starting with year zero.',
    note: 'Enter one amount per line. Year zero is immediate. IRR is shown for a single sign change when the root falls within the supported search range (approximately −100% to 1,000,000%).',
    fields: [rate('discount', 'Annual discount rate', 8, -50),
      {key: 'flows', label: 'Annual cash flows', value: '-10000\n3500\n4000\n4500', type: 'flows'}]}
];

export function parseInputs(fields, values) {
  return Object.fromEntries(fields.map(spec => {
    const raw = String(values[spec.key] ?? '').trim();
    if (spec.type === 'flows') {
      const lines = raw.split(/\r?\n/);
      if (lines.length < 2 || lines.length > 101 || lines.some(line =>
        !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(line.trim()) || Math.abs(Number(line)) > 1e12)) {
        throw new Error('Enter 2 to 101 cash flows, one signed amount per line, without currency symbols or separators.');
      }
      return [spec.key, lines.map(Number)];
    }
    const value = Number(raw);
    if (!raw || !Number.isFinite(value) || value < spec.min || value > spec.max ||
      (spec.key === 'years' && months(value) < 1)) {
      throw new Error(spec.key === 'years' ? 'Enter a term from 0.08 to 100 years.' :
        `Enter a value from ${spec.min} to ${spec.max} for ${spec.label.toLowerCase()}.`);
    }
    return [spec.key, value];
  }));
}
