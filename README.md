# Expense Tracker

A command line expense tracker written in Node.js. No packages to install, it only uses what ships with Node (`fs` and `util.parseArgs`). Expenses are saved to `expenses.json` in the folder you run it from.

Project page: https://roadmap.sh/projects/expense-tracker

## Requirements

Node.js 18.3 or newer.

## Usage

```bash
node expense-tracker.js add --description "Lunch" --amount 20
# Expense added successfully (ID: 1)

node expense-tracker.js add --description "Dinner" --amount 10
node expense-tracker.js list
# ID  Date        Description  Amount
# 1   2026-10-07  Lunch        $20
# 2   2026-10-07  Dinner       $10

node expense-tracker.js summary
# Total expenses: $30

node expense-tracker.js delete --id 2
# Expense deleted successfully

node expense-tracker.js summary --month 10
# Total expenses for October: $20
```

`--month` is a number from 1 to 12 and always means that month of the current year.

### All commands

| Command | What it does |
| --- | --- |
| `add --description <text> --amount <n> [--category <name>]` | Add an expense |
| `update --id <id> [--description <text>] [--amount <n>] [--category <name>]` | Change an expense |
| `delete --id <id>` | Delete an expense |
| `list [--category <name>]` | Show all expenses, or just one category |
| `summary [--month <1-12>] [--category <name>]` | Show a total, for everything or a single month |
| `budget --month <1-12> --amount <n>` | Set a monthly budget |
| `export [--file <path>]` | Write all expenses to a CSV file (default `expenses.csv`) |

Short flags work too: `-d`, `-a`, `-c`, `-m`, `-f`.

### Budgets

Once you've set a budget for a month, you get a warning whenever you add or change an expense that pushes that month over it, and when you run `summary --month`.

### Short alias

```bash
chmod +x expense-tracker.js
ln -s "$(pwd)/expense-tracker.js" /usr/local/bin/expense-tracker
```

Then you can run `expense-tracker list` from anywhere.

## Errors

Bad input prints a message and exits with code 1. That covers a missing description, an amount that isn't a positive number, an ID that doesn't exist, a month outside 1-12, unknown commands or options, and a damaged `expenses.json`.

To enter a negative amount you have to write `--amount=-5`, and it will be rejected, since amounts must be positive.
