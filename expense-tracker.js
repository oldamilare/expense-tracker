#!/usr/bin/env node
const fs = require('fs');
const { parseArgs } = require('util');

const FILE = 'expenses.json';
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
  'August', 'September', 'October', 'November', 'December'];

const USAGE = `Usage: expense-tracker <command> [options]

Commands:
  add --description <text> --amount <number> [--category <name>]
  update --id <id> [--description <text>] [--amount <number>] [--category <name>]
  delete --id <id>
  list [--category <name>]
  summary [--month <1-12>] [--category <name>]
  budget --month <1-12> --amount <number>
  export [--file <path>]
`;

function fail(message) {
  console.error(`Error: ${message}`);
  process.exit(1);
}

// ---------- storage ----------

function load() {
  if (!fs.existsSync(FILE)) {
    return { expenses: [], budgets: {} };
  }
  let data;
  try {
    data = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  } catch {
    fail(`${FILE} couldn't be read. Fix it or delete it and try again.`);
  }
  if (!data || !Array.isArray(data.expenses)) {
    fail(`${FILE} isn't in the format I expected.`);
  }
  data.budgets = data.budgets || {};
  return data;
}

function save(data) {
  const tmp = FILE + '.tmp';
  try {
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
    fs.renameSync(tmp, FILE);
  } catch (err) {
    fail(`couldn't write ${FILE}: ${err.message}`);
  }
}

// ---------- helpers ----------

const pad = (n) => String(n).padStart(2, '0');
const toCents = (n) => Math.round(n * 100);

function money(cents) {
  return cents % 100 === 0 ? `$${cents / 100}` : `$${(cents / 100).toFixed(2)}`;
}

function today() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function monthKey(month) {
  return `${new Date().getFullYear()}-${pad(month)}`;
}

function inMonth(expense, month) {
  return expense.date.startsWith(monthKey(month));
}

function total(expenses) {
  return expenses.reduce((sum, e) => sum + toCents(e.amount), 0);
}

function parseAmount(raw) {
  if (!/^\d+(\.\d{1,2})?$/.test(raw ?? '') || Number(raw) <= 0) {
    fail('amount must be a positive number, like 20 or 12.50.');
  }
  return Number(raw);
}

function parseId(raw) {
  if (!/^\d+$/.test(raw ?? '') || Number(raw) < 1) {
    fail('id must be a positive whole number (use --id <number>).');
  }
  return Number(raw);
}

function parseMonth(raw) {
  if (!/^\d{1,2}$/.test(raw ?? '') || Number(raw) < 1 || Number(raw) > 12) {
    fail('month must be a number from 1 to 12.');
  }
  return Number(raw);
}

function sameCategory(expense, category) {
  return (expense.category || '').toLowerCase() === category.toLowerCase();
}

function checkBudget(data, month) {
  const limit = data.budgets[monthKey(month)];
  if (limit === undefined) return;
  const spent = total(data.expenses.filter((e) => inMonth(e, month)));
  if (spent > toCents(limit)) {
    console.log(`Warning: you're over your ${MONTHS[month - 1]} budget ` +
      `(${money(spent)} spent of ${money(toCents(limit))}).`);
  }
}

// ---------- commands ----------

function add(opts) {
  const description = (opts.description || '').trim();
  if (!description) fail('a description is required, e.g. --description "Lunch".');
  const amount = parseAmount(opts.amount);

  const data = load();
  const id = data.expenses.reduce((max, e) => Math.max(max, e.id), 0) + 1;
  const expense = { id, date: today(), description, amount };
  const category = (opts.category || '').trim();
  if (category) expense.category = category;

  data.expenses.push(expense);
  save(data);
  console.log(`Expense added successfully (ID: ${id})`);
  checkBudget(data, Number(expense.date.slice(5, 7)));
}

function update(opts) {
  const id = parseId(opts.id);
  if (opts.description === undefined && opts.amount === undefined && opts.category === undefined) {
    fail('nothing to update. Pass --description, --amount or --category.');
  }

  const data = load();
  const expense = data.expenses.find((e) => e.id === id);
  if (!expense) fail(`no expense found with ID ${id}.`);

  if (opts.description !== undefined) {
    const description = opts.description.trim();
    if (!description) fail("description can't be empty.");
    expense.description = description;
  }
  if (opts.amount !== undefined) {
    expense.amount = parseAmount(opts.amount);
  }
  if (opts.category !== undefined) {
    const category = opts.category.trim();
    if (category) expense.category = category;
    else delete expense.category;
  }

  save(data);
  console.log('Expense updated successfully');
  checkBudget(data, Number(expense.date.slice(5, 7)));
}

function remove(opts) {
  const id = parseId(opts.id);
  const data = load();
  const index = data.expenses.findIndex((e) => e.id === id);
  if (index === -1) fail(`no expense found with ID ${id}.`);

  data.expenses.splice(index, 1);
  save(data);
  console.log('Expense deleted successfully');
}

function list(opts) {
  let rows = load().expenses;
  if (opts.category) rows = rows.filter((e) => sameCategory(e, opts.category));
  if (rows.length === 0) {
    console.log('No expenses found.');
    return;
  }

  const showCategory = rows.some((e) => e.category);
  const header = ['ID', 'Date', 'Description', ...(showCategory ? ['Category'] : []), 'Amount'];
  const body = rows.map((e) => [
    String(e.id),
    e.date,
    e.description,
    ...(showCategory ? [e.category || ''] : []),
    money(toCents(e.amount)),
  ]);

  const widths = header.map((h, i) => Math.max(h.length, ...body.map((r) => r[i].length)));
  const line = (cells) => cells.map((c, i) => c.padEnd(widths[i])).join('  ').trimEnd();

  console.log(line(header));
  body.forEach((row) => console.log(line(row)));
}

function summary(opts) {
  const data = load();
  let rows = data.expenses;
  if (opts.category) rows = rows.filter((e) => sameCategory(e, opts.category));

  if (opts.month === undefined) {
    console.log(`Total expenses: ${money(total(rows))}`);
    return;
  }

  const month = parseMonth(opts.month);
  rows = rows.filter((e) => inMonth(e, month));
  console.log(`Total expenses for ${MONTHS[month - 1]}: ${money(total(rows))}`);
  if (!opts.category) checkBudget(data, month);
}

function budget(opts) {
  const month = parseMonth(opts.month);
  const amount = parseAmount(opts.amount);
  const data = load();
  data.budgets[monthKey(month)] = amount;
  save(data);
  console.log(`Budget for ${MONTHS[month - 1]} set to ${money(toCents(amount))}`);
  checkBudget(data, month);
}

function exportCsv(opts) {
  const file = opts.file || 'expenses.csv';
  const { expenses } = load();
  const quote = (v) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

  const lines = ['id,date,description,category,amount'];
  for (const e of expenses) {
    lines.push([e.id, e.date, quote(e.description), quote(e.category || ''), e.amount.toFixed(2)].join(','));
  }

  try {
    fs.writeFileSync(file, lines.join('\n') + '\n');
  } catch (err) {
    fail(`couldn't write ${file}: ${err.message}`);
  }
  console.log(`Exported ${expenses.length} expenses to ${file}`);
}

// ---------- main ----------

const commands = { add, update, delete: remove, list, summary, budget, export: exportCsv };

const [command, ...rest] = process.argv.slice(2);

if (!command) {
  console.error(USAGE);
  process.exit(1);
}
if (command === 'help' || command === '--help' || command === '-h') {
  console.log(USAGE);
  process.exit(0);
}
if (!commands[command]) {
  fail(`unknown command "${command}".\n\n${USAGE}`);
}
if (!parseArgs) {
  fail('this needs Node 18.3 or newer.');
}

let opts;
try {
  ({ values: opts } = parseArgs({
    args: rest,
    options: {
      description: { type: 'string', short: 'd' },
      amount: { type: 'string', short: 'a' },
      category: { type: 'string', short: 'c' },
      id: { type: 'string' },
      month: { type: 'string', short: 'm' },
      file: { type: 'string', short: 'f' },
    },
  }));
} catch (err) {
  const hint = err.code === 'ERR_PARSE_ARGS_UNEXPECTED_POSITIONAL'
    ? ' (put values with spaces in quotes)'
    : '';
  fail(err.message + hint);
}

commands[command](opts);
