/**
 * ```launcher
 * # While VS Code is in front, its commands are found by a word
 * type terminal
 * press down
 * ```
 *
 * ## Changelog
 *
 * - 0.2.1 (2027-01-02): Also takes rows of other plugins that count as a folder.
 * - 0.2.0 (2027-01-02): `Show Task Menu…` is the name of the command that opens VS Code's own list of tasks.
 *
 * ## For keys and plugins of your own
 *
 * - Context keys: `vscodeInstalled`.
 * - Ten commands while VS Code is in front and four from any app, such as `vscode.goToFile`, `vscode.open` with `{ target }`, `vscode.openAtLine` with `{ target, line }`.
 */

// VS Code from outside, with nothing installed in it: the `code` CLI, the URLs its own
// handlers answer, and its menu bar. A stock VS Code runs no command id sent from outside, so
// a command is reached through the menu item that runs it.

"use strict"

const BUNDLE = "com.microsoft.VSCode"
const IN_FRONT = `frontmostAppID == '${BUNDLE}'`

const CLI = ["/opt/homebrew/bin/code", "/usr/local/bin/code", "/Applications/Visual Studio Code.app/Contents/Resources/app/bin/code"]

// The paths are the titles of VS Code's English menu bar.
const MENU_COMMANDS = [
    { id: "commandPalette", title: "Command Palette…", symbol: "command", path: ["View", "Command Palette…"] },
    { id: "goToFile", title: "Go to File…", symbol: "doc.text.magnifyingglass", path: ["Go", "Go to File…"] },
    { id: "toggleTerminal", title: "Toggle Terminal", symbol: "terminal", path: ["View", "Terminal"] },
    { id: "newTerminal", title: "New Terminal", symbol: "terminal", path: ["Terminal", "New Terminal"] },
    { id: "runTask", title: "Show Task Menu…", symbol: "play", path: ["Terminal", "Run Task…"] },
    { id: "toggleSidebar", title: "Toggle Sidebar", symbol: "sidebar.left", path: ["View", "Appearance", "Primary Side Bar"] },
    { id: "splitEditor", title: "Split Editor", symbol: "rectangle.split.2x1", path: ["View", "Editor Layout", "Split Right"] },
    { id: "sourceControl", title: "Source Control", symbol: "arrow.triangle.branch", path: ["View", "Source Control"] },
    { id: "extensions", title: "Extensions", symbol: "puzzlepiece.extension", path: ["View", "Extensions"] },
]

// VS Code writes "..." or "…", and appends a shortcut that macOS cannot draw
// ("Terminal [⌃⇧,]"), which depends on the person's own keybindings.
const plainTitle = (title) => title.replace(/\.\.\./g, "…").replace(/\s+\[[^\]]*\]$/, "")

/**
 * Finds the titles a menu bar has now for a path, as a menu item is chosen by its exact titles.
 * @param {{ title: string, items?: any[] }[]} menus
 * @param {string[]} path
 * @returns {string[] | null} null when the item is not there
 */
function menuTitles(menus, path) {
    const titles = []
    let items = menus
    for (const wanted of path) {
        const found = items.find((item) => plainTitle(item.title) === wanted)
        if (!found) return null
        titles.push(found.title)
        items = found.items ?? []
    }
    return titles
}

const POSITION = /^\d+(:\d+)?$/

function plugin(cl) {
    function selectMenu(path) {
        if (!cl.host.applications.running().some((app) => app.id === BUNDLE)) { cl.alert("VS Code is not running"); return }
        // Reading the menus blocks, so the launcher closes first.
        cl.host.after(0.05, () => {
            const titles = menuTitles(cl.host.menus.items(BUNDLE), path)
            if (!titles) { cl.alert(`VS Code has no menu item ${path.join(" > ")}`); return }
            cl.executeCommand("appmenus.select", { app: BUNDLE, path: titles })
        })
    }

    // A target given by id is a path, not a row.
    function pathsOf(target) {
        if (typeof target === "string" && target !== "") return [cl.host.expand(target)]
        return target?.paths?.length ? target.paths : target?.path ? [target.path] : []
    }

    const cli = () => CLI.find((path) => cl.host.fs.exists(path))

    async function code(args, what) {
        const result = await cl.exec(/** @type {string} */ (cli()), args)
        if (result.code !== 0) cl.alert(`Could not open ${what} in VS Code`)
    }

    const openWith = (flag) => ({ target }) => {
        const paths = pathsOf(target)
        if (paths.length === 0) { cl.alert("No file or folder to open"); return }
        return code([flag, ...paths], paths[0])
    }

    function openAtLine({ target, line }) {
        const [path] = pathsOf(target)
        const position = String(line).trim()
        if (!path) { cl.alert("No file to open"); return }
        if (!POSITION.test(position)) { cl.alert("A line is a number, or line:column"); return }
        return code(["--goto", `${path}:${position}`], path)
    }

    const command = (id, title, symbol, run, args, when = IN_FRONT) => ({
        id: `vscode.${id}`, title, category: "VS Code", icon: { symbol }, when, args, run,
    })
    // What brings something to VS Code is of use from any app.
    const anywhere = (id, title, symbol, run, args) => command(id, title, symbol, run, args, "vscodeInstalled")
    const anything = { target: { kind: ["file", "folder"], placeholder: "Which file or project" } }

    return {
        name: "vscode", displayName: "VS Code", version: "0.2.1",
        description: "Opens files, folders and settings in VS Code from any app. While VS Code is in front, it also runs its commands, such as Command Palette, Go to File and New Terminal.",
        categories: ["Developer Tools"],
        permissions: { "Control of Other Apps": "to pick menu items of VS Code" },
        links: { "VS Code": "https://code.visualstudio.com" },
        requires: ["vscodeInstalled"],
        configuration: {
            showCloneRepository: { type: "boolean", default: false, description: "Show \"Clone Repository…\", which clones with VS Code. Git's \"Clone…\" does it without." },
        },
        commands: [
            ...MENU_COMMANDS.map(({ id, title, symbol, path }) => command(id, title, symbol, () => selectMenu(path))),
            anywhere("open", "Open in VS Code", "chevron.left.forwardslash.chevron.right", openWith("--reuse-window"), anything),
            command("openInNewWindow", "Open in VS Code (New Window)", "macwindow.badge.plus", openWith("--new-window"), anything),
            anywhere("openAtLine", "Open File at Line…", "doc.text.magnifyingglass", openAtLine, {
                target: { kind: "file", placeholder: "Which file" },
                line: {
                    text: true, placeholder: "Line, or line:column",
                    validate: (text) => POSITION.test(text.trim()) ? null : "A line is a number, or line:column",
                },
            }),
            // VS Code's Git extension answers this URL and asks where to put the clone.
            {
                ...anywhere("cloneRepository", "Clone Repository…", "square.and.arrow.down",
                    ({ repository }) => cl.executeCommand("system.open", {
                        target: `vscode://vscode.git/clone?url=${encodeURIComponent(repository)}`, title: "VS Code",
                    }),
                    { repository: { text: true, placeholder: "Repository URL to clone in VS Code" } }),
                when: "vscodeInstalled && config.vscode.showCloneRepository",
            },
            // VS Code's settings editor answers this URL and searches for the id.
            anywhere("openSetting", "Open Setting…", "gearshape",
                ({ setting }) => cl.executeCommand("system.open", {
                    target: `vscode://settings/${encodeURIComponent(setting)}`, title: "VS Code",
                }),
                { setting: { text: true, placeholder: "Setting id, such as editor.fontSize" } }),
        ],
        context: { vscodeInstalled: { title: "VS Code", instant: true, get: () => cli() !== undefined, hint: "brew install --cask visual-studio-code" } },
    }
}

module.exports = Object.assign(plugin, { menuTitles })
