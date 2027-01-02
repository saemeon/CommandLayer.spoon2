<!-- Made by tools/generate-pages.js (npm run reference). Only what is between two marks is written by hand. -->

# Colors

Writes a colour that you type, such as #ff8800 or rgb(255, 136, 0), as HEX, RGB, HSL and OKLCH, and copies the one you pick. Also takes the colour you copied, and gives the contrast of two colours.

[Answers and Dates](../plugins/README.md#answers-and-dates) · [Source](../../CommandLayer.spoon2/plugins/colors.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Colors%3A%20)

<!-- Written by hand from here on. -->

Type a colour in the first list, and its other formats are rows: HEX, RGB, HSL and OKLCH. Each row shows the colour. Pick one to copy it.

- A colour is written as in CSS: `#ff8800`, `#f80`, `rgb(255, 136, 0)` or `hsl(32, 100%, 50%)`, also with transparency, as `#ff880080` or `rgb(255 136 0 / 50%)`. `ff8800` and `#123` are no colours, as they can be a word and the number of an issue.
- `#777777 on #ffffff` gives the contrast of the two by WCAG, and the level it reaches for text: AA or AAA.
- **Colors** with nothing typed takes the colour that you copied, for example with the Spoon [ColorPicker](https://github.com/treyg/hs2-spoons), which picks one from the screen.

<!-- Written by hand up to here. -->

## Commands

| Command | Id |
| --- | --- |
| Copy | `colors.copy` |

## Lists

| List | Prefix | What it shows | Name |
| --- | --- | --- | --- |
| Colors |  | The other ways to write a colour that you type. With nothing typed, those of the colour you copied. | `colors` |

## More like this

[Calculator](calculator.md) · [Calendar](calendar.md) · [Dates and Times](dates.md) · [Todoist](todoist.md) · [Units and Currencies](units.md)

<!-- Written by hand from here on. -->

## For keys and plugins of your own

- Kinds of rows: `color`.
- `colors.copy` with `{ color }` (an item or a text); the source `colors.answer` in the root, and the **Colors** picker, which reads the context key `clipboard` while nothing is typed. The icon of a row is an SVG written with `host.pages.write`.

<!-- Written by hand up to here. -->
