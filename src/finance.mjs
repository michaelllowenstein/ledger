export const months = years => Math.round(years * 12);
const buildResult = (metrics, columns, rows, series) => ({metrics, columns, rows, series});
const moneyMetric = (label, value) => ({label, value, format: 'money'});
const percent = (label, value) => ({label, value, format: 'percent'});
const number = (label, value) => ({label, value, format: 'number'});
const monthly = apr => apr / 1200;

export function loan({principal, apr, years, extra = 0, fees = 0}) {
  const term = months(years);
  const rate = monthly(apr);
  const payment = rate ? principal * rate / -Math.expm1(-term * Math.log1p(rate)) : principal / term;
  const rows = [];
  let balance = principal;
  let totalInterest = 0;
  for (let month = 1; month <= term && balance > 0; month++) {
    const interest = balance * rate;
    const due = balance + interest;
    const paid = month === term || due - payment - extra < 1e-8 ? due : payment + extra;
    const reduction = paid - interest;
    balance = Math.max(0, due - paid);
    totalInterest += interest;
    rows.push([month, paid + fees, reduction, interest, balance]);
  }
  return buildResult([
    moneyMetric('Regular monthly outlay', payment + extra + fees),
    moneyMetric('Total interest', totalInterest),
    number('Months to payoff', rows.length),
    moneyMetric('Total cash outlay', principal + totalInterest + rows.length * fees),
    moneyMetric('Interest saved', extra ? Math.max(0, payment * term - principal - totalInterest) : 0)
  ], ['Month', 'Outlay', 'Principal', 'Interest', 'Balance'], rows,
  {label: 'Remaining balance', values: [principal, ...rows.map(row => row[4])]});
}

export function mortgage({price, down, tax, insurance, hoa, ...terms}) {
  if (down >= price) throw new Error('Enter a down payment below the purchase price.');
  const output = loan({...terms, principal: price - down, fees: (tax + insurance) / 12 + hoa});
  output.metrics.push(moneyMetric('Down payment', down));
  output.metrics[3].label = 'Cash outlay after closing';
  return output;
}

function project({initial, contribution, years, inflation = 0, growth = 0}, annualRate) {
  const end = months(years);
  const factor = Math.exp(Math.log1p(annualRate / 100) / 12);
  const purchasingPower = Math.exp(Math.log1p(inflation / 100) / 12);
  let balance = initial;
  let paid = initial;
  const rows = [[0, balance, paid, 0, balance]];
  for (let month = 1; month <= end; month++) {
    const deposit = contribution * (1 + growth / 100) ** Math.floor((month - 1) / 12);
    balance = balance * factor + deposit;
    paid += deposit;
    rows.push([month, balance, paid, balance - paid, balance / purchasingPower ** month]);
  }
  return rows;
}

export function investment(inputs) {
  const rows = project(inputs, inputs.rate);
  const [, balance, paid, gains, real] = rows.at(-1);
  return buildResult([
    moneyMetric('Projected balance', balance), moneyMetric('Total contributions', paid),
    moneyMetric('Investment growth', gains), moneyMetric('Balance in today’s money', real)
  ], ['Month', 'Balance', 'Contributions to date', 'Growth', 'Real balance'], rows,
  {label: 'Projected balance', values: rows.map(row => row[1])});
}

export function savingsGoal({goal, initial, rate, years}) {
  const end = months(years);
  const logFactor = Math.log1p(rate / 100) / 12;
  const annuity = logFactor ? Math.expm1(end * logFactor) / Math.expm1(logFactor) : end;
  const contribution = Math.max(0, (goal - initial * Math.exp(end * logFactor)) / annuity);
  const output = investment({initial, contribution, rate, years});
  output.metrics.unshift(moneyMetric('Required monthly deposit', contribution));
  return output;
}

export function retirement({income, withdrawal, ...inputs}) {
  const output = investment(inputs);
  const real = output.metrics[3].value;
  const target = income / (withdrawal / 100);
  output.metrics.unshift(moneyMetric('Target in today’s money', target),
    moneyMetric('Projected annual withdrawals in today’s money', real * withdrawal / 100),
    moneyMetric('Target shortfall in today’s money', Math.max(0, target - real)));
  return output;
}

export function debtPayoff({balance, apr, payment, extra}) {
  const rate = monthly(apr);
  const monthlyPayment = payment + extra;
  if (monthlyPayment <= balance * rate) throw new Error('Monthly payments must exceed the first month’s interest.');
  const rows = [];
  const initial = balance;
  let interestTotal = 0;
  for (let month = 1; balance > 0 && month <= 1200; month++) {
    const interest = balance * rate;
    const due = balance + interest;
    const paid = due - monthlyPayment < 1e-8 ? due : monthlyPayment;
    balance = Math.max(0, due - paid);
    interestTotal += interest;
    rows.push([month, paid, paid - interest, interest, balance]);
  }
  if (balance > 0) throw new Error('Payoff exceeds 100 years. Enter a higher monthly payment.');
  return buildResult([number('Months to payoff', rows.length), moneyMetric('Total interest', interestTotal),
    moneyMetric('Total repaid', initial + interestTotal)],
  ['Month', 'Payment', 'Principal', 'Interest', 'Balance'], rows,
  {label: 'Remaining debt', values: [initial, ...rows.map(row => row[4])]});
}

export function cashFlow({discount, flows}) {
  const npv = rate => flows.reduceRight((total, cash) => total / (1 + rate) + cash, 0);
  const changes = flows.filter(Boolean).reduce((state, cash) => ({
    sign: Math.sign(cash), count: state.count + Number(state.sign !== 0 && state.sign !== Math.sign(cash))
  }), {sign: 0, count: 0}).count;
  let irr = null;
  if (changes === 1) {
    let lower = -0.999999;
    let upper = 10000;
    const sign = Math.sign(npv(lower));
    if (npv(lower) === 0) irr = lower * 100;
    else if (npv(upper) === 0) irr = upper * 100;
    else if (sign !== Math.sign(npv(upper))) {
      for (let i = 0; i < 100; i++) {
        const middle = (lower + upper) / 2;
        if (Math.sign(npv(middle)) === sign) lower = middle;
        else upper = middle;
      }
      irr = (lower + upper) * 50;
    }
  }
  let total = 0;
  const rows = flows.map((cash, year) => {
    const present = cash / (1 + discount / 100) ** year;
    total += present;
    return [year, cash, present, total];
  });
  return buildResult([moneyMetric('Net present value', total), percent('Internal rate of return', irr)],
    ['Year', 'Cash flow', 'Present value', 'Cumulative present value'], rows,
    {label: 'Cumulative present value', values: rows.map(row => row[3])});
}
