# Search and ranking

You can change how your text finds a row, and in which order the rows come. These settings are also on the page Search of the settings window.

## How a text finds a row

| Setting | Values |
|---|---|
| `quickOpen.matchType` | `fuzzy` (default): other letters may stand between yours, so `stdio` finds Visual Studio Code<br>`words`: your letters stand together, or each part starts a word, so `vsc` finds it<br>`contiguous`: your letters stand together, so `stud` finds it |
| `quickOpen.matchStrictness`: how loose a fuzzy match can be | `medium` (default): most letters stand together or start words<br>`low`: they can be anywhere in the title, in their order |
| `quickOpen.smartCase` | `false` (default): capitals make no difference<br>`true`: once you type a capital, capitals and small letters must be as in the title<br>Accents never count: `zurich` finds Zürich. ß, æ and œ are also two letters: `strasse` finds Straße |
| `quickOpen.typoTolerance` | From `0` to `4` (default `2`). When nothing is found, the launcher allows this many typing mistakes in a word, but at most one for every four letters. `settigns` finds System Settings. The first letter has to be right |
| `quickOpen.synonyms` | Your own words that mean the same, as `["bill, invoice"]`. Many are there already, such as `restart, reboot` and `settings, preferences` ([the list](../../CommandLayer.spoon2/core/synonyms.js)) |

With `fuzzy` and `contiguous`, signs in the text say more, as in fzf: `'map` has these letters together, `^map` starts with them, `git !push` is without push, and `maps | mail` is either. To find a title that has such a sign, leave the sign out: `us` finds "US$ rates".

## The order of the rows

The better match comes first, and what you used counts too. A row is also found by words that you do not see, such as its keywords and words that mean the same. A match there counts less than one in the title.

If two rows match equally well and you used neither, the one that matches earlier in its title comes first, then the one with the shorter title: `sleep` gives System: Sleep before Keep Awake: Allow Sleep. A list with an order of its own, such as your downloads or the days of a calendar, keeps that order between equal matches.

| Setting | Values |
|---|---|
| `ranking.usage`: which of the rows you used come first | `recency` (default): those you used last<br>`frequency`: those you used most<br>`frecency`: those you use often, where older use counts less |
| `ranking.history` | How many of the rows you used come first (default `50`) |
| `ranking.unused`: the order of the rows you did not use | `given` (default): as the list gives them, commands and apps by name<br>`alphabetical`: all by name |
| `ranking.sections` | `true` (default): headings such as "Recently used" and "Other" separate the rows you used from the rest. While you type, they are there only with `"ranking.whenTyped": "first"` |
| `ranking.whenTyped`: what your use does once you type | `bonus` (default): it counts beside the match<br>`tiebreak`: it decides between equal matches<br>`first`: the rows you used come before all others that match, as in VS Code<br>`ignore`: nothing |
| `ranking.learn` | `true` (default): what you picked for the same text before comes first<br>`false`: it does not |
| `quickOpen.ranker`: what orders the rows | `ranking` (default), a ranker of a [plugin](../write/plugin.md), or empty for the match alone |
| `quickOpen.countUnfinished` | `false` (default): a row counts as used once its command ran<br>`true`: also when you leave the question that the command asks |

The page Search of the settings window also has the table "Like Other Tools". Each of its rows has the settings that come close to one tool: VS Code, Albert, zoxide, rofi, Raycast, Flow Launcher, PowerToys Run, fzf or dmenu. The button Use sets them all. It is not exact, as a tool can have scores of its own. Spotlight, Alfred and LaunchBar do not say how they order.

The commands under `cmd+k` always keep the same order. What you used is kept in `state.json`, and is the same in all [profiles](https://saemeon.github.io/CommandLayer.spoon2/plugin-profiles.html) unless one has a history of its own.

## Aliases, favorites and fallbacks

```json
"aliases.commands": [{ "alias": "lh", "command": "windows.leftHalf" }],
"favorites.commands": ["system.lockScreen", { "command": "quickOpen", "args": { "picker": "files" }, "title": "Files" }],
"quickOpen.fallbacks": ["browser.searchWeb", "ai.ask"],
"quickOpen.without": ["system.shutDown"]
```

- An alias puts its command first when it is typed as it is. Text after it goes to the command: with the alias `tr` for a command that translates, type `tr hello`. The beginning of an alias finds the command too.
- Favourites come first in the first list while nothing is typed. `cmd+k` adds, moves and removes them. To make a list a favorite, use the command `quickOpen` with the name of the list as `picker`, as above. With `keys` in place of `picker` it opens a group of [key sequences](keys.md#key-sequences). `icon` changes the icon.
- Fallbacks are offered with your text when nothing matches it, in this order. Without the setting, every command that takes a text is offered.
- `quickOpen.without` switches commands off: no list shows them and [Voice](https://saemeon.github.io/CommandLayer.spoon2/plugin-voice.html) does not find them. Their keys still run them. The switch of a command in the settings window writes it.

![Four favourites are at the top of the first list](https://saemeon.github.io/CommandLayer.spoon2/example-favorites-1.svg)
