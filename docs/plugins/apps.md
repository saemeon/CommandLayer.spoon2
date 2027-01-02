<!-- Made by tools/generate-pages.js (npm run reference). Only what is between two marks is written by hand. -->

# Applications

Finds your installed applications with Spotlight, and opens one or switches to it. Press cmd+k to hide, quit, force quit or restart one, or to show it in Finder.

[Apps and Windows](../plugins/README.md#apps-and-windows) · [Source](../../CommandLayer.spoon2/plugins/apps.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Applications%3A%20)

<!-- Written by hand from here on. -->

These commands take the app in front. `cmd+k` on an app that runs has them too.

- "Quit" and "Restart" let the app ask to save. Restart opens it again once it has quit. After 30 seconds without that it leaves the app as it is.
- "Force Quit" does not ask the app, so anything unsaved is lost.
- "Hide" hides its windows, and "Hide Others" those of all other apps.

Quit and Restart ask first, unless you switch `apps.confirmQuit` off. Force Quit always asks.

"Quit All Apps…" quits every app that has an icon in the Dock, and "Quit All but This…" all but the one you picked. Both always ask first. They leave Finder and Hammerspoon running, and each app can still ask to save.

<!-- Written by hand up to here. -->

## Commands

| Command | What it does | Id |
| --- | --- | --- |
| Force Quit | Ends the app without asking it. What is not saved is lost. | `apps.forceQuit` |
| Hide |  | `apps.hide` |
| Hide Others |  | `apps.hideOthers` |
| Launch or Focus |  | `apps.open` |
| Quit |  | `apps.quit` |
| Quit All Apps… |  | `apps.quitAll` |
| Quit All but This… |  | `apps.quitAllButThis` |
| Restart | Quits the app and opens it again. | `apps.restart` |
| Reveal in Finder |  | `apps.revealInFinder` |
| Toggle | Opens the app, or hides it when it is in front. | `apps.toggle` |

## Settings

| Setting | Default | What it does |
| --- | --- | --- |
| `apps.confirmQuit` | `true` | Ask before quitting or restarting an app. Force Quit and the commands that quit several apps always ask. |
| `apps.ignore` |  | Names of apps that are never listed. |
| `apps.searchPaths` | a list | The folders apps are listed from. |

## More like this

[App Menus](appmenus.md) · [Desktops](spaces.md) · [Displays](displays.md) · [Windows](windows.md) · [yabai](yabai.md)

<!-- Written by hand from here on. -->

## For keys and plugins of your own

- Kinds of rows: `app`.
- Context keys: `frontmostApp`, `frontmostAppID`, `frontmostAppName`, item key `appRunning`.
- `apps.open`, `apps.toggle`, `apps.quit`, `apps.restart`, `apps.forceQuit`, `apps.hideOthers`, `apps.quitAllButThis` with `{ app }`, `apps.quitAll`.

<!-- Written by hand up to here. -->
