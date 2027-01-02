/**
 * The launcher's own lists and commands. You can find each command by its name:
 *
 * - `Open Settings (JSON)` and `Open Keyboard Shortcuts (JSON)` open [your files](../configure/settings.md#files), and make them if they are not there. `Open Settings` opens the settings window.
 * - `Show Problems` opens the list of the mistakes in your files and plugins, in the settings window.
 * - `Command Layer: Reload` reads your files again. For a change to a plugin or to `init.js`, run `Hammerspoon: Reload`.
 * - `Command Layer: Reload without Your Own Extensions` leaves out the plugins in your folder, in `init.js` and of other Spoons. If a fault is gone then, one of them causes it. `Command Layer: Reload` brings them back.
 * - `Clear Search History` forgets the texts that you typed.
 * - `Show Home` opens **Home**, a list that leads to other lists. [You choose its rows](../configure/lists.md#home).
 *
 * **Recent** lists the projects, tabs, windows and apps that you used last. Type `<` or press `cmd+r` to open it.
 *
 * ```launcher
 * # What you used last, each kind in its own group
 * type <
 * press down
 * ```
 *
 * ## Changelog
 *
 * - 0.7.0 (2027-01-02): `Show Problems` opens the settings window. `Reload without Your Own Extensions` shows if one of them is at fault.
 * - 0.6.2 (2027-01-02): Show Running Commands… lists what still runs, and stops one.
 * - 0.6.1 (2027-01-02): `cmd+shift+a` selects every row that is shown.
 * - 0.6.0 (2027-01-02): The prefix of Recent is `<`. It was `recent `.
 * - 0.5.2 (2027-01-02): The right arrow adds the grey letters when there are some, as `tab` does.
 * - 0.5.1 (2027-01-02): A new `settings.json` names the page for AI agents.
 * - 0.5.0 (2027-01-02): `cmd+0` picks the tenth row.
 * - 0.4.0 (2027-01-02): `cmd+shift+s` gives each row a checkbox, to select several. `tab` no longer selects a row, and only completes the text.
 * - 0.3.0 (2027-01-02): The right arrow shows the commands on a row, and `tab` completes a path or the word of a list.
 * - 0.2.0 (2027-01-02): `cmd+1` to `cmd+9` run one of the first nine rows.
 * - 0.1.1 (2027-01-02): Opens the files of the active profile.
 *
 * ## For keys and plugins of your own
 *
 * - The lists `root`, `commands`, `recent` and `home`, and `workbench.showHome`, `workbench.openSettings`, `workbench.openKeybindings`, `workbench.reload`, `workbench.reloadWithoutOwn`, `workbench.showProblems`, `workbench.clearSearchHistory`.
 */

// The launcher's own pickers and keys, and the way to its files.

"use strict"

const SETTINGS = `// Command Layer settings. Every key is listed in settings.schema.json beside this file.
// For an AI agent: https://saemeon.github.io/CommandLayer.spoon2/llms.txt
{
  "$schema": "./settings.schema.json"
}
`
const KEYBINDINGS = `// Command Layer keybindings: { "key", "command", "args", "when", "global" }.
[
]
`

module.exports = (cl) => {
    // Opens one of the person's files in the default editor, made first if missing.
    function openUserFile(name, initial) {
        if (cl.host.readUserFile(name) === null) cl.host.writeUserFile(name, initial)
        return cl.host.open(cl.host.userPath(name), { text: true })
    }

    const runningRows = () => cl.getRunning().map((entry, index) => {
        const minutes = Math.floor((cl.host.now() - entry.since) / 60000)
        return { key: `workbench.running:${index}`, label: entry.title.replace(/…$/, ""), value: entry, enabled: Boolean(entry.cancel), description: `${minutes ? `For ${minutes} min` : "Just started"}${entry.cancel ? "" : " · Cannot be stopped"}` }
    })

    return {
        name: "workbench", displayName: "Launcher", version: "0.7.0",
        description: "The base of the launcher: its first list, the lists Commands, Home and Recent, its key, and commands to open your settings files, reload and show mistakes.",
        categories: ["The Launcher"],
        needed: true,
        typedKind: "text",
        configurationDefaults: { "quickOpen.defaultPicker": "root" },
        commands: [
            {
                id: "workbench.openSettings", title: "Open Settings (JSON)", category: "Preferences", icon: { symbol: "gearshape" },
                run: () => openUserFile("settings.json", SETTINGS),
            },
            {
                id: "workbench.openKeybindings", title: "Open Keyboard Shortcuts (JSON)", category: "Preferences", icon: { symbol: "keyboard" },
                run: () => openUserFile("keybindings.json", KEYBINDINGS),
            },
            {
                id: "workbench.showHome", title: "Show Home", category: "View", icon: { symbol: "house" },
                run: () => cl.executeCommand("quickOpen", { picker: "home" }),
            },
            {
                id: "workbench.reload", title: "Reload", category: "Command Layer", icon: { symbol: "arrow.clockwise" },
                run: () => cl.host.restart(false),
            },
            {
                id: "workbench.reloadWithoutOwn", title: "Reload without Your Own Extensions", description: "Shows if one of them causes a fault. Reload brings them back.", category: "Command Layer", keywords: ["safe mode", "troubleshoot"], icon: { symbol: "arrow.clockwise.circle" },
                run: () => cl.host.restart(true),
            },
            {
                id: "workbench.clearSearchHistory", title: "Clear Search History", description: "Forgets the texts you typed.", category: "Command Layer", icon: { symbol: "trash" },
                run: () => cl.executeCommand("quickOpen.clearInputHistory"),
            },
            {
                id: "workbench.showRunning", title: "Show Running Commands…", description: "Lists the commands that still run, and stops one.", category: "Command Layer", keywords: ["cancel", "stop", "progress", "busy"], icon: { symbol: "stop.circle" },
                args: { entry: { placeholder: "Stop a command", empty: "Nothing is running", options: runningRows } },
                run: ({ entry }) => entry.cancel?.(),
            },
            {
                id: "workbench.showProblems", title: "Show Problems", description: "Shows the mistakes in your files and extensions, in the settings window.", category: "Command Layer", keywords: ["errors", "warnings"], icon: { symbol: "exclamationmark.triangle" },
                run: async () => {
                    const problems = cl.getProblems()
                    if (!problems.length) { cl.alert("No problems"); return }
                    // Where the window cannot open, they are still shown.
                    if (!await cl.executeCommand("settingswindow.open", { page: "problems" })) cl.alert(problems.map((problem) => `${problem.source}: ${problem.message}`).join("\n"))
                },
            },
        ],
        pickers: [
            { name: "root", palette: false, title: "Root", description: "What the launcher shows without a prefix: commands, apps and the sources of the plugins together.", placeholder: "Search apps, commands and more", sources: ["commands"], textCommands: "fallback", sections: [{ source: "calendar.next", title: "Next Event", limit: 1 }, { source: "favorites", title: "Favorites", limit: 50 }] },
            { name: "commands", description: "Every command of the launcher and its plugins.", title: "Commands", prefix: ">", placeholder: "Run a command", sources: ["commands"], empty: "No matching commands" },
            // The way down to the other views; a person lists their own in settings.json. The letters are for a presenter with keys.
            {
                name: "home", palette: false, description: "The way to other lists.", title: "Home",
                commands: [
                    { picker: "media.controls", icon: { symbol: "play" }, mnemonic: "m" },
                    { picker: "windows.controls", icon: { symbol: "macwindow" }, mnemonic: "w" },
                    { picker: "context", icon: { symbol: "scope" }, mnemonic: "c" },
                    { picker: "recent", icon: { symbol: "clock" }, mnemonic: "r" },
                    { picker: "keepawake", icon: { symbol: "eye" }, mnemonic: "k" },
                    { picker: "shortcuts", icon: { symbol: "bolt" }, mnemonic: "s" },
                    { picker: "processes", icon: { symbol: "cpu" }, mnemonic: "p" },
                    { picker: "systemsettings", icon: { symbol: "gearshape" }, mnemonic: "y" },
                    { picker: "commands", title: "All Commands", icon: { symbol: "terminal" }, mnemonic: "a" },
                ],
            },
            // The latest of each kind first; the plugins' sources name this picker themselves.
            {
                name: "recent", description: "What you used last: projects, tabs, windows and apps.", title: "Recent", prefix: "<", placeholder: "Search recent projects, tabs, windows and apps", empty: "Nothing recent",
                sections: [
                    { source: "projects", limit: 3, title: "Projects" },
                    { source: "browser.tabs", limit: 3, title: "Tabs" },
                    { source: "windows", limit: 3, title: "Windows" },
                    { source: "apps.recent", limit: 3, title: "Recent apps" },
                ],
            },
        ],
        keybindings: [
            // Only while Hammerspoon's init.js gives the launcher no key.
            ...(cl.host.entryKeys?.().length ? [] : [{ key: "alt+space", command: "quickOpen", global: true }]),
            { key: "cmd+shift+p", command: "quickOpen", args: { query: ">" } },
            { key: "cmd+o", command: "quickOpen", args: { query: ">" } },
            { key: "cmd+r", command: "quickOpen", args: { query: "<" } },
            // Before cmd+k: the last key of a command is the one that is shown, and that one works everywhere in the text.
            { key: "right", command: "quickOpen.showActions", when: "viewItem && !isActions" },
            // Later entries win. In shells and browsers this key takes the grey text too.
            { key: "right", command: "quickOpen.complete", when: "hasCompletion && !isActions" },
            { key: "left", command: "quickOpen.back", when: "isActions" },
            { key: "cmd+k", command: "quickOpen.showActions" },
            { key: "shift+cmd+k", command: "quickOpen.sendText", when: "hasQuery" },
            { key: "shift+cmd+s", command: "quickOpen.toggleSelectionMode" },
            { key: "shift+cmd+a", command: "quickOpen.selectAll" },
            { key: "tab", command: "quickOpen.complete", when: "hasCompletion" },
            { key: "shift+enter", command: "quickOpen.acceptInBackground" },
            ...Array.from({ length: 10 }, (_, index) => ({ key: `cmd+${(index + 1) % 10}`, command: "quickOpen.accept", args: { index } })),
            { key: "up", command: "quickOpen.showPreviousInput", when: "hasPreviousInput" },
            { key: "down", command: "quickOpen.showRows", when: "isCompact" },
        ],
    }
}
