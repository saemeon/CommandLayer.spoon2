# Search and ranking

These settings are on the page Search of the settings window.

| Setting | Values |
|---|---|
| `quickOpen.matchType`: how a text finds a row | `fuzzy` (default): other letters may stand between the typed ones, so `stdio` finds Visual Studio Code. `words`: the letters stand together, or each part starts a word, so `vsc` finds it. `contiguous`: the letters stand together, so `stud` finds it |
| `quickOpen.smartCase` | `false` (default): capitals make no difference. `true`: once you type a capital, capitals and small letters must all be as in the title. Accents never count: `zurich` finds Zürich |
| `quickOpen.matchStrictness`: how loose a fuzzy match can be | `medium` (default): most letters stand together or start words. `low`: they can be anywhere in the title, in their order |
| `quickOpen.typoTolerance` | From `0` to `4` (default `2`): when nothing is found, so many mistakes in a word are allowed, one for every four letters. `settigns` finds System Settings |
| `quickOpen.synonyms` | Your own words that mean the same, as `["bill, invoice"]`. The launcher has many already, such as `restart, reboot`, `settings, preferences`, `and, &` and `plus, +` ([the list](../../CommandLayer.spoon2/core/synonyms.js)) |
| `ranking.usage`: which of the rows you used come first | `recency` (default): used last. `frequency`: used most. `frecency`: used often, where older use counts less |
| `ranking.history` | How many of the rows you used come first (`50`), with nothing typed or where your use decides first |
| `ranking.unused`: the order of the rows you did not use | `given` (default): as the list gives them, commands and apps by name. `alphabetical`: all by name |
| `ranking.sections` | `true` (default) says where the rows you used begin, and where the others do. While you type it does so with `"ranking.whenTyped": "first"`, as in VS Code; otherwise the used rows are among the others |
| `ranking.whenTyped`: what your use does once you type | `ignore`: nothing. `tiebreak`: decides between equal matches. `bonus` (default): counts beside the match. `first`: used rows come before all others that match |
| `ranking.learn`: puts first what you picked for the same text before | `true` (default), `false` |
| `quickOpen.ranker`: what orders the rows | `ranking` (default), a ranker of a [plugin](../write/plugin.md), or empty for the match alone |

With `fuzzy` and `contiguous`, signs in the text say more, as in fzf: `'map` has these letters together, `^map` starts with them, `git !push` is without push, and `maps | mail` is either.

The table "Like Other Tools" on that page has settings that come close to VS Code, Albert, zoxide, rofi, Raycast, Flow Launcher, PowerToys Run, fzf and dmenu. Use sets a whole row. It is not exact: a tool can have scores of its own, and Spotlight, Alfred and LaunchBar do not say how they order.

The actions of `cmd+k` keep their place. What you used is kept in `state.json`, and is the same in all [profiles](https://saemeon.github.io/CommandLayer.spoon2/plugin-profiles.html) unless one has a history of its own.

## Aliases, favorites and fallbacks

```json
"aliases.commands": [{ "alias": "lh", "command": "windows.leftHalf" }],
"favorites.commands": ["system.lockScreen", { "command": "quickOpen", "args": { "picker": "files" }, "title": "Files" }],
"quickOpen.fallbacks": ["browser.searchWeb", "ai.ask"],
"quickOpen.without": ["system.shutDown"]
```

- An alias puts its command first when it is typed as it is.
- Favorites come first in the first list while nothing is typed. `cmd+k` adds, moves and removes them. A list is `quickOpen` with its name as `picker`, or with the `keys` that lead to a group of keybindings; `icon` changes its icon.
- Fallbacks are offered with your text when nothing matches it, in this order. Without the setting, every command that takes a text is offered.
- `quickOpen.without` switches commands off: no list shows them and [Voice](https://saemeon.github.io/CommandLayer.spoon2/plugin-voice.html) does not find them. Their keys still run them. The switch of a command in the settings window writes it.

![Four favorites are at the top of the first list](https://saemeon.github.io/CommandLayer.spoon2/example-favorites-1.svg)
