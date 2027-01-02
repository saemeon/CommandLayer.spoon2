<!-- Made by tools/generate-pages.js (npm run reference). Do not edit: the text is in the comment at the top of CommandLayer.spoon2/plugins/calculator.js. -->

# Calculator

Works out a sum as you type it, such as 12\*7, 80 + 20%, 20% of 80, sqrt(2), ln(10) or sin(1), with angles in radians. The sum is done by bc. Pick the row to copy the result.

Version 0.1.0 · changed 2027-01-02

[Answers and Dates](../plugins/README.md#answers-and-dates) · [Source](../../CommandLayer.spoon2/plugins/calculator.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Calculator%3A%20)

Type a sum in the first list, and the result is a row. Pick it to copy it. Percentages work as on a pocket calculator: `20% of 80` is 16, `80 + 20%` is 96 and `80 - 20%` is 64. After plus and minus, the percentage is of all that stands before it, so `50 + 30 + 20%` is 96. It has to be at the end of the sum.

```launcher
# A sum is worked out while you type it
type 84 * 1.19 + 12
```

## Commands

| Command | Id |
| --- | --- |
| Copy | `calculator.copy` |

## More like this

[Calendar](calendar.md) · [Colors](colors.md) · [Dates and Times](dates.md) · [Todoist](todoist.md) · [Units and Currencies](units.md)

## For keys and plugins of your own

- Kinds of rows: `number`.
- `calculator.copy` with `{ number }`.
