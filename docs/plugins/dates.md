<!-- Made by tools/generate-pages.js (npm run reference). Only what is between two marks is written by hand. -->

# Dates and Times

Answers a question about dates as you type it, such as today + 30 days, days until 24 December, time in Tokyo, week number or unix 1700000000. Pick the row to copy the answer.

[Answers and Dates](../plugins/README.md#answers-and-dates) · [Source](../../CommandLayer.spoon2/plugins/dates.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Dates%20and%20Times%3A%20)

<!-- Written by hand from here on. -->

Type a question about dates in the first list, and the answer is a row. Type the whole phrase; capitals do not matter.

| Type | Answer |
| --- | --- |
| `today + 30 days`, `1 march 2027 - 2 weeks`, `now + 90 min` | The date, or the date and time. Days, weeks, months and years, also several: `today + 1 month - 3 days` |
| `days until 24 december`, `days since 2026-05-01`, `weeks until friday`, `2027-03-01 - 2027-01-01` | How many days or weeks |
| `time in tokyo`, `15:30 in new york`, `9am new york in zurich` | The time there now, your time there, and the time of one city in another |
| `week number`, `week of 1 march`, `cw 12`, `kw 12 2028` | The calendar week (ISO 8601), or the days of a week |
| `unix`, `unix 2027-01-01 12:00`, `unix 1700000000` | The Unix time of now or of a date, and the date of a Unix time in seconds or milliseconds |

- A date is `today`, `tomorrow`, `yesterday`, a weekday (the next one), `2027-03-01`, `1.3.2027`, `1 march` or `march 1 2027`. `3/1/2027` is a sum, as it is read differently in each country.
- A place is a large city, or a zone as in `europe/zurich`. Short names with one meaning work too, such as `utc`, `cet` and `est`. `est` and `pst` are the time in New York and Los Angeles, also in summer.

<!-- Written by hand up to here. -->

## More like this

[Calculator](calculator.md) · [Calendar](calendar.md) · [Colors](colors.md) · [Todoist](todoist.md) · [Units and Currencies](units.md)

<!-- Written by hand from here on. -->

## For keys and plugins of your own

- Kinds of rows: `number`.
- The answer as a row while you type.

<!-- Written by hand up to here. -->
