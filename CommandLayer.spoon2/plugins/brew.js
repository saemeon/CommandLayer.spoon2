/**
 * ```launcher
 * # The name of a package is enough to install it or to look it up
 * type wget
 * press down
 * ```
 *
 * ## For keys and plugins of your own
 *
 * - `brew.install`, `brew.search`, `brew.info` with `{ query }`.
 */

// Homebrew's own verbs, run in the terminal, where their output and questions can be seen.
// None lists formulae: brew takes a second or more to.

"use strict"

module.exports = (cl) => {
    const inTerminal = (title, cmd) => cl.executeCommand("terminal.run", { cmd, title: `Brew: ${title}` })

    const verb = (id, title, symbol) => ({
        id: `brew.${id}`, title, category: "Brew", icon: { symbol },
        run: () => inTerminal(title, ["brew", id]),
    })

    // What is typed is one word to brew: `terminal.run` quotes each element of the list.
    const textVerb = (id, name, title, symbol, placeholder) => ({
        id: `brew.${id}`, title, category: "Brew", icon: { symbol },
        args: { query: { text: true, placeholder } },
        run: ({ query }) => inTerminal(name, ["brew", id, query]),
    })

    return {
        name: "brew", displayName: "Homebrew", version: "0.1.0",
        description: "Installs a package with Homebrew, searches for one or shows what it is. Also updates, upgrades and cleans up. It runs in the terminal, where you see it.",
        categories: ["Developer Tools"],
        privacy: "Homebrew downloads from its servers.",
        links: { Homebrew: "https://brew.sh" },
        requires: ["brewInstalled"],
        context: { brewInstalled: { title: "Homebrew", instant: true, get: () => cl.host.hasProgram("brew"), hint: "see brew.sh" } },
        commands: [
            textVerb("install", "Install", "Install ${query}", "shippingbox", "Formula or cask to install"),
            textVerb("search", "Search", "Search for ${query}", "magnifyingglass", "Search Homebrew for"),
            textVerb("info", "Info", "Info on ${query}", "info.circle", "Formula or cask"),
            verb("update", "Update", "arrow.triangle.2.circlepath"),
            verb("upgrade", "Upgrade", "arrow.up.circle"),
            verb("outdated", "Outdated", "list.bullet"),
            verb("cleanup", "Cleanup", "trash"),
            verb("doctor", "Doctor", "stethoscope"),
        ],
    }
}
