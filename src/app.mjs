import { calculators, parseInputs } from './calculators.mjs';
import { drawChart } from './chart.mjs';

const byId = id => document.getElementById(id);
const form = byId('calculator');
const fields = byId('fields');
const currency = byId('currency');
const canvas = byId('chart');
const pageSize = 12;
const drafts = new Map();
let current;
let result;
let page;
let money;

function element(tag, content) {
  const node = document.createElement(tag);
  if (content !== undefined) node.textContent = content;
  return node;
}

function renderField(spec, values) {
  const label = element('label', spec.label);
  label.className = 'field';
  const control = element('span');
  control.className = 'control';
  const input = element(spec.type === 'flows' ? 'textarea' : 'input');
  input.name = spec.key;
  input.value = values[spec.key] ?? spec.value;
  if (spec.type === 'flows') input.rows = 5;
  else {
    input.type = 'number';
    input.step = 'any';
    input.inputMode = 'decimal';
  }
  control.append(input);
  if (spec.unit) {
    const unit = element('span', spec.unit === 'currency' ? currency.value : spec.unit);
    unit.className = 'unit';
    if (spec.unit === 'currency') unit.dataset.currency = '';
    control.append(unit);
  }
  label.append(control);
  return label;
}

function renderNavigation() {
  for (const group of new Set(calculators.map(calc => calc.group))) {
    const section = element('div');
    const list = element('ul');
    for (const calc of calculators.filter(item => item.group === group)) {
      const link = element('a', calc.title);
      link.href = '#' + calc.id;
      const item = element('li');
      item.append(link);
      list.append(item);
    }
    section.append(element('h2', group), list);
    byId('navigation').append(section);
  }
}

function renderSchedule() {
  const start = page * pageSize;
  const rows = result.rows.slice(start, start + pageSize);
  document.querySelector('thead').replaceChildren(element('tr'));
  document.querySelector('thead tr').append(...result.columns.map(column => {
    const heading = element('th', column);
    heading.scope = 'col';
    return heading;
  }));
  document.querySelector('tbody').replaceChildren(...rows.map(row => {
    const tr = element('tr');
    tr.append(...row.map((value, index) => element('td', index ? money.format(value) : value)));
    return tr;
  }));
  byId('range').textContent = `${start + 1}–${start + rows.length} of ${result.rows.length}`;
  byId('previous').disabled = page === 0;
  byId('next').disabled = start + rows.length === result.rows.length;
}

function renderResult() {
  byId('output').hidden = !result;
  byId('schedule').hidden = !result;
  if (!result) return;
  byId('metrics').replaceChildren(...result.metrics.map(metric => {
    const card = element('div');
    card.className = 'metric';
    const value = metric.value === null ? 'Unavailable' : {
      money: () => money.format(metric.value),
      percent: () => new Intl.NumberFormat(undefined, {style: 'percent', maximumFractionDigits: 2}).format(metric.value / 100),
      number: () => new Intl.NumberFormat().format(metric.value)
    }[metric.format]();
    card.append(element('dt', metric.label), element('dd', value));
    return card;
  }));
  const {label, values} = result.series;
  byId('chart-title').textContent = label;
  byId('chart-labels').replaceChildren(element('span', 'Start ' + money.format(values[0])),
    element('span', 'End ' + money.format(values.at(-1))));
  drawChart(canvas, values);
  renderSchedule();
}

function calculate(announce = false) {
  const values = Object.fromEntries(new FormData(form));
  drafts.set(current.id, values);
  const error = byId('error');
  error.hidden = true;
  byId('status').textContent = '';
  page = 0;
  try {
    result = current.calculate(parseInputs(current.fields, values));
  } catch (problem) {
    result = null;
    error.textContent = problem.message;
    error.hidden = false;
  }
  if (result && announce) byId('status').textContent = 'Results updated.';
  renderResult();
}

function navigate() {
  const previous = current;
  current = calculators.find(calc => '#' + calc.id === location.hash) ?? calculators[0];
  byId('title').textContent = current.title;
  byId('group').textContent = current.group;
  byId('description').textContent = current.description;
  byId('note').textContent = current.note;
  fields.replaceChildren(...current.fields.map(spec => renderField(spec, drafts.get(current.id) ?? {})));
  document.querySelectorAll('nav a').forEach(link => {
    if (link.hash === '#' + current.id) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  calculate();
  if (previous) byId('main').focus();
}

function setCurrency() {
  money = new Intl.NumberFormat(undefined, {style: 'currency', currency: currency.value});
  document.querySelectorAll('[data-currency]').forEach(node => node.textContent = currency.value);
  renderResult();
}

form.addEventListener('submit', event => {
  event.preventDefault();
  calculate(true);
});
form.addEventListener('input', () => {
  drafts.set(current.id, Object.fromEntries(new FormData(form)));
  if (result) byId('status').textContent = 'Inputs changed. Calculate to update the results.';
});
byId('reset').addEventListener('click', () => {
  current.fields.forEach(spec => form.elements.namedItem(spec.key).value = spec.value);
  calculate(true);
});
byId('previous').addEventListener('click', () => { page--; renderSchedule(); });
byId('next').addEventListener('click', () => { page++; renderSchedule(); });
byId('export').addEventListener('click', () => {
  const headers = result.columns.map((label, index) => index ? label + ' (' + currency.value + ')' : label);
  const data = [headers, ...result.rows].map(row => row.join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([data], {type: 'text/csv;charset=utf-8'}));
  const link = element('a');
  link.href = url;
  link.download = current.id + '-schedule.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
currency.addEventListener('change', setCurrency);
document.querySelector('.skip').addEventListener('click', event => {
  event.preventDefault();
  byId('main').focus();
  byId('main').scrollIntoView();
});
window.addEventListener('hashchange', navigate);
new ResizeObserver(() => { if (result) drawChart(canvas, result.series.values); }).observe(canvas);
renderNavigation();
setCurrency();
navigate();
