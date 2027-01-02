<!-- Made by tools/generate-pages.js (npm run reference). Do not edit: the text is in the comment at the top of CommandLayer.spoon2/plugins/units.js. -->

# Units and Currencies

Converts what you type in the launcher, such as 5 miles to km or 20 usd to chf. Pick the row to copy the result. The command line tool qalc works it out on this Mac, with the exchange rates of its last update.

Version 0.1.1 · changed 2027-01-02

[Answers and Dates](../plugins/README.md#answers-and-dates) · [Source](../../CommandLayer.spoon2/plugins/units.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Units%20and%20Currencies%3A%20)

## Before you start

- It needs Qalculate: `brew install libqalculate`.

## How to use it

Type `5 miles to km` or `20 usd to chf`, and the result is a row. "Update Exchange Rates" gets the rates of today.

## Commands

| Command | What it does | Id |
| --- | --- | --- |
| Update Exchange Rates | Downloads the exchange rates of today. | `units.updateRates` |

## What leaves this Mac

Nothing but a request for the exchange rates when you update them.

## Changelog

- 0.1.1 (2027-01-02): Shows a converted currency also where the Mac's region writes its name first, as in `CHF 16.64`.

## More like this

[Calculator](calculator.md) · [Calendar](calendar.md) · [Colors](colors.md) · [Dates and Times](dates.md) · [Todoist](todoist.md)

## For keys and plugins of your own

- Kinds of rows: `number`.
- The source `units.answer` in the root; `units.updateRates`.
