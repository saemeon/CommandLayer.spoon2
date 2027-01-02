/**
 * ## For keys and plugins of your own
 *
 * - `welcome.open`: the start page. It lists what the plugins declare (`requires`, off as shipped) and `host.permissions`.
 *
 * ## Changelog
 *
 * - 0.1.1 (2027-01-02): The link to the documentation opens its new page.
 */

// The start page: what is missing, and what can be switched on. It lists what the plugins declare,
// and leaves every change to the settings window.

"use strict"

const { symbols } = require("../lib/chord.js")
const { normalizeKey } = require("../core/settings.js")

function plugin(cl) {
    let disposed = false

    function state() {
        const plugins = cl.getPlugins()
        const settings = cl.getConfiguration()
        const pick = ({ name, displayName, description }) => ({ name, displayName, description })
        return {
            key: (cl.host.entryKeys?.() ?? []).map((key) => symbols(normalizeKey(key) ?? key))[0] ?? "",
            permissions: cl.host.permissions?.list() ?? [],
            programs: plugins.filter((each) => cl.setting(`${each.name}.enabled`) !== false)
                .flatMap((each) => each.requires.filter(({ met, optional }) => !met && !optional).map(({ title, hint }) => ({ ...pick(each), title, hint }))),
            // Off as shipped, whether it is on by now or not.
            optional: settings.filter(({ key, default: shipped }) => key.endsWith(".enabled") && shipped === false).map(({ key }) => {
                const found = plugins.find((each) => `${each.name}.enabled` === key)
                return { ...pick(found), key, on: cl.setting(key) === true }
            }).sort((a, b) => a.displayName.localeCompare(b.displayName)),
        }
    }

    const does = {
        set: ({ key, value }) => {
            if (!state().optional.some((each) => each.key === key)) throw new Error(`There is no switch for "${key}" here`)
            return cl.executeCommand("settingswindow.set", { key, value: value === true })
        },
        permission: ({ id }) => cl.host.permissions.request(id),
        copy: ({ name, title }) => cl.executeCommand("system.copy", { text: cl.getPlugins().find((each) => each.name === name)?.requires.find((each) => each.title === title)?.hint ?? "" }),
        settings: () => cl.executeCommand("settingswindow.open"),
        documentation: () => cl.executeCommand("system.open", { target: "https://saemeon.github.io/CommandLayer.spoon2/use-search.html" }),
        close: () => cl.host.welcomeWindow.close(),
    }

    /** Answers one message of the page. */
    function handle(text) {
        try {
            const message = JSON.parse(text)
            if (message?.do === "state") return { state: JSON.stringify(state()) }
            if (!Object.hasOwn(does, message?.do)) throw new Error("The page asked for something unknown")
            does[message.do](message)
            return { done: true }
        } catch (error) {
            return { error: error.message }
        }
    }

    const open = () => { if (!cl.host.welcomeWindow.open()) cl.alert("The start page needs macOS 26 or later") }

    // The launcher writes this file once the plugins have loaded, so it is missing on the very first start only.
    const isFirstStart = cl.host.readUserFile?.("settings.schema.json") === null

    // The settings are known only after every plugin has loaded.
    cl.host.after?.(0, () => {
        if (disposed || !cl.host.welcomeWindow) return
        cl.host.welcomeWindow.connect(handle)
        if (isFirstStart) open()
    })

    return {
        name: "welcome", displayName: "Welcome", version: "0.1.1",
        description: "The start page. Shows the permissions macOS has given, the programs that are missing and the plugins you can switch on. It opens by itself once, on the very first start.",
        categories: ["The Launcher"],
        commands: [{ id: "welcome.open", title: "Welcome", category: "Help", icon: { symbol: "house" }, run: open }],
        dispose() {
            disposed = true
            cl.host.welcomeWindow?.disconnect(handle)
        },
    }
}

module.exports = plugin
