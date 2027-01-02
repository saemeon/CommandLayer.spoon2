// The kernel: registries for what plugins declare, the picker session and the argument
// loop. It never touches `hs`; everything it needs from the world comes through `host`.
// The contract is docs/write/reference.md.

"use strict"

const when = require("./when.js")
const match = require("./match.js")
const synonyms = require("./synonyms.js")
const performanceStore = require("./performance.js")
const settingsFile = require("./settings.js")
const kernelSettings = require("./kernelsettings.js")
const declarations = require("./declaration.js")
const { check, OF_LAUNCHER } = require("./checks.js")
const { themeOf } = require("./theme.js")
const schema = require("./schema.js")
const pickerFields = require("./pickers.js")
const requiresStore = require("./requires.js")
const { symbols, signs } = require("../lib/chord.js")

/**
 * @typedef {object} Row A row of a picker. Every row is an item: a thing with a `kind`.
 * @property {string} label
 * @property {string} [description] The second line
 * @property {string} [kind] What the item is: app, folder, window
 * @property {string} [id] What tells this item from others of its kind
 * @property {string} [command] The command picking the row runs
 * @property {Record<string, any>} [args] Arguments for that command
 * @property {string} [picker] A picker picking the row opens, with the row as its item
 * @property {string[]} [keywords] Matched beside the label
 * @property {boolean} [alwaysShow] Kept whatever is typed
 * @property {boolean} [first] A search's row that goes above the matching rows
 * @property {boolean} [enabled] False for a row that cannot be picked
 * @property {string} [when] The row is shown only while this clause holds
 * @property {string} [section] The heading it stands under while nothing is typed
 * @property {string} [keys] The first keys of a sequence: picking the row shows what follows them
 * @property {any} [icon] Whatever the host draws as the row's image
 * @property {string} [completion] What the text typed for its source can be completed to, such as the whole path of a folder
 * @property {any} [value] In a question: the answer, in place of the row itself
 * @property {string} [key] What the row's history is kept under; `kind:id` when absent
 * @property {string} [mnemonic] The letter that picks the row in a presenter with keys
 * @property {boolean} [repeat] True when a held key picks the row again
 * @property {"close" | "stay" | "back"} [after] In place of its command's `after`
 * @property {boolean} [typed] Set by the kernel on the row made from typed text
 * @property {string} [sent] A text that the row's command gets
 * @property {boolean} [textCommand] Set by the kernel on a row that runs a command with the typed text
 */

/**
 * @typedef {object} PresenterView
 * @property {string} placeholder
 * @property {string} query
 * @property {{ label: string, description?: string, icon?: any, enabled: boolean, kind?: string,
 *   id?: string, section?: string, positions?: number[], keybinding?: string[] }[]} rows What to draw,
 *   all of it and in this order. `positions` are the places in `label` of the letters the query
 *   matched, `keybinding` the signs of its keys for a presenter that `drawsKeys`.
 * @property {number} selected The row to highlight
 * @property {number} [delay] Seconds to wait before it is drawn, for the guide to keys
 * @property {boolean} [selectQuery] The query is from last time: typing replaces it
 * @property {string} [screen] The setting `quickOpen.screen`, when it is not the default
 * @property {Record<string, string | number>} [style] The setting `quickOpen.style` and the presenter's own, when they say something
 * @property {{ extends: any, colors?: Record<string, string> }} theme The theme of the launcher (`core/theme.js`)
 * @property {(index: number) => { text: string, buttons: { id: string, label: string, keys: string[] }[] }} [footer] For a presenter
 *   that `drawsFooter`: what to say below the rows while the row at this place is highlighted
 * @property {(index: number) => string | null} [hint] For a presenter that `drawsHint`: the whole text that the one in the field
 *   can be completed to while the row at this place is highlighted
 * @property {PresenterView} [over] The view this one belongs to, such as that of the row whose actions these are. A presenter
 *   that can leaves it on the screen behind this one, and draws this one small. For any other it is a level like the rest
 */

/**
 * @typedef {object} Presenter What draws the picker. One is active for the whole launcher.
 * @property {string} [displayName] Its name for a person
 * @property {boolean} [keysOnly] It draws keys and takes no text
 * @property {boolean} [listsOnly] It draws the lists that name it, and no question
 * @property {boolean} [drawsKeys] It draws the key of a row itself. Otherwise the key is in the description
 * @property {boolean} [drawsChecks] It draws a checkbox for a row whose `picked` is true or false, and stays open when such a row is picked
 * @property {boolean} [drawsHint] It draws the rest of a word behind the text, from the `hint` of the view
 * @property {boolean} [ownsArrows] The arrow keys to the left and to the right go through its rows
 * @property {boolean} [drawsFooter] It has a line below the rows, for the `footer` of the view
 * @property {((id: string, index: number) => void) | null} [onButton] Set by the kernel; called with the `id` of a button of the footer that was clicked, and the highlighted row
 * @property {() => boolean} [isAvailable] Whether it can draw now. The launcher's own draws in its place when not
 * @property {() => Record<string, any>} [style] Its own settings, put over the style all presenters share
 * @property {(view: PresenterView) => void} show Opens the picker, or draws a new level in the open one
 * @property {(view: PresenterView) => void} update Draws the open level again
 * @property {() => void} hide Closes the picker, and reports nothing
 * @property {() => number} highlighted The index of the highlighted row
 * @property {((query: string) => void) | null} onQuery Set by the kernel; called with the text typed
 * @property {((index: number, modifiers: string[]) => void) | null} onPick Set by the kernel
 * @property {((reason: "escape" | "away") => void) | null} onDismiss Set by the kernel
 * @property {((index: number) => void) | null} [onHighlight] Set by the kernel; called with the row that is highlighted now
 * @property {(content: { text?: string, image?: string, icon?: any } | null) => void} [preview] Shows this beside the
 *   rows, or nothing. A presenter without it shows no preview
 * @property {() => void} [escape] Closes as escape does, for a host whose escape key is a hotkey
 * @property {(style: Record<string, any>, appearance: "light" | "dark", theme: any) => string | null} [picture] How it looks with
 *   this style, as the address of an image, for the settings. Nothing is opened. Null when it cannot make one now
 */

/**
 * @typedef {object} Ranker What orders the rows. It keeps its own numbers; the kernel saves them.
 * @property {string} [displayName] Its name for a person
 * @property {(found: { row: Row, key: string, score: number }[], text: string) => { row: Row, key: string, score: number, section?: string }[]} rank
 *   Returns the same entries in order. They come with the best match first; `score` is 1 for the best and 0 with no text.
 *   An entry may have a `section` for its row, when the rows of a section are together
 * @property {(key: string, text: string) => void} [picked] A row was picked. `text` is empty when the row was not found by it
 * @property {(key?: string) => void} [forget] Forgets a row, or every row
 * @property {() => any} [save] What to keep, as JSON
 * @property {(saved: any) => void} [load] Gets back what `save` gave; undefined at first
 */

/**
 * @typedef {object} Host What the kernel needs from the world.
 * @property {(name: string) => boolean} [hasProgram] Whether a command line tool is on the PATH
 * @property {Presenter} presenter The presenter used when no other is chosen, or the chosen one fails
 * @property {() => number} now Milliseconds since the epoch
 * @property {(text: string) => void} alert
 * @property {(level: string, text: string) => void} log
 * @property {(command: string, args: string[], options?: object) => Promise<{ code: number, stdout: string, stderr: string }>} exec
 * @property {{ get: (key: string) => Promise<string | null>, ask: (key: string, title: string, description?: string) => Promise<boolean>, delete: (key: string) => boolean }} [secrets] Needed once a plugin declares a secret setting
 * @property {(state: object) => void} [saveState]
 * @property {(open: boolean) => void} [onOpenChange]
 * @property {(chords: string[]) => void} [onListKeys] Called with the arrow keys the launcher takes from the list now
 * @property {(seconds: number, fn: () => void) => void} [after] A timer; without one a search source's `delay` is not waited
 */

// The result of a command whose conditions in `requires` cannot be met.
const HELD = Symbol("held")
// For how long rows that are listed outside the launcher wait for slow context keys.
const ROWS_SECONDS = 1
// For how long the rows of the text before stay while a search works: without them the list would flicker.
const OLD_ROWS_SECONDS = 0.5
// Picks a row and keeps nothing of it.
const WITHOUT_HISTORY = "quickOpen.acceptWithoutHistory"
const IN_BACKGROUND = "quickOpen.acceptInBackground"
/** The key of the second thing to do with a row, which stands below the rows. */
const SECOND = "cmd+enter"
const SELECTION_MODE = "quickOpen.toggleSelectionMode"

const CLOSE = "close"
const STAY = "stay"
const POP = "pop"
const BACK = "back"

// The arrow keys pass over a row faster than this, and it needs no preview then.
const PREVIEW_SECONDS = 0.1


// The texts that arrow up brings back. A longer one is not kept.
const INPUTS = 100
const INPUT_LENGTH = 500
// Keys the list needs itself: the launcher has them only while one of its bindings applies.
const LIST_KEYS = ["up", "down"]

// How much reaches the console: each level with the ones before it.
const LOG_LEVELS = ["off", "error", "info"]

// An extension can throw or reject with anything, also with a text or with nothing.
const messageOf = (error) => String(error?.message || error || "no reason was given")
const stackOf = (error) => error?.stack ?? messageOf(error)
const isThenable = (value) => value !== null && typeof value === "object" && typeof value.then === "function"
// A chord that opens another picker replaces every level: `{ replace: { picker, query } }`.
const isReplace = (result) => result !== null && typeof result === "object" && "replace" in result
const list = (value) => value === undefined || value === null ? [] : Array.isArray(value) ? value : [value]

/**
 * Fills `${name}` and `${name.field}` from values.
 * @param {string} text
 * @param {Record<string, any>} values
 * @returns {string}
 */
function template(text, values) {
    return text.replace(/\$\{([\w.]+)\}/g, (_, path) => {
        let value = values
        for (const part of path.split(".")) value = value?.[part]
        return value === undefined || value === null ? "" : String(value)
    })
}

/**
 * The key a row's history is kept under.
 * @param {Row} row
 * @returns {string}
 */
function rowKey(row) {
    return row.key ?? `${row.kind ?? "row"}:${row.id ?? row.label}`
}

/**
 * Creates a kernel.
 * @param {Host} host
 * @param {{ state?: any }} [options] `state` is what the host last saved
 */
function create(host, options = {}) {
    /** @type {((cl: object) => any)[]} */
    const factories = []
    /** @type {Map<string, any>} */
    const plugins = new Map()
    /** @type {Map<string, any>} */
    const commands = new Map()
    /** @type {Map<string, any>} */
    const sources = new Map()
    // Every plugin with its name, its description and the pickers it declares, one that is switched off too.
    /** @type {{ name: string, displayName: string, description: string, categories: string[], permissions: Record<string, string>, privacy: string, author: string, version: string, links: Record<string, string>, requires: string[], context: Record<string, any>, presets: { title: string, settings: Record<string, any> }[], files: Record<string, any>, pickers: { name: string, title: string }[] }[]} */
    let described = []
    /** @type {Map<string, () => string | null>} What reads the file of a plugin, by the plugin's name */
    const sourceTexts = new Map()
    /** @type {Map<string, Presenter>} */
    const presenters = new Map()
    /** @type {Map<string, string>} The plugin that brought each presenter */
    const presenterPlugins = new Map()
    /** @type {Map<string, Ranker>} */
    const rankers = new Map()
    /** @type {Map<string, (row: any) => any>} What shows a row of a kind */
    const previews = new Map()
    /** @type {Map<string, (icon: any) => any>} */
    const iconThemes = new Map()
    /** @type {Presenter} The presenter of the open session */
    let active = host.presenter
    /** @type {Map<string, any>} */
    const pickers = new Map()
    /** @type {Map<string, any>} */
    const contextKeys = new Map()
    /** @type {Map<string, any>} */
    const staticContext = new Map()
    /** @type {WeakMap<object, { values: Map<string, any>, pending: Map<string, Promise<any>> }>} */
    const contextState = new WeakMap()
    /** @type {Record<string, settingsFile.SettingDeclaration>} */
    let declared = {}
    /** @type {Record<string, string>} Settings that there were, with what took their place */
    let ended = {}
    /** @type {Record<string, any>} */
    let settings = {}
    let matcher = match.create()
    /** @type {Record<string, string | number>} */
    let style = {}
    /** @type {{ plugin: string, get: () => any } | null} The plugin that says which theme the launcher has */
    let themeFrom = null
    /** What a typed text is as an item, as a plugin says. */
    let typedKind = ""
    /** @type {Map<string, string>} The other kind that an item of a kind counts as too */
    const otherKinds = new Map()
    /** @type {settingsFile.Keybinding[]} */
    let keybindings = []
    let removedKeybindings = []
    /** @type {settingsFile.Problem[]} */
    let problems = []
    // What was used before, as `saveState` gave it to the host.
    let saved = options.state
    const textsOf = (state) => list(state?.inputs).filter((text) => typeof text === "string")
    /** @type {Record<string, any>} What each ranker keeps, by its name */
    let rankings = { ...options.state?.rankings }
    /** @type {string[]} The texts something was picked with, the latest last */
    let inputs = textsOf(options.state)
    /** @type {{ picker: string, query: string, at: number } | null} What was typed when the launcher was closed without a pick */
    let abandoned = null
    const performance = performanceStore.create()
    let logLevel = "info"
    /** @type {Record<string, any>} What settings.json holds, before the defaults */
    let written = {}
    /** @type {any} The open launcher, or null */
    let session = null
    /** @type {Set<string> | null} The context keys read while a source runs */
    let reading = null

    const log = (level, text) => {
        // A level that is not known is an error's.
        const rank = Math.max(LOG_LEVELS.indexOf(level), 1)
        if (rank <= LOG_LEVELS.indexOf(logLevel)) host.log(level, text)
    }

    const problem = (source, message) => { problems.push({ source, message }) }

    // ----- settings ------------------------------------------------------------------

    // What the settings that name a picker, a presenter or an icon theme can hold now, for an editor
    // to offer. A presenter with keys only cannot take text, so it is no choice for the launcher itself.
    function withChoices() {
        const choices = {
            "quickOpen.defaultPicker": [...pickers.keys()],
            "quickOpen.iconTheme": ["", ...iconThemes.keys()],
            "quickOpen.ranker": ["", ...rankers.keys()],
            "quickOpen.guidePresenter": [...presenters].filter(([, presenter]) => !presenter.listsOnly).map(([name]) => name),
            "quickOpen.presenter": [...presenters].filter(([, presenter]) => !presenter.keysOnly && !presenter.listsOnly).map(([name]) => name),
        }
        // No name is a choice only while no plugin brings a default.
        for (const key of ["quickOpen.guidePresenter", "quickOpen.presenter"]) if (declared[key]?.default === "") choices[key].unshift("")
        const presenterLabel = (name) => name ? presenters.get(name)?.displayName ?? name : "The launcher's own"
        const labels = {
            "quickOpen.defaultPicker": (name) => pickers.get(name)?.title ?? name,
            "quickOpen.iconTheme": (name) => name || "SF Symbols",
            "quickOpen.ranker": (name) => name ? rankers.get(name)?.displayName ?? name : "By match alone",
            "quickOpen.guidePresenter": presenterLabel,
            "quickOpen.presenter": presenterLabel,
        }
        const drawing = ["", ...presenters.keys()]
        const lists = {
            properties: Object.fromEntries([...pickers.values()].map((picker) => [picker.name, { description: picker.description ?? picker.title ?? picker.name }])),
            additionalProperties: pickerFields.schemaFor({
                sources: [...sources.keys()], presenters: drawing, presenterLabels: drawing.map(presenterLabel),
            }),
        }
        return Object.fromEntries(Object.entries(declared).map(([key, declaration]) => [key, key === "pickers" ? { ...declaration, ...lists } :
            choices[key] ? { ...declaration, enum: choices[key], enumItemLabels: choices[key].map(labels[key]) } : declaration]))
    }

    /**
     * Returns a setting's value.
     * @param {string} key `<plugin>.<key>`
     * @returns {any}
     */
    function setting(key) {
        return settings[key]
    }

    // ----- context -------------------------------------------------------------------

    /**
     * Takes a snapshot of the context. A key is computed when it is first read.
     * @returns {Record<string, any>}
     */
    function makeContext() {
        const ctx = {}
        const state = { values: new Map(), pending: new Map() }
        contextState.set(ctx, state)
        for (const [key, declaration] of contextKeys) {
            if (declaration.item) continue
            Object.defineProperty(ctx, key, {
                enumerable: true,
                get() {
                    reading?.add(key)
                    if (state.values.has(key)) return state.values.get(key)
                    if (state.pending.has(key)) return undefined
                    if (declaration.when && !when.evaluate(declaration.when, lookup(ctx))) {
                        state.values.set(key, undefined)
                        return undefined
                    }
                    let value
                    const started = host.now()
                    const taken = () => performance.add(`context key ${key}`, host.now() - started)
                    try {
                        value = declaration.get(ctx)
                    } catch (error) {
                        log("error", `context key ${key}: ${messageOf(error)}`)
                    }
                    if (!isThenable(value)) {
                        taken()
                        state.values.set(key, value)
                        return value
                    }
                    const mine = Promise.resolve(value).catch((error) => {
                        log("error", `context key ${key}: ${messageOf(error)}`)
                    }).then((late) => {
                        taken()
                        // Forgotten meanwhile, it says how things were before.
                        if (state.pending.get(key) !== mine) return late
                        state.values.set(key, late)
                        state.pending.delete(key)
                        contextResolved(ctx, key)
                        return late
                    })
                    state.pending.set(key, mine)
                    return undefined
                },
            })
        }
        return ctx
    }

    // They are read again at the next use, since a command may have changed what they report.
    function forgetKeys(ctx, keys) {
        const state = contextState.get(ctx)
        for (const key of keys) { state?.values.delete(key); state?.pending.delete(key) }
    }

    /**
     * Returns a context key's value once it is known.
     * @param {Record<string, any>} ctx
     * @param {string} key
     * @returns {Promise<any>}
     */
    function contextValue(ctx, key) {
        const value = lookup(ctx)(key)
        const pending = contextState.get(ctx)?.pending.get(key)
        return pending ?? Promise.resolve(value)
    }

    /**
     * Builds the function a `when` clause reads keys through.
     * @param {Record<string, any>} ctx
     * @param {Row | null} [item] The row the clause is about
     * @param {Record<string, any>} [local] Keys only this moment knows
     * @returns {(key: string) => any}
     */
    function lookup(ctx, item = null, local = null) {
        return (key) => {
            if (local && key in local) return local[key]
            if (key === "viewItem") return item?.kind
            if (key.startsWith("config.")) return settings[key.slice(7)]
            const declaration = contextKeys.get(key)
            if (declaration?.item) {
                if (!item) return undefined
                try {
                    return declaration.get(ctx, item)
                } catch (error) {
                    log("error", `context key ${key}: ${messageOf(error)}`)
                    return undefined
                }
            }
            if (declaration) return ctx[key]
            if (item && key in item) return item[key]
            return staticContext.get(key)
        }
    }

    // A key that resolves late: ask again the sources that read it, and draw again.
    function contextResolved(ctx, key) {
        if (!session || session.ctx !== ctx) return
        session.resolved.push(key)
        // The commands a picker names are no source, and show the state too.
        if (session.level?.shownSpec?.commands) session.level.combined = null
        redraw()
    }

    // ----- plugins -------------------------------------------------------------------

    /**
     * Adds a plugin. It is loaded by the next `start()`.
     * @param {(cl: object) => any} factory A function that returns the plugin's declaration
     */
    function use(factory) {
        factories.push(factory)
    }

    function facade(plugin) {
        return {
            host,
            exec: (command, args, opts) => host.exec(command, args, opts),
            alert: (text) => host.alert(text),
            log: (level, text) => log(level, `${plugin.name}: ${text}`),
            setting: (key) => settings[key.includes(".") ? key : `${plugin.name}.${key}`],
            secrets: {
                get: async (key) => {
                    const name = `${plugin.name}.${key}`
                    if (!declared[name]?.secret) throw new Error(`"${name}" is not declared as a secret setting`)
                    return await host.secrets?.get(name) ?? undefined
                },
            },
            invalidate: (name) => {
                if (name !== undefined) invalidate(name)
                else for (const source of [...sources.values()]) if (source.plugin === plugin.name) invalidate(source.name)
            },
            executeCommand,
            setContext: (key, value) => { staticContext.set(key, value); redraw() },
            contextValue: (ctx, key) => contextValue(ctx, key),
            theme,
            problem: (message) => {
                problem(plugin.name ? `plugin ${plugin.name}` : "plugin", message)
                if (!plugin.name) plugin.unnamed.push(problems[problems.length - 1])
            },
            getCommands: () => [...commands.values()],
            getPickers: () => [...pickers.values()],
            getSources: () => [...sources.values()],
            getPlugins: () => described.map(({ context, ...each }) => ({ ...each, requires: needsOf({ ...each, context }) })),
            // The file of a plugin as text, if the host gives it, for what its comment says.
            getPluginSource: (name) => sourceTexts.get(name)?.() ?? "",
            // The context keys that say how to change what they report, with what each said last.
            getStates: () => changeable().map(([key, { title, command, args, hint }]) => ({ key, title: title ?? key, command, args, hint, value: requires.last(key), isChanging: requires.isChanging(key) })),
            readStates: async () => { await Promise.all(changeable().map(([key]) => requires.read(key))) },
            ensure: (clauses) => requires.ensure(clauses),
            getRows: rowsOf,
            // What can draw, with a picture of it as it is set now.
            getPresenters: () => [...presenters].map(([key, presenter]) => ({
                name: key, plugin: presenterPlugins.get(key), isActive: presenter === defaultPresenter(),
                ...(presenter.picture && { picture: (/** @type {"light" | "dark"} */ appearance) => presenterOf(key)?.picture?.(styleOf(presenter), appearance, theme()) ?? null }),
            })),
            getKeybindings: () => keybindings.slice(),
            getRemovedKeybindings: () => removedKeybindings.slice(),
            explainKey,
            getProblems: () => problems.slice(),
            getRunning: () => [...running],
            isOpen: () => session !== null,
            getConfiguration: () => Object.entries(withChoices()).sort(([a], [b]) => a.localeCompare(b))
                .map(([key, declaration]) => ({ ...declaration, key, value: settings[key], modified: key in written })),
            getContextKeys: () => [...new Set([...[...contextKeys].filter(([, entry]) => !entry.item).map(([key]) => key), ...staticContext.keys()])].sort(),
            getPerformance: () => performance.timings(),
            resetPerformance: () => performance.reset(),
            getLogLevels: () => LOG_LEVELS.slice(),
            getLogLevel: () => logLevel,
            setLogLevel: (level) => { if (LOG_LEVELS.includes(level)) logLevel = level },
        }
    }

    // Instant context keys, such as whether a program is there, are read once for each open launcher.
    /** @type {Map<string, any>} */
    const instants = new Map()

    function readInstantly(key, entry) {
        try {
            const value = entry.get({})
            return isThenable(value) ? undefined : value
        } catch (error) {
            log("error", `context key ${key}: ${messageOf(error)}`)
            return undefined
        }
    }

    function instantValue(key) {
        if (!instants.has(key)) instants.set(key, readInstantly(key, contextKeys.get(key)))
        return instants.get(key)
    }

    // Whether a condition can be judged while a list is drawn. One that a command can make true is not judged then.
    function isInstant(clause, entryOf = (key) => contextKeys.get(key)) {
        const keys = when.keys(clause)
        return keys.length > 0 && keys.every((key) => entryOf(key)?.instant && !entryOf(key).command)
    }
    const holdsWith = (clause, valueOf) => when.keys(clause).every((key) => valueOf(key) !== undefined) && when.evaluate(clause, valueOf)

    // The first condition that does not hold now, of a plugin and of its command.
    const lacking = (clauses) => clauses.find((clause) => isInstant(clause) && !holdsWith(clause, instantValue))
    const requiredByPlugin = (name) => plugins.get(name)?.requires ?? []
    const conditionsOf = (command) => [...requiredByPlugin(command.plugin), ...requiredBy(command)].flatMap(when.parts)

    // What a plugin needs to be there, for the pages that list the plugins, also those that are off.
    function needsOf({ requires: clauses, context }) {
        const entryOf = (key) => contextKeys.get(key) ?? context[key]
        const valueOf = (key) => readInstantly(key, entryOf(key))
        const need = (clause, optional) => {
            const entry = entryOf(when.keys(clause)[0])
            return { title: entry.title ?? clause, hint: entry.hint, met: holdsWith(clause, valueOf), optional }
        }
        const named = clauses.flatMap((clause) => when.keys(clause))
        return [
            ...clauses.filter((clause) => isInstant(clause, entryOf)).map((clause) => need(clause, false)),
            ...Object.entries(context).filter(([key, entry]) => entry.instant && entry.hint && !named.includes(key)).map(([key]) => need(key, true)),
        ]
    }

    const changeable = () => [...contextKeys].filter(([, { item, command, hint }]) => !item && (command || hint)).sort(([, a], [, b]) => Number(Boolean(b.command)) - Number(Boolean(a.command)))

    const requires = requiresStore.create({
        entryOf: (key) => contextKeys.get(key),
        // In a context of its own, so that nothing read before counts.
        read: (key) => contextValue(makeContext(), key),
        run: async (id, args, changing) => {
            const ended = { done: false, result: undefined, reason: "" }
            await runCommand(null, id, args, { via: "call", ended, changing })
            const { code, stderr, stdout } = ended.result ?? {}
            if (ended.done && !code) return ""
            return ended.reason || String(stderr || stdout || "").trim().split("\n").pop() || `${commands.get(id)?.title ?? id} did not work`
        },
        after: (seconds, fn) => host.after(seconds, fn),
        now: () => host.now(),
        alert: (text) => host.alert(text),
    })

    const CHECK_SECONDS = 5
    // True or false by the exit code, and nothing when the command line does not end.
    async function checkLine(line) {
        const stopper = new AbortController()
        host.after(CHECK_SECONDS, () => stopper.abort())
        const { code } = await host.exec("/bin/sh", ["-c", line], { signal: stopper.signal })
        return stopper.signal.aborted ? undefined : code === 0
    }

    function addOwnContextKeys() {
        for (const [key, { check, ...entry }] of Object.entries(settings.contextKeys)) {
            if (contextKeys.has(key)) problem("settings.json", `contextKeys: there is a context key "${key}" already`)
            else contextKeys.set(key, { ...entry, get: () => checkLine(check), plugin: "settings.json" })
        }
    }

    // What a command requires: `<command>.requires` in settings.json stands for what its plugin declares.
    /** @type {Map<string, string[]>} */
    const ownRequires = new Map()
    /** @type {Set<string>} The commands that wait for what they require */
    const waiting = new Set()
    const requiredBy = (command) => ownRequires.get(command.id) ?? command.requires ?? []

    // Takes these settings out of the others, which are declared one by one.
    function takeRequires(values) {
        ownRequires.clear()
        return Object.fromEntries(Object.entries(values).filter(([key, value]) => {
            if (!key.endsWith(settingsFile.REQUIRES_SUFFIX) || declared[key]) return true
            const fits = schema.clean(value, settingsFile.REQUIRES, key)
            for (const message of fits.mistakes) problem("settings.json", message)
            if ("value" in fits) ownRequires.set(key.slice(0, -settingsFile.REQUIRES_SUFFIX.length), fits.value)
            return false
        }))
    }

    const owns = (plugin, id) => declarations.owns(plugin.name, id)

    const ofPluginOff = (id) => described.some((plugin) => settings[`${plugin.name}.enabled`] === false && owns(plugin, id))
    const isOff = (id) => settings["quickOpen.without"].includes(id)

    // The person enters a secret setting with a command, as it is in no file.
    function secretCommands(name, { displayName = name, configuration = {} }) {
        return Object.entries(configuration).filter(([, { secret }]) => secret).flatMap(([key, { description }]) => {
            const title = schema.words(key)
            const id = title.replaceAll(" ", "")
            const full = `${name}.${key}`
            return [{
                id: `${name}.set${id}`, title: `Set ${title}…`, category: displayName, icon: { symbol: "key" },
                run: async () => { if (await host.secrets?.ask(full, `${displayName}: ${title}`, description)) host.alert(`${displayName}: ${title} is saved in the Keychain`) },
            }, {
                id: `${name}.remove${id}`, title: `Remove ${title}`, category: displayName, icon: { symbol: "trash" },
                confirm: `Remove ${displayName}: ${title} from the Keychain?`,
                run: () => { host.alert(host.secrets?.delete(full) ? `${displayName}: ${title} is removed` : `${displayName}: ${title} was not set`) },
            }]
        })
    }

    function loadPlugin(factory, raw) {
        // `unnamed`: the problems reported while it loads, before its name is known.
        const plugin = { name: "", declaration: null, unnamed: [] }
        const cl = facade(plugin)
        let declaration
        try {
            declaration = factory(cl)
        } catch (error) {
            problem("plugin", `a plugin did not load: ${messageOf(error)}`)
            return
        }
        const name = declaration?.name
        if (typeof name !== "string" || name === "") {
            problem("plugin", "a plugin has no name")
            return
        }
        for (const entry of plugin.unnamed) entry.source = `plugin ${name}`
        if (plugins.has(name)) {
            problem(`plugin ${name}`, "the name is used twice")
            return
        }
        plugin.name = name
        const where = `plugin ${name}`
        declaration = declarations.withPanel(declarations.readable(declaration, (message) => problem(where, message)), cl, (message) => problem(where, message))
        plugin.declaration = declaration
        // What draws with the presenter the kernel falls back on cannot be off, nor what says so itself.
        const needed = declaration.needed === true || Object.values(declaration.presenters ?? {}).includes(host.presenter)
        const shipsOn = declaration.configurationDefaults?.[`${name}.enabled`] !== false
        // Up to 0.101 it was one program, as an object.
        const wrongForm = declaration.requires !== undefined && !Array.isArray(declaration.requires)
        if (wrongForm) problem(where, 'requires: must be a list of conditions, such as ["toolInstalled"], with the context key declared in context')
        plugin.requires = wrongForm ? [] : (declaration.requires ?? []).flatMap(when.parts)
        const requiredTitles = plugin.requires.flatMap((clause) => when.keys(clause)).map((key) => declaration.context?.[key]?.title ?? key)
        if (!needed) declared[`${name}.enabled`] = { type: "boolean", default: shipsOn, description: `Switches ${declaration.displayName ?? name} on.${declaration.description ? ` ${declaration.description}` : ""}${requiredTitles.length ? ` Requires ${requiredTitles.join(", ")}.` : ""}` }
        if (typeof factory.readSource === "function") sourceTexts.set(name, factory.readSource)
        described.push({ name, displayName: declaration.displayName ?? name, description: declaration.description ?? "", categories: declaration.categories ?? [], permissions: declaration.permissions ?? {}, privacy: declaration.privacy ?? "", author: declaration.author ?? "", version: declaration.version ?? "", links: declaration.links ?? {}, requires: plugin.requires, context: Object.fromEntries(Object.entries(declaration.context ?? {}).filter(([, entry]) => entry)), presets: declaration.presets ?? [], files: declaration.files ?? {}, pickers: (declaration.pickers ?? []).map((picker) => ({ name: picker.name, prefix: picker.prefix, title: picker.title ?? picker.name, description: picker.description ?? "" })) })
        for (const [key, value] of Object.entries(declaration.configuration ?? {})) {
            const wrong = schema.secretMistake(value)
            if (wrong) problem(where, `${name}.${key}: ${wrong}`)
            declared[`${name}.${key}`] = value.secret ? { ...value, default: undefined } : value
        }
        Object.assign(ended, declaration.endedSettings)
        const wish = raw[`${name}.enabled`]
        if (!needed && !(typeof wish === "boolean" ? wish : shipsOn)) return
        plugins.set(name, plugin)
        for (const [key, value] of Object.entries(declaration.configurationDefaults ?? {})) {
            plugin.defaults = { ...(plugin.defaults ?? {}), [key]: value }
        }
        const parts = declarations.checked(declaration, (message) => problem(where, message))
        for (const command of parts.commands) {
            if (commands.has(command.id)) problem(where, `the command "${command.id}" is there twice`)
            commands.set(command.id, { ...command, plugin: name })
        }
        for (const command of secretCommands(name, declaration)) {
            if (commands.has(command.id)) problem(where, `the command "${command.id}" is the launcher's own, for a secret setting`)
            commands.set(command.id, { ...command, plugin: name })
        }
        for (const [sourceName, source] of parts.sources) sources.set(sourceName, { ...source, name: sourceName, plugin: name })
        typedKind ||= declaration.typedKind ?? ""
        for (const [kind, other] of parts.kinds) {
            if (otherKinds.has(kind) && otherKinds.get(kind) !== other) problem(where, `the kind "${kind}" counts as "${otherKinds.get(kind)}" already, by another plugin`)
            else otherKinds.set(kind, other)
        }
        // The last one counts, so that a plugin can take the place of a shipped one. It has to say so.
        const taken = (registry, what, id, entry) => { if (registry.has(id) && registry.get(id) !== entry && !entry.replaces) problem(where, `there is a ${what} "${id}" already; "replaces: true" takes its place`) }
        for (const [presenterName, presenter] of parts.presenters) {
            taken(presenters, "presenter", presenterName, presenter)
            presenters.set(presenterName, presenter)
            presenterPlugins.set(presenterName, name)
        }
        for (const [rankerName, ranker] of parts.rankers) {
            taken(rankers, "ranker", rankerName, ranker)
            rankers.set(rankerName, ranker)
        }
        for (const [kind, preview] of parts.previews) previews.set(kind, preview)
        for (const [themeName, iconTheme] of Object.entries(declaration.iconThemes ?? {})) iconThemes.set(themeName, iconTheme)
        if (parts.theme) {
            if (themeFrom) problem(where, `the plugin ${themeFrom.plugin} brings the theme already`)
            else themeFrom = { plugin: name, get: parts.theme }
        }
        for (const picker of parts.pickers) {
            taken(pickers, "list", picker.name, picker)
            pickers.set(picker.name, { ...picker, plugin: name })
        }
        for (const [key, entry] of parts.context) {
            if (contextKeys.has(key)) problem(where, `there is a context key "${key}" already, of the plugin ${contextKeys.get(key).plugin}`)
            else contextKeys.set(key, { ...entry, plugin: name })
        }
        const read = settingsFile.readKeybindings(declaration.keybindings ?? [], where)
        plugin.keybindings = read.entries
        problems.push(...read.problems)
    }

    /**
     * Unloads every plugin and closes the launcher.
     */
    function unloadAll() {
        hide()
        keepRanking()
        for (const plugin of [...plugins.values()].reverse()) {
            try {
                plugin.declaration.dispose?.()
            } catch (error) {
                log("error", `${plugin.name}: dispose: ${messageOf(error)}`)
            }
        }
        plugins.clear()
        commands.clear()
        sources.clear()
        described = []
        sourceTexts.clear()
        instants.clear()
        pickers.clear()
        presenters.clear()
        rankers.clear()
        previews.clear()
        iconThemes.clear()
        themeFrom = null
        typedKind = ""
        otherKinds.clear()
        contextKeys.clear()
        staticContext.clear()
        declared = {}
        ended = {}
        settings = {}
        written = {}
        keybindings = []
        problems = []
    }

    /**
     * Reads the files and loads every plugin, from nothing. Call it again after a file changed.
     * @param {{ settings?: string | null, defaultSettings?: string | null, keybindings?: string | null, state?: any, plugins?: ((cl: object) => any)[] }} [files]
     *   The files' texts, with the default profile's settings when another one is active, another history in place of the one so far, and plugins for this start only, loaded after those of `use`
     * @returns {settingsFile.Problem[]} The problems found
     */
    function start(files = {}) {
        unloadAll()
        if (files.state !== undefined) {
            saved = files.state
            rankings = { ...saved?.rankings }
            inputs = textsOf(saved)
            abandoned = null
        }
        declared = { ...kernelSettings }
        const read = settingsFile.readSettings(files.settings ?? null)
        problems.push(...read.problems)
        if (typeof files.defaultSettings === "string") {
            const ofDefault = settingsFile.readSettings(files.defaultSettings, "settings.json of the default profile")
            problems.push(...ofDefault.problems)
            read.values = settingsFile.withShared(read.values, ofDefault.values)
        }
        registerControls()
        for (const factory of [...factories, ...(files.plugins ?? [])]) {
            try {
                loadPlugin(factory, read.values)
            } catch (error) {
                problem("plugin", `a plugin did not load: ${messageOf(error)}`)
            }
        }

        const defaults = {}
        for (const plugin of plugins.values()) Object.assign(defaults, plugin.defaults ?? {})
        for (const [key, value] of Object.entries(defaults)) {
            const [wrong] = declared[key] ? schema.clean(value, declared[key], key).mistakes : [`"${key}" is not a setting`]
            if (wrong) problem("plugin", `configurationDefaults: ${wrong}`)
            else declared[key] = { ...declared[key], default: value }
        }
        // The shipped first list, also when the person opens the launcher with another one.
        const first = list(declared["quickOpen.defaultPicker"].default)
        for (const source of sources.values()) if (source.inFirstList) source.pickers = [...new Set([...list(source.pickers), ...first])]
        // A default that does not fit would reach the plugin and the settings window.
        for (const [key, declaration] of Object.entries(declared)) {
            if (declaration.default === undefined || (typeof declaration.default === "string" && declaration.default === "")) continue
            const [wrong] = schema.clean(declaration.default, declaration, key).mistakes
            if (!wrong) continue
            problem("plugin", `the default of ${wrong}`)
            declared[key] = { ...declaration }
            delete declared[key].default
        }
        // The lists come first, as another setting can name one.
        const { pickers: lists, ...others } = read.values
        const own = settingsFile.resolveSettings(lists === undefined ? {} : { pickers: lists }, { pickers: { ...declared.pickers, additionalProperties: pickerFields.SCHEMA } })
        problems.push(...own.problems)
        applyPickerSettings(own.values.pickers)
        const choices = withChoices()
        const resolved = settingsFile.resolveSettings(takeRequires(others), choices, "settings.json", ended)
        settings = { ...resolved.values, ...own.values }
        addOwnContextKeys()
        matcher = match.create({
            type: settings["quickOpen.matchType"], strictness: settings["quickOpen.matchStrictness"], smartCase: settings["quickOpen.smartCase"],
            typos: settings["quickOpen.typoTolerance"], synonyms: [...synonyms, ...settings["quickOpen.synonyms"]],
        })
        written = read.values
        problems.push(...resolved.problems)

        const entries = []
        for (const plugin of plugins.values()) entries.push(...(plugin.keybindings ?? []))
        const user = settingsFile.readKeybindings(files.keybindings ?? null, "keybindings.json")
        problems.push(...user.problems)
        entries.push(...user.entries)
        const effective = settingsFile.effectiveKeybindings(entries)
        ;({ kept: keybindings, removed: removedKeybindings } = effective)
        // Up to 0.70 the kernel kept the use itself: a ranker that knows that form takes it over.
        withRanker((ranker, name) => ranker.load?.(saved && !saved.rankings && !(name in rankings) ? saved : rankings[name]))
        style = settings["quickOpen.style"]
        check({
            commands, sources, pickers, presenters, contextKeys, staticContext, plugins, described, declared, settings, written, keybindings, ownRequires,
            idle: effective.idle, userEntries: user.entries, ofPluginOff, conditionsOf, sourcesOf, entriesOf, textArgument, list, problem,
        })
        return problems.slice()
    }

    // Pickers from settings.json: an entry changes the fields it names, a new name adds a
    // picker, and `"enabled": false` removes one.
    function applyPickerSettings(changes) {
        for (const [name, change] of Object.entries(changes)) {
            if (change.enabled === false) pickers.delete(name)
            else pickers.set(name, { ...(pickers.get(name) ?? { plugin: "settings.json" }), ...change, name })
        }
    }

    // ----- rows ----------------------------------------------------------------------

    const titleOf = (command) => command.category ? `${command.category}: ${command.title}` : command.title

    // The newest key of a command that works now. What a condition asks of the row or the list
    // is not known here, so such a key is shown.
    function firstChord(id, test, args = undefined) {
        const ofRow = (key) => ["viewItem", "activePicker", "hasQuery"].includes(key) || contextKeys.get(key)?.item
        const works = (clause) => when.evaluate(clause, test) || when.keys(clause).some(ofRow)
        // On the row of a command, return runs the command, and nothing for one kind of row.
        const found = keybindings.filter((entry) => entry.command === id && entry.chord !== "enter" && JSON.stringify(entry.args) === JSON.stringify(args) && works(entry.when)).map(({ chord }) => chord)
        // F13 to F20 come from a remote or a remapped key, as most keyboards do not have them.
        return found.findLast((chord) => !/\bf(1[3-9]|20)\b/.test(chord)) ?? found.at(-1)
    }

    /** The keys that pick a row by its place, from the first row on. One that does something else now is left out. */
    function rowChords() {
        /** @type {string[]} */
        const chords = []
        for (const entry of keybindings) {
            const index = entry.command === "quickOpen.accept" ? entry.args?.index : undefined
            if (Number.isInteger(index) && keybindings.findLast(({ chord }) => chord === entry.chord) === entry) chords[index] = entry.chord
        }
        return chords
    }

    // For a command's row: whether what it switches is on now, and its key. A state that is still being read
    // is left out, and the rows are drawn again once it is there.
    function besideCommand(command, ctx) {
        const test = lookup(ctx)
        let state
        if (command.toggled && settings["quickOpen.showToggled"]) {
            const isOn = when.evaluate(command.toggled, test)
            if (!when.keys(command.toggled).some((key) => contextState.get(ctx)?.pending.has(key))) state = isOn ? "On" : "Off"
        }
        return { description: state, keybinding: settings["quickOpen.showKeybindings"] ? firstChord(command.id, test) : undefined }
    }

    // After its command ran, a state is read anew by the lists that show it.
    function forgetToggled(command, ctx) {
        if (!command.toggled || !contextState.get(ctx)) return
        const keys = when.keys(command.toggled)
        // Also a read that is still going on: its answer is from before the command.
        forgetKeys(ctx, keys)
        for (const key of keys) contextResolved(ctx, key)
    }

    // The palette: every command with a title, unless it says `palette: false`.
    function commandRows(query, ctx) {
        const test = lookup(ctx)
        const rows = []
        for (const command of commands.values()) {
            if (!command.title || command.palette === false) continue
            if (!when.evaluate(command.when, test)) continue
            rows.push({
                kind: "command", id: command.id, label: titleOf(command).replace("${query}", "…"),
                ...besideCommand(command, ctx), keywords: [...list(command.keywords), command.id], command: command.id, icon: command.icon,
            })
        }
        // Two of one title are told apart by their ids, as VS Code does. The dots say only that one asks.
        const plain = (label) => label.replace(/…$/, "").toLowerCase()
        const count = new Map()
        rows.sort((a, b) => a.label.localeCompare(b.label))
        for (const { label } of rows) count.set(plain(label), (count.get(plain(label)) ?? 0) + 1)
        for (const row of rows) if (count.get(plain(row.label)) > 1) row.description = [row.id, row.description].filter(Boolean).join("  ")
        return rows
    }

    const textArgument = (command) => Object.values(command.args ?? {}).some((arg) => arg.text)

    function textCommandRow(command, text) {
        return {
            kind: "command", id: command.id, key: `text:${command.id}`, command: command.id, textCommand: true, icon: command.icon,
            label: titleOf(command).includes("${query}") ? titleOf(command).replace("${query}", () => text || "…")
                : `${titleOf(command)} ${text}`.trim(),
        }
    }

    function textCommandRows(text, ctx) {
        const test = lookup(ctx)
        const chosen = settings["quickOpen.fallbacks"].map((id) => commands.get(id)).filter(Boolean)
        return (chosen.length ? chosen : [...commands.values()])
            .filter((command) => command.title && textArgument(command) && when.evaluate(command.when, test))
            .map((command) => textCommandRow(command, text))
    }

    /** @returns {string[] | null} The kinds an argument takes, or null for any */
    const kindsOf = (spec) => spec.kind ? list(spec.kind) : when.viewItems(spec.when)

    // By its field `kind` an argument takes an item that counts as this kind too. `viewItem` is always the item's own.
    const isNamed = (spec, kind) => Boolean(kindsOf(spec)?.includes(kind))
    const fitsKind = (spec, kind) => isNamed(spec, kind) || (Boolean(spec.kind) && isNamed(spec, otherKinds.get(kind)))

    /**
     * Says whether an argument takes an item.
     * @param {any} spec The argument's declaration
     * @param {any} item
     * @param {Record<string, any>} ctx
     * @returns {boolean}
     */
    function accepts(spec, item, ctx) {
        if (!spec.kind && !spec.when) return false
        if (item === null || typeof item !== "object" || typeof item.kind !== "string") return false
        if (spec.kind && !fitsKind(spec, item.kind)) return false
        return when.evaluate(spec.when, lookup(ctx, item))
    }

    // Several items go only to an argument that says it takes them, and only when it takes each. A row that cannot be picked goes to none.
    const takes = (spec, item, ctx) => Array.isArray(item) ? Boolean(spec.canPickMany) && item.every((each) => accepts(spec, each, ctx)) : item?.enabled !== false && accepts(spec, item, ctx)
    // What `run` gets: a list for an argument that takes several, also when it is one.
    const filled = (spec, value) => spec.canPickMany && value !== undefined && value !== null ? list(value) : value

    // The commands that take an item, or several: what cmd+k offers on a row. `ofKind` leaves out those that take any item.
    function actionRows(item, ctx, ofKind = false) {
        const rows = []
        // Actions made for this item come first: a person's own are among them. They are for one item.
        for (const source of sources.values()) {
            if (source.mode !== "actions" || typeof item?.kind !== "string" || (source.kinds && !source.kinds.includes(item.kind))) continue
            try {
                const given = source.rows("", ctx, undefined, { item })
                if (isThenable(given)) { given.then(undefined, () => {}); throw new Error("the rows of an actions source cannot be a promise") }
                rows.push(...drawable(list(given), `source ${source.name}`).filter((row) => when.evaluate(row.when, lookup(ctx, item))))
            } catch (error) {
                log("error", `source ${source.name}: ${messageOf(error)}`)
            }
        }
        // Then a person's own for its kind, the others for its kind, and those for the kind that it counts as too.
        // Last what takes a row of any kind, such as giving it a key, again with a person's own before the others.
        /** @type {any[][]} */
        const places = [[], [], [], [], []]
        for (const command of commands.values()) {
            if (!command.title) continue
            const name = Object.keys(command.args ?? {}).find((n) => takes(command.args[n], item, ctx))
            if (!name || !list(item).every((each) => when.evaluate(command.when, lookup(ctx, each)))) continue
            const spec = command.args[name]
            const place = !kindsOf(spec) ? command.first ? 3 : 4 : command.first ? 0 : list(item).every((each) => isNamed(spec, each.kind)) ? 1 : 2
            places[place].push({
                kind: "command", id: command.id, key: `action:${list(item)[0].kind}:${command.id}`, label: command.title.replace("${query}", "…"),
                keywords: list(command.category), command: command.id, args: { [name]: item }, icon: command.icon,
            })
        }
        const [own, forKind, forOther, ...forAny] = places
        // Its own Copy is in place of the one of the other kind.
        rows.push(...own, ...forKind, ...forOther.filter(({ label }) => !forKind.some((each) => each.label === label)))
        return ofKind ? rows : rows.concat(...forAny)
    }

    // Whether a row runs a command that still needs a text and does not refuse this one. A check that fails, as
    // it needs an answer that comes first, is made again when the command runs.
    function takesText(row, text) {
        const spec = Object.entries(commands.get(row.command)?.args ?? {}).find(([name, arg]) => arg.text && !(name in (row.args ?? {})))?.[1]
        try {
            return Boolean(spec && !spec.validate?.(text, row.args ?? {}))
        } catch {
            return true
        }
    }

    function sourcesOf(spec) {
        const names = list(spec.sources).filter((name) => sources.has(name))
        if (spec.name) {
            for (const source of sources.values()) {
                if (list(source.pickers).includes(spec.name) && !names.includes(source.name)) names.push(source.name)
            }
        }
        return names.filter((name) => sources.get(name).mode !== "actions" && !list(spec.without).includes(name))
    }

    function needOf(row) {
        const command = commands.get(row.command)
        return lacking(command ? conditionsOf(command) : requiredByPlugin(pickers.get(row.picker)?.plugin))
    }

    // What cannot work yet says so and comes last, whatever was typed. A list of named commands keeps its order.
    function withMissingLast(rows, spec, positions) {
        if (!rows.some(needOf)) return rows
        const marked = rows.map((row) => {
            const need = needOf(row)
            if (!need) return row
            const shown = { ...row, description: `Needs ${requires.nameOf(need)}`, keybinding: undefined }
            if (positions.has(row)) positions.set(shown, positions.get(row))
            return shown
        })
        return spec.commands ? marked : [...marked.filter((row) => !needOf(row)), ...marked.filter(needOf)]
    }

    // The rows of a source as they are now, for what lists them outside the launcher.
    /** @returns {Promise<any[]>} */
    async function rowsOf(name) {
        const source = sources.get(name)
        if (source?.mode !== "list") return []
        const ctx = makeContext()
        const read = () => source.rows("", ctx, new AbortController().signal, {})
        let rows = await read()
        // Nothing draws these rows again, so a `when` clause that reads a slow key gets its value first.
        const pending = contextState.get(ctx)?.pending
        if (pending?.size) {
            await Promise.race([Promise.all(pending.values()), new Promise((resolve) => { host.after?.(ROWS_SECONDS, () => resolve(undefined)) })])
            rows = await read()
        }
        return Array.isArray(rows) ? rows : []
    }

    // ----- the picker session --------------------------------------------------------

    const entriesOf = (spec) => list(spec.commands).map((entry) => typeof entry === "string" ? { command: entry } : entry ?? {})

    // The rows of a picker that names its commands: each command as it is, with what the
    // entry changes, or another picker, which goes back to this one.
    /** @returns {any[]} */
    function namedRows(spec, ctx) {
        return entriesOf(spec).flatMap(({ command: id, picker, args, title, icon, mnemonic, after, repeat, when: clause }, index) => {
            if (picker) {
                const target = pickers.get(picker)
                return target ? /** @type {any[]} */ ([{ kind: "picker", id: picker, key: `view:${spec.name}:${index}`, picker, mnemonic, label: title ?? target.title ?? picker, icon, when: clause }]) : []
            }
            const command = commands.get(id)
            return command ? [{
                kind: "command", id, key: `view:${spec.name}:${index}`, command: id, args, mnemonic, after, repeat, when: clause && command.when ? `(${clause}) && (${command.when})` : clause ?? command.when,
                label: title ?? (command.title ?? id).replace("${query}", "…"), icon: icon ?? command.icon, ...besideCommand(command, ctx),
            }] : []
        })
    }

    /** @returns {any} */
    function newLevel(spec, extra = {}) {
        return {
            spec, switches: false, answering: false, selecting: false, query: "",
            lists: new Map(), searches: new Map(), picked: new Map(), shown: [], drawnQuery: null, ...extra,
        }
    }

    // Which picker a level shows: its own, or the one whose prefix the text starts with.
    function effective(level) {
        if (level.switches) {
            let best = null
            for (const picker of pickers.values()) {
                if (picker.prefix && level.query.startsWith(picker.prefix)
                    && (!best || picker.prefix.length > best.prefix.length)) best = picker
            }
            if (best) return { spec: best, text: level.query.slice(best.prefix.length) }
            let own = null
            for (const command of commands.values()) {
                if (command.prefix && !isOff(command.id) && level.query.startsWith(command.prefix)
                    && (!own || command.prefix.length > own.prefix.length)) own = command
            }
            if (own) {
                const placeholder = Object.values(own.args ?? {}).find((arg) => arg.text)?.placeholder ?? String(own.title ?? "").replace("${query}", "…")
                return { spec: { name: own.id, command: own.id, placeholder }, text: level.query.slice(own.prefix.length) }
            }
        }
        return { spec: level.spec, text: level.query }
    }

    // The rows that can be drawn and found. Another one would stop a list that it shares with others.
    function drawable(rows, place) {
        const given = Array.isArray(rows) ? rows : []
        const good = given.filter((row) => typeof row?.label === "string")
        if (good.length < given.length) log("error", `${place}: ${given.length - good.length} of ${given.length} rows have no label`)
        return good
    }

    function ask(level, name, text, ctx) {
        const source = sources.get(name)
        const search = source.mode === "search"
        const states = search ? level.searches : level.lists
        let state = states.get(name)
        // An invalidate while another level was on top (a question) is seen by its count.
        const count = session?.invalidated.get(name) ?? 0
        const resolved = session?.resolved ?? []
        // A context key that resolved since, and that this source read, makes its rows old too.
        const late = state && resolved.slice(state.resolved).some((key) => state.reads.has(key) || list(source.uses).includes(key))
        if (state && !state.stale && !late && state.count === count && (!search || state.query === text)) return
        state?.controller.abort()
        // `of` is the text that the rows were found for.
        const keepsRows = !search || state?.of === text || text.trim() !== ""
        state = { rows: keepsRows ? state?.rows ?? [] : [], of: state?.of, pending: true, stale: false, count, resolved: resolved.length, query: text, controller: new AbortController(), reads: new Set() }
        states.set(name, state)
        const land = (rows) => {
            if (state.controller.signal.aborted || states.get(name) !== state) return false
            state.rows = drawable(rows, `source ${name}`)
            state.of = text
            state.pending = false
            // The rows of a search are not among the ones that are ranked.
            if (!search) level.combined = null
            performance.add(`source ${name}`, host.now() - started)
            return true
        }
        const redrawAnswered = () => {
            if (session?.level !== level || !session.resolve) return
            level.isAnswer = search
            redraw()
        }
        let started = 0
        const call = (waited) => {
            started = host.now()
            let result
            reading = state.reads
            try {
                // `given` is what is known here: the answers before a question, or the row that opened the picker.
                result = source.rows(search ? text : "", ctx, state.controller.signal, level.given ?? {})
            } catch (error) {
                log("error", `source ${name}: ${messageOf(error)}`)
                result = []
            } finally {
                reading = null
            }
            if (!isThenable(result)) {
                if (land(result) && waited) redrawAnswered()
                return
            }
            if (search && state.rows.length && state.of !== text) host.after?.(OLD_ROWS_SECONDS, () => {
                if (!state.pending || state.controller.signal.aborted) return
                state.rows = []
                redrawAnswered()
            })
            Promise.resolve(result).catch((error) => {
                log("error", `source ${name}: ${messageOf(error)}`)
                return []
            }).then((rows) => {
                if (land(rows)) redrawAnswered()
            })
        }
        // A search waits for a pause in the typing before it asks.
        if (search && source.delay > 0 && text !== "" && host.after) {
            host.after(source.delay, () => { if (!state.controller.signal.aborted && states.get(name) === state) call(true) })
        } else {
            call(false)
        }
    }

    // Asks the ranker the person chose. One that fails is a problem shown, and the better match comes first then.
    function withRanker(ask) {
        const name = settings["quickOpen.ranker"]
        const ranker = rankers.get(name)
        if (!ranker) return undefined
        try {
            return ask(ranker, name)
        } catch (error) {
            problem("ranker", `the ranker "${name}" failed: ${messageOf(error)}`)
            log("error", `ranker ${name}: ${stackOf(error)}`)
            rankers.delete(name)
            return undefined
        }
    }

    const keepRanking = () => withRanker((ranker, name) => { rankings[name] = ranker.save?.() })

    /** @returns {any[]} The rows that match, in the ranker's order. One it leaves out comes last. */
    function ordered(rows, text, { positions = undefined, guessed = false, sections = undefined, isOrdered = false } = {}) {
        const matched = guessed ? matcher.guess(rows, text) : matcher.find(rows, text, positions, isOrdered)
        const found = matched.map(({ row, score }) => ({ row, key: rowKey(row), score }))
        const ranked = withRanker((ranker) => ranker.rank([...found], text).map((entry) => { if (entry.section) sections?.set(entry.row, entry.section); return entry.row }))
        const rest = found.map((entry) => entry.row)
        if (!ranked) return rest
        const known = new Set(rest)
        return [...new Set([...ranked.filter((row) => known.has(row)), ...rest])]
    }

    // Puts the rows of a section together, the sections as their source gave them.
    function bySection(rows, given) {
        if (!given.some((row) => row.section)) return rows
        const names = [...new Set(given.map((row) => row.section))]
        return [...rows].sort((a, b) => names.indexOf(a.section) - names.indexOf(b.section))
    }

    // Works out the rows a level shows for what is typed.
    function compose(level) {
        const ctx = session.ctx
        const { spec, text } = effective(level)
        if (level.shownSpec !== spec) {
            for (const state of level.searches.values()) state.controller.abort()
            level.searches.clear()
            level.combined = null
            level.shownSpec = spec
        }
        const names = sourcesOf(spec)
        for (const name of names) ask(level, name, text, ctx)

        const local = { activePicker: spec.name, hasQuery: text.trim() !== "" }
        const without = list(spec.without)
        const visible = (row) => !without.includes(row.command) && !(row.kind === "command" && isOff(row.command)) && !without.includes(row.picker) && (!row.when || when.evaluate(row.when, lookup(ctx, row, local)))
            && (!spec.accept || spec.accept(row))
        const listNames = names.filter((name) => level.lists.has(name))
        if (!level.combined) {
            const fixed = typeof spec.rows === "function" ? spec.rows() : list(spec.rows)
            const given = listNames.flatMap((name) => level.lists.get(name).rows)
            level.combined = fixed.concat(namedRows(spec, ctx), spec.change ? given.flatMap(spec.change) : given)
        }
        const isGiven = spec.order === "given" || Boolean(spec.commands)
        const seen = new Set()
        const rows = []
        // The answer of a search changes nothing in the rows that are ranked, so these keep their order.
        const kept = level.isAnswer && level.ranking?.of === level.combined && level.ranking.text === text ? level.ranking : null
        level.isAnswer = false
        const positions = level.positions = kept?.positions ?? new Map()
        // The ranker's headings. A row with a heading of its own source has it in the row.
        const headings = level.headings = kept?.headings ?? new Map()
        const hasSections = level.combined.some((row) => row.section)
        const ranked = hasSections ? undefined : headings
        const inOrder = (options = {}) => {
            level.ranking = { of: level.combined, text, positions, headings, rows: kept?.rows ?? ordered(level.combined, text, { sections: ranked, ...options }) }
            return level.ranking.rows
        }
        const add = (row, extra) => {
            const key = rowKey(row)
            if (seen.has(key) || !visible(row)) return false
            seen.add(key)
            rows.push(extra ? { ...row, ...extra } : row)
            return true
        }

        if (spec.command) {
            add(textCommandRow(commands.get(spec.command), text.trim()))
        } else if (text.trim() === "") {
            for (const section of list(spec.sections)) {
                if (!when.evaluate(section.when, lookup(ctx, null, local))) continue
                let count = 0
                for (const row of level.lists.get(section.source)?.rows ?? []) {
                    if (count >= (section.limit ?? 3)) break
                    if (add(row, section.title ? { section: section.title } : null)) count++
                }
            }
            for (const row of isGiven ? level.combined : bySection(inOrder(), level.combined)) add(row)
        } else {
            for (const name of names) {
                for (const row of level.searches.get(name)?.rows ?? []) if (row.first) add(row)
            }
            for (const row of inOrder({ positions, isOrdered: isGiven || hasSections })) add(row)
            for (const row of level.combined) if (row.alwaysShow) add(row)
        }
        for (const name of names) {
            for (const row of level.searches.get(name)?.rows ?? []) add(row)
        }
        if (spec.text && text.trim() !== "") {
            const reason = spec.validate?.(text.trim())
            rows.unshift({ label: text.trim(), description: reason || spec.placeholder, value: text.trim(), typed: true, key: "typed" })
        }
        const pending = level.waiting || names.some((name) => (level.lists.get(name) ?? level.searches.get(name))?.pending)
        const none = rows.length === 0 && text.trim() !== ""
        if (none && !pending) for (const row of ordered(level.combined, text, { guessed: true })) add(row)
        if (none && spec.textCommands === "fallback") {
            for (const row of textCommandRows(text.trim(), ctx)) add(row)
        }
        if (rows.length === 0 && pending) rows.push({ label: "Searching…", enabled: false, key: "busy" })
        if (rows.length === 0 && spec.empty) rows.push({ label: spec.empty, enabled: false, key: "empty" })
        return { spec, text, rows }
    }

    // What the chosen icon theme draws for an icon; the icon itself where the theme has nothing.
    // The icon it replaces goes along, for a host that cannot draw the theme's.
    function themed(icon) {
        const name = settings["quickOpen.iconTheme"]
        if (!icon || !name) return icon
        const once = (message) => { if (!problems.some((entry) => entry.message === message)) problem("settings.json", message) }
        const theme = iconThemes.get(name)
        if (!theme) return icon
        try {
            const own = theme(icon)
            return own ? { ...own, fallback: icon } : icon
        } catch (error) {
            once(`the icon theme "${name}" failed: ${messageOf(error)}`)
            return icon
        }
    }

    // What a pick does to the launcher when it does not close it: it leads to more rows, or stays.
    function nextOf(row) {
        if (row.picker || row.keys || row.command === "quickOpen") return "level"
        return (row.after ?? commands.get(row.command)?.after) === STAY ? "stay" : undefined
    }

    /** The whole text that Tab makes of the one in the field, or null: to the prefix of a list or a command, or what the row's source says. */
    function completionOf(level, row) {
        if (!row || !level?.query.trim()) return null
        const ofCommand = row.kind === "command" && !isOff(row.command) ? commands.get(row.command)?.prefix : undefined
        const whole = row.completion !== undefined ? level.query.slice(0, level.query.length - (level.text ?? "").length) + row.completion
            : !level.switches ? undefined : row.command === "quickOpen" ? row.args?.query : pickers.get(row.picker)?.prefix ?? ofCommand
        return whole && whole.length > level.query.length && whole.toLowerCase().startsWith(level.query.toLowerCase()) ? whole : null
    }

    /** The key entry that says what return does with a row, if there is one. In a question return is the answer, and an action is run. */
    function returnEntry(level, row) {
        const entry = level.answering || level.actions ? null : resolveKey("enter", row)
        return entry?.command === "quickOpen.accept" ? null : entry
    }

    const shortTitle = (id) => id === "quickOpen.showActions" ? "Commands" : id === "quickOpen" ? "Open" : commands.get(id)?.title?.replace(/…$/, "")

    // What return does with a row, in a word or two.
    function accepting(level, row) {
        const entry = returnEntry(level, row)
        if (entry && ![IN_BACKGROUND, WITHOUT_HISTORY].includes(entry.command)) return shortTitle(entry.command) ?? "Run"
        if (nextOf(row) === "level" || row.command?.startsWith("quickOpen")) return "Open"
        // An action and a command are their own title, which stands in the row.
        if (level.actions || row.kind === "command") return "Run"
        return shortTitle(row.command) ?? "Open"
    }

    // Whether its rows have a checkbox. Return ticks one, and in a question it is the answer. A panel of keys has no way to say that one is done.
    const isSelecting = (level) => Boolean(level?.selecting) && !active.keysOnly

    /** The commands that the person wants below the rows, each with the `id` of its button. */
    const footerCommands = () => settings["quickOpen.footerCommands"]
        .map((entry) => typeof entry === "string" ? { command: entry } : entry)
        .filter(({ command }) => commands.has(command))
        .map((entry) => ({ ...entry, id: entry.args ? `${entry.command} ${JSON.stringify(entry.args)}` : entry.command }))

    // Whether a command below the rows can do something now: one that takes an item has to take this one.
    function worksOn({ command: id, args = {} }, level, row) {
        if (id === "quickOpen.showActions" && level.actions) return false
        const command = commands.get(id)
        const ctx = session?.ctx
        const items = Object.entries(command.args ?? {}).filter(([name, spec]) => (spec.kind || spec.when) && !(name in args))
        return when.evaluate(command.when, lookup(ctx, row)) && (!items.length || items.some(([, spec]) => accepts(spec, row, ctx)))
    }

    function footerButton({ id, command, title, args }, level, row) {
        const isAccept = id === "quickOpen.accept"
        const chord = isAccept ? "enter" : firstChord(command, lookup(session?.ctx, row), args)
        const own = isAccept ? accepting(level, row) : shortTitle(command)
        return { id, label: title ?? own, keys: chord ? signs(chord) : [] }
    }

    /** The key that begins the selection mode, and selects a row in a question for several answers. */
    const tickChord = () => firstChord(SELECTION_MODE, lookup(session?.ctx))

    /** What stands below the rows: which list it is or how many are selected, and the keys that help now. */
    function footerOf(level, index) {
        const row = level.shown[index]
        const isFirst = level.spec.name === settings["quickOpen.defaultPicker"]
        const text = isSelecting(level) || level.picked.size ? `${level.picked.size} selected` : level.spec.step ?? (isFirst ? "" : level.spec.title ?? "")
        if (!row || row.enabled === false) return { text, buttons: [] }
        if (level.answering) return { text, buttons: [
            { id: "quickOpen.accept", label: level.picked.size ? "Done" : "Choose", keys: ["↩"] },
            ...(level.canPickMany ? [{ id: SELECTION_MODE, label: level.picked.has(rowKey(row)) ? "Deselect" : "Select", keys: signs(tickChord() ?? "") }] : []),
        ] }
        // The selection mode keeps its own line, as it says how to end it.
        const wanted = isSelecting(level) ? [] : footerCommands()
        if (wanted.length) return { text, buttons: wanted.filter((entry) => worksOn(entry, level, row)).map((entry) => footerButton(entry, level, row)) }
        const more = level.actions ? undefined : firstChord("quickOpen.showActions", lookup(session?.ctx))
        const actions = more ? [{ id: "quickOpen.showActions", label: "Commands", keys: signs(more) }] : []
        if (isSelecting(level)) return { text, buttons: [
            { id: "quickOpen.accept", label: level.picked.has(rowKey(row)) ? "Deselect" : "Select", keys: ["↩"] }, ...actions,
            { id: "quickOpen.back", label: "Cancel", keys: ["esc"] },
        ] }
        const entry = level.actions ? null : resolveKey(SECOND, row)
        const second = entry && commands.has(entry.command) && worksOn(entry, level, row) ? [{ id: SECOND, label: shortTitle(entry.command) ?? "Run", keys: signs(SECOND) }] : []
        return { text, buttons: [{ id: "quickOpen.accept", label: accepting(level, row), keys: ["↩"] }, ...second, ...actions] }
    }

    function draw(level, first) {
        // Shown again after another level, a level takes up the row it was left on.
        const before = first ? level.left : level.shown[active.highlighted()]
        const { spec, text, rows: composed } = compose(level)
        // A list that is reached by its prefix is drawn by its own presenter too, if one can type in it.
        const own = presenterOf(spec.presenter)
        const isOwn = Boolean(own && (spec === level.spec || !own.keysOnly))
        const presenter = isOwn ? own : defaultPresenter()
        level.presenter = isOwn ? spec.presenter : undefined
        const opens = first || presenter !== active
        if (presenter !== active) {
            hidePresenter()
            attach(presenter)
        }
        level.compact = settings["quickOpen.compact"] && Boolean(level.switches) && !level.expanded && level.query === "" && !spec.presenter && spec.name === settings["quickOpen.defaultPicker"]
        const rows = level.compact ? [] : withMissingLast(composed, spec, level.positions)
        let selected = 0
        // The same text drawn again (rows landing late, an invalidate, a return) keeps the highlight.
        if (before && level.drawnQuery === level.query) {
            const index = rows.findIndex((row) => rowKey(row) === rowKey(before))
            if (index >= 0) selected = index
        }
        level.shown = rows
        level.text = text
        level.drawnQuery = level.query
        const drawn = styleOf(active)
        const numbers = settings["quickOpen.showRowKeys"] && active.drawsKeys ? rowChords() : []
        const hasFooter = active.drawsFooter && drawn.footer !== false
        /** @type {PresenterView} */
        const view = {
            placeholder: [spec.placeholder ?? spec.title ?? "", !hasFooter && spec.step, level.canPickMany && !active.keysOnly && !hasFooter && tickChord() && `${symbols(tickChord())} selects several`].filter(Boolean).join(" · "),
            query: level.query,
            selected,
            ...(spec.delay ? { delay: spec.delay } : {}),
            ...(first && level.selectQuery ? { selectQuery: true } : {}),
            ...(settings["quickOpen.screen"] !== kernelSettings["quickOpen.screen"].default ? { screen: settings["quickOpen.screen"] } : {}),
            ...(Object.keys(drawn).length ? { style: drawn } : {}),
            theme: theme(),
            ...(level.over ? { over: level.over } : {}),
            ...(active.drawsHint ? { hint: (index) => completionOf(level, level.shown[index]) } : {}),
            ...(active.drawsFooter ? { footer: (index) => footerOf(level, index) } : {}),
            rows: rows.map((row, index) => {
                const chord = numbers[index] ?? row.keybinding
                const isText = chord && !active.drawsKeys
                const picked = isSelecting(level) && row.enabled !== false ? level.picked.has(rowKey(row)) : undefined
                const isMarked = picked && !active.drawsChecks
                const shown = { label: row.label, description: isText || isMarked ? [isMarked && "✓", row.description, isText && symbols(chord)].filter(Boolean).join("  ") : row.description, icon: themed(row.icon), enabled: row.enabled !== false }
                // Ordered by what is typed, the rows of a section are no longer together.
                // What only a richer presenter draws is there when the row has it.
                const more = { kind: row.kind, id: row.id, picked, section: level.headings.get(row) ?? (level.positions.has(row) ? undefined : row.section), keybinding: chord && !isText ? signs(chord) : undefined, mnemonic: row.mnemonic, repeat: row.repeat, next: nextOf(row), positions: level.positions.get(row) }
                for (const [key, value] of Object.entries(more)) if (value !== undefined) shown[key] = value
                return shown
            }),
        }
        level.view = view
        level.selectQuery = false
        // A panel has the arrows for its tiles, so the launcher lets go of them first.
        if (active.keysOnly) host.onListKeys?.([])
        try {
            if (opens) active.show(view)
            else active.update(view)
        } catch (error) {
            if (active === host.presenter) throw error
            dropPresenter(active, error)
            try { active.hide() } catch { /* it is broken already */ }
            attach(host.presenter)
            active.show(view)
        }
        updateListKeys(view.selected)
    }

    // The text before the one in the field, or null: only from the first row, where arrow up leads nowhere,
    // and only from an empty field or a text that was brought back itself.
    function previousInput(level, highlighted = active.highlighted()) {
        if (!level?.switches || highlighted > 0) return null
        if (level.query === "") return inputs.at(-1) ?? null
        return level.query === level.recalled ? inputs[inputs.indexOf(level.query) - 1] ?? null : null
    }

    function updateListKeys(highlighted) {
        host.onListKeys?.(session?.level && !active.keysOnly ? LIST_KEYS.filter((chord) => resolveKey(chord, session.level.shown[highlighted] ?? null, highlighted)) : [])
    }

    function redraw() {
        if (session?.level && session.resolve) draw(session.level, false)
    }

    /**
     * Shows a level and waits for what the person does.
     * @returns {Promise<{ type: string, row?: Row, text?: string, entry?: any }>} `type` is "pick",
     *   "back", "close", "key" or "redraw"
     */
    function show(current, level) {
        if (current.asking && current.asking !== level.turn) return current.asking.over.then(() => show(current, level))
        if (current.closed) return Promise.resolve({ type: CLOSE })
        current.level = level
        current.levels.add(level)
        return new Promise((resolve) => {
            current.resolve = resolve
            draw(level, true)
        })
    }

    // Questions take turns. The command that asks has the turn until it has all its answers, and the others wait for
    // `over`. What is opened inside a question has the turn of that question, its `parent` when it asks itself.
    function takeTurn(current, parent) {
        const turn = { parent, isOver: false, over: null, end: () => {} }
        turn.over = new Promise((resolve) => {
            turn.end = () => {
                turn.isOver = true
                while (current.asking?.isOver) current.asking = current.asking.parent
                resolve(undefined)
            }
        })
        current.asking = turn
        return turn
    }

    function settle(outcome) {
        const resolve = session?.resolve
        if (!resolve) return false
        const level = session.level
        if (level) level.left = outcome.row ?? level.shown[active.highlighted()] ?? null
        session.resolve = null
        resolve(outcome)
        return true
    }

    function openSession(ctx) {
        instants.clear()
        session = { ctx: ctx ?? makeContext(), first: null, level: null, levels: new Set(), resolve: null, closed: false, isOwn: false, invalidated: new Map(), resolved: [], running: 0, asking: null }
        attach(defaultPresenter())
        host.onOpenChange?.(true)
        return session
    }

    // One that needs what is not loaded cannot draw now.
    function presenterOf(name) {
        const presenter = presenters.get(name)
        try {
            return presenter && presenter.isAvailable?.() !== false ? presenter : undefined
        } catch (error) {
            dropPresenter(presenter, error)
            return undefined
        }
    }
    // A presenter that fails is a problem shown, and the built-in one takes over.
    function dropPresenter(presenter, error) {
        const name = [...presenters].find(([, each]) => each === presenter)?.[0]
        problem("presenter", `the presenter "${name}" failed: ${messageOf(error)}`)
        presenters.delete(name)
    }
    // One that fails to hide must not keep the keys of the launcher.
    function hidePresenter() {
        try {
            active.hide()
        } catch (error) {
            if (active === host.presenter) log("error", `the launcher did not hide: ${messageOf(error)}`)
            else dropPresenter(active, error)
        }
    }
    function styleOf(presenter) {
        try {
            return { ...style, ...presenter.style?.() }
        } catch (error) {
            // It can still draw, without settings of its own.
            problem("presenter", `the style of a presenter failed: ${messageOf(error)}`)
            presenter.style = undefined
            return { ...style }
        }
    }
    function theme() {
        try {
            return themeOf(themeFrom?.get(), style)
        } catch (error) {
            problem(`plugin ${themeFrom?.plugin}`, `theme: ${messageOf(error)}`)
            themeFrom = null
            return themeOf(undefined, style)
        }
    }
    const defaultPresenter = () => presenterOf(settings["quickOpen.presenter"]) ?? host.presenter

    // What the presenter shows beside the rows now, or is about to: the row's key, or null.
    let previewed = null

    function showPreview(index) {
        const presenter = active
        const current = session
        if (!settings["quickOpen.preview"] || !presenter.preview || !current?.level) return
        const row = current.level.shown[index]
        const read = row && previews.get(row.kind)
        const key = read ? rowKey(row) : null
        if (key === previewed) return
        previewed = key
        if (!read) { presenter.preview(null); return }
        const load = async () => {
            const wanted = () => previewed === key && session === current && active === presenter
            if (!wanted()) return
            let content = null
            try {
                content = await read(row)
            } catch (error) {
                log("error", `preview of ${key}: ${messageOf(error)}`)
            }
            if (wanted()) presenter.preview(content ?? null)
        }
        if (host.after) host.after(PREVIEW_SECONDS, load)
        else load()
    }

    // Makes a presenter the one that draws, and the only one the kernel listens to.
    function attach(presenter) {
        if (active !== presenter) active.onQuery = active.onPick = active.onDismiss = active.onHighlight = active.onButton = null
        active = presenter
        previewed = null
        active.onHighlight = (index) => {
            updateListKeys(index)
            showPreview(index)
        }
        active.onQuery = (query) => {
            if (!session?.level) return
            // Typed while a command works something out, it is there when the list comes back.
            session.level.query = query
            redraw()
        }
        active.onPick = (index, modifiers = []) => {
            const level = session?.level
            const row = level?.shown[index]
            if (!row || !session.resolve) return
            if (isSelecting(level) && !level.answering && !modifiers.length) { tick(level, row); return }
            if (modifiers.length) {
                const chord = settingsFile.normalizeChord([...modifiers, "enter"].join("+"))
                const entry = resolveKey(chord, row)
                // A question takes its answer as with return alone, whatever the key does with such a row in a list.
                const isAnswer = level.answering && (!entry?.command.startsWith("quickOpen") || [IN_BACKGROUND, WITHOUT_HISTORY].includes(entry.command))
                if (entry && !isAnswer) { perform(entry, row); return }
            }
            // In a question, what was selected is the answer, whichever row is highlighted.
            if (row.enabled === false && !(level.answering && level.picked.size)) { settle({ type: "redraw" }); return }
            settle({ type: "pick", row, text: level.text })
        }
        active.onButton = (id, index) => {
            const row = session?.level?.shown[index]
            if (!row || !session.resolve) return
            if (id === "quickOpen.accept") acceptRow(index)
            else if (id === SECOND) active.onPick(index, ["cmd"])
            else perform(footerCommands().find((entry) => entry.id === id) ?? { command: id }, row)
        }
        active.onDismiss = (reason) => {
            // A picked command still works something out: there is no step to go back from.
            if (!session?.resolve) { hide(); return }
            if (reason !== "away" && leaveSelection(session?.level)) { settle({ type: "redraw" }); return }
            settle({ type: reason === "away" ? CLOSE : BACK })
        }
    }

    function closeSession(current) {
        if (!current || current.closed) return
        current.closed = true
        current.levels.forEach(abortLevel)
        while (current.asking) current.asking.end()
        // The text of the first list is for the next time, unless it was used.
        const { first } = current
        if (first) abandoned = first.query.trim() && first.query !== first.used ? { picker: first.spec.name, query: first.query, at: host.now() } : null
        if (session === current) {
            session = null
            hidePresenter()
            if (active !== host.presenter) active.onQuery = active.onPick = active.onDismiss = active.onHighlight = active.onButton = null
            host.onListKeys?.([])
            host.onOpenChange?.(false)
        }
        const resolve = current.resolve
        current.resolve = null
        resolve?.({ type: CLOSE })
    }

    function abortLevel(level) {
        for (const state of [...level.lists.values(), ...level.searches.values()]) state.controller.abort()
    }

    /**
     * Closes the launcher, every level at once.
     */
    function hide() {
        closeSession(session)
    }

    // Shows a level until it is left. Returns "back", "close" or `{ replace }`.
    async function navigate(current, level) {
        if (level.switches) current.first = level
        for (;;) {
            const outcome = await show(current, level)
            if (outcome.type === BACK) { abortLevel(level); return BACK }
            if (outcome.type === CLOSE) return CLOSE
            if (outcome.type === "redraw") continue
            const result = outcome.type === "key"
                ? await handleKey(current, level, outcome)
                : await activate(current, level, outcome.row, outcome.text)
            if (result === CLOSE || isReplace(result)) return result
            if (result === POP) { abortLevel(level); return BACK }
        }
    }

    // The text has led to something, so it does not come back at the next opening.
    const useText = ({ first }) => { if (first) first.used = first.query }

    const saveState = () => { keepRanking(); host.saveState?.({ rankings, inputs }) }

    function remember(level, row, typed) {
        // The text only for rows that it was matched with: a web search is not a pick for its text.
        withRanker((ranker) => ranker.picked?.(rowKey(row), level.combined?.includes(row) ? typed : ""))
        if (level.switches && typed && level.query.length <= INPUT_LENGTH) inputs = [...inputs.filter((each) => each !== level.query), level.query].slice(-INPUTS)
        saveState()
    }

    // `after` is what happens to the launcher in place of what the row or its command says.
    // `quiet` keeps nothing of the pick: no use for the ranking, no text, and no plugin is told.
    async function activate(current, level, row, text, after = undefined, quiet = false) {
        if (level.picked.size) return showActions(current, row)
        if (row.command === WITHOUT_HISTORY) return activate(current, level, row.args.row, row.args.text, after, true)
        const typed = (text ?? "").trim()
        const entry = returnEntry(level, row)
        if (entry?.command === WITHOUT_HISTORY) quiet = true
        // One that runs a command counts once that runs, as its question can be left.
        const id = entry && ![WITHOUT_HISTORY, IN_BACKGROUND].includes(entry.command) ? entry.command : row.picker || row.keys ? undefined : row.command
        const isRun = id && !/^quickOpen(\.|$)/.test(id) && !settings["quickOpen.countUnfinished"]
        if (!isRun && !quiet) remember(level, row, typed)
        const used = isRun && !quiet ? () => remember(level, row, typed) : undefined
        if (entry?.command === IN_BACKGROUND) after ??= STAY
        else if (entry && entry.command !== WITHOUT_HISTORY) {
            return entry.command.startsWith("quickOpen") ? handleKey(current, level, { entry, row, picked: true })
                : runCommand(current, entry.command, entry.args, { item: row, via: "id", after, quiet, used, level })
        }
        if (row.picker) {
            const spec = pickers.get(row.picker)
            if (!spec) { host.alert(`There is no picker "${row.picker}".`); return STAY }
            const result = await navigate(current, newLevel(spec, { given: { item: row }, turn: level.turn }))
            return result === BACK ? STAY : result
        }
        if (row.keys) return navigate(current, guideLevel(current, row.keys))
        // A row with nothing of its own to do shows what can be done with it.
        if (!row.command) return actionRows(row, current.ctx).length && !level.actions ? showActions(current, row) : STAY
        if (row.command === "quickOpen" || row.command.startsWith("quickOpen.")) {
            if (!level.actions) useText(current)
            return handleKey(current, level, { entry: { command: row.command, args: row.args }, row, picked: true })
        }
        return runCommand(current, row.command, row.args, { ...(row.textCommand ? { text } : { item: row }), ...(row.sent ? { text: row.sent } : {}), row, via: "pick", after, quiet, used, level })
    }

    // The keys that can follow the ones pressed: each runs its command, or leads on to more keys.
    function guideLevel(current, keys) {
        const pickerOf = (args) => pickers.get(args?.picker) ?? [...pickers.values()].find((each) => each.prefix && each.prefix === args?.query)
        /** @param {{ command: string, args?: any }} entry */
        const nameOf = ({ command: id, args }) => (id === "quickOpen" && pickerOf(args)?.title) || (commands.get(id)?.title ?? id).replace("${query}", "…")
        const steps = new Map()
        for (const entry of keybindings) {
            if (!entry.chord.startsWith(`${keys} `) || !commands.has(entry.command)) continue
            if (entry.when && !when.evaluate(entry.when, lookup(current.ctx))) continue
            const [step, ...more] = entry.chord.slice(keys.length + 1).split(" ")
            const group = more.length ? steps.get(step)?.group ?? [] : null
            group?.push(nameOf(entry))
            steps.set(step, { entry, group })
        }
        const named = new Map(Object.entries(settings["quickOpen.keyGroups"]).map(([key, group]) => [settingsFile.normalizeKey(key), group]))
        const rows = [...steps].map(([step, { entry, group }]) => {
            const row = { kind: "command", key: `keys:${keys} ${step}`, mnemonic: step }
            if (group) return { ...row, keys: `${keys} ${step}`, label: named.get(`${keys} ${step}`)?.title ?? `${group.join(", ")}…`, icon: named.get(`${keys} ${step}`)?.icon ?? { symbol: "ellipsis" } }
            const command = commands.get(entry.command)
            return { ...row, id: command.id, command: command.id, args: entry.args, when: command.when, label: nameOf(entry), icon: command.icon }
        })
        return newLevel({
            placeholder: named.get(keys)?.title ?? symbols(keys), rows, empty: "No key follows this one here",
            presenter: settings["quickOpen.guidePresenter"], delay: settings["quickOpen.guideDelay"],
        })
    }

    // What draws the actions and questions of a level: the same, or the launcher's own where a list has one for its rows only.
    const presenterFor = (level) => presenters.get(level?.presenter)?.listsOnly ? undefined : level?.presenter

    // What an action is for: the selected rows, or the highlighted one.
    function chosen(level, row) {
        const picked = [...level?.picked.values() ?? []]
        return picked.length > 1 ? picked : picked[0] ?? row
    }

    // Selects the highlighted row, or takes it out again, and goes on to the next. False when nothing takes several of it.
    function togglePicked(level, row) {
        const key = rowKey(row)
        if (level.picked.delete(key)) return true
        if (level.answering ? !level.canPickMany : level.actions || !actionRows([row], session.ctx).length) return false
        level.picked.set(key, row)
        return true
    }

    /** Selects a row in the selection mode, or takes it out again. */
    function tick(level, row) {
        if (row.enabled !== false && !togglePicked(level, row)) host.alert(`No command takes several of these: ${row.label}`)
        // A presenter that draws no checkboxes has closed itself for the pick.
        if (active.drawsChecks) draw(level, false)
        else settle({ type: "redraw", row })
    }

    /** Begins the selection mode, or ends it. Actions and a question have none. */
    function toggleSelectionMode(level) {
        if (!level || level.actions || level.answering) return
        if (!leaveSelection(level)) level.selecting = true
    }

    /** Ends the selection mode of a list, with what was selected. False when there was none; a question is left at once. */
    function leaveSelection(level) {
        if (!isSelecting(level) || level.answering) return false
        level.selecting = false
        level.picked.clear()
        return true
    }

    async function showActions(current, highlighted) {
        const row = chosen(current.level, highlighted)
        const rows = actionRows(row, current.ctx)
        // A row that only opens a list or the launcher's own controls leaves nothing behind but its use.
        if (rows.length && row.command && !row.command.startsWith("quickOpen") && !current.level?.answering) {
            rows.push({ key: `action:${WITHOUT_HISTORY}`, label: commands.get(WITHOUT_HISTORY).title, icon: { symbol: "eye.slash" }, command: WITHOUT_HISTORY, args: { row, text: current.level?.text ?? "" } })
        }
        const from = current.level
        if (!Array.isArray(row) && rows.length && from && !from.actions && !from.answering && !isSelecting(from) && actionRows([row], current.ctx).length) {
            const chord = settings["quickOpen.showKeybindings"] && tickChord()
            rows.push({ key: `action:${SELECTION_MODE}`, label: commands.get(SELECTION_MODE).title, icon: { symbol: "checklist" }, command: SELECTION_MODE, ...(chord ? { keybinding: chord } : {}) })
        }
        const spec = { placeholder: `Commands for ${Array.isArray(row) ? `${row.length} items` : row.label}`, rows, empty: Array.isArray(row) ? "No command takes all of these" : "No commands for this row", presenter: current.level?.actions ? presenterFor(current.level) : current.level?.presenter, order: "given" }
        // The actions of an action are a level like the rest: a panel over a panel would be too much.
        const behind = current.level?.actions ? undefined : current.level?.view
        if (behind) behind.selected = Math.max(0, current.level.shown.indexOf(highlighted))
        const result = await navigate(current, newLevel(spec, { actions: true, of: from, over: behind, turn: from?.turn }))
        return result === BACK ? STAY : result
    }

    // What can take the text that was typed: the commands for an item of kind `text`, and every row of the first list
    // that runs a command with a text. The field is free to search them.
    async function sendText(current, level) {
        const sent = (level.text ?? "").trim()
        // The field of actions and of this list searches them.
        if (!sent || level.actions) return STAY
        const rows = actionRows({ kind: typedKind, id: "typed", label: sent, text: sent }, current.ctx, true)
        const first = pickers.get(settings["quickOpen.defaultPicker"]) ?? level.spec
        const behind = level.view
        if (behind) behind.selected = active.highlighted()
        const spec = {
            placeholder: `Send “${sent}” to…`, rows, empty: "Nothing takes this text", presenter: level.presenter,
            sources: sourcesOf(first).filter((name) => sources.get(name).mode === "list"), without: first.without,
            change: (row) => takesText(row, sent) && !(row.kind === "command" && rows.some(({ command }) => command === row.command)) ? [{ ...row, sent }] : [],
        }
        const result = await navigate(current, newLevel(spec, { actions: true, over: behind, turn: level.turn }))
        return result === BACK ? STAY : result
    }

    // A key pressed while a level is shown, or a picked row that runs one of the picker's controls.
    async function handleKey(current, level, outcome) {
        const { entry, row, picked } = outcome
        const args = entry.args ?? {}
        if (entry.command === "quickOpen") {
            // What was being searched for comes along after the new prefix of a key. The text
            // before a picked row was only typed to find that row.
            const carried = !picked && level.switches && typeof args.query === "string" ? (level.text ?? "") : ""
            return { replace: { ...args, query: (args.query ?? "") + carried } }
        }
        if (entry.command === SELECTION_MODE) {
            toggleSelectionMode(level.of ?? level)
            return level.of ? POP : STAY
        }
        if (entry.command === "quickOpen.back") return leaveSelection(level) ? STAY : POP
        if (entry.command === "quickOpen.hide") return CLOSE
        if (entry.command === "quickOpen.showActions") {
            const item = chosen(level, row)
            if (!item || item.enabled === false) return STAY
            // An item in a question has its actions too; an answer such as Yes has none.
            if (level.answering && !actionRows(item, current.ctx).length) return STAY
            return showActions(current, row)
        }
        if (level.answering) return STAY
        if (entry.command === "quickOpen.sendText") return sendText(current, level)
        if (entry.command === WITHOUT_HISTORY) return !row || row.enabled === false ? STAY : activate(current, level, row, level.text, undefined, true)
        if (entry.command === IN_BACKGROUND) return !row || row.enabled === false ? STAY : activate(current, level, row, level.text, STAY)
        return runCommand(current, entry.command, entry.args, { item: chosen(level, row), via: "id", level })
    }

    // Asks for one argument. Returns `{ value }`, "back", "close" or `{ replace }`.
    async function askArgument(current, command, name, spec, values, turn, step) {
        const itemArgument = Boolean(spec.kind || spec.when)
        let names = []
        if (spec.pick) {
            for (const pick of list(spec.pick)) {
                if (sources.has(pick)) names.push(pick)
                else if (pickers.has(pick)) names.push(...sourcesOf(pickers.get(pick)))
            }
        } else if (itemArgument) {
            names = [...sources.values()]
                .filter((source) => source.kinds && (!kindsOf(spec) || source.kinds.some((kind) => fitsKind(spec, kind))))
                .map((source) => source.name)
        }
        const optionRows = (options) => drawable(list(options).map((option) => typeof option === "object" && option !== null ? option : { label: String(option), value: option }), `${command.id} ${name}`)
        const options = typeof spec.options === "function" ? spec.options(values, current.ctx) : spec.options
        const level = newLevel({
            placeholder: spec.placeholder ?? spec.title ?? (step ? name : `${command.title ?? command.id}: ${name}`), step,
            sources: names,
            rows: isThenable(options) ? [] : optionRows(options),
            accept: itemArgument ? (row) => accepts(spec, row, current.ctx) : null,
            text: Boolean(spec.text),
            // Asked at every letter, so a mistake in it is a reason under the field and no alert.
            validate: spec.validate ? (text) => {
                try { return spec.validate(text, values) } catch (error) {
                    log("error", `${command.id} ${name}: ${messageOf(error)}`)
                    return `Could not check this: ${messageOf(error)}`
                }
            } : null,
            empty: spec.empty,
            // A few answers fit where the question was asked; a search or typed text needs a field.
            presenter: names.length || spec.text ? undefined : presenterFor(current.level),
        }, { answering: true, turn, canPickMany: spec.canPickMany && !spec.text, given: { ...values }, waiting: isThenable(options), query: spec.text ? spec.value ?? "" : "" })
        if (isThenable(options)) {
            Promise.resolve(options).catch((error) => { log("error", `${command.id} ${name}: ${messageOf(error)}`); host.alert(`Could not run ${command.title ?? command.id}: ${messageOf(error)}`) }).then((late) => {
                level.spec.rows = optionRows(late)
                level.waiting = false
                level.combined = null
                if (session?.level === level) redraw()
            })
        }
        for (;;) {
            const outcome = await show(current, level)
            if (outcome.type === CLOSE) return CLOSE
            if (outcome.type === BACK) { abortLevel(level); return BACK }
            if (outcome.type === "key") {
                const result = await handleKey(current, level, outcome)
                if (result === CLOSE || isReplace(result)) return result
                if (result === POP) { abortLevel(level); return BACK }
                continue
            }
            if (outcome.type !== "pick") continue
            const row = outcome.row
            if (row.typed) {
                const reason = level.spec.validate?.(row.value)
                if (reason) { host.alert(reason); continue }
            }
            abortLevel(level)
            const answers = (level.picked.size ? [...level.picked.values()] : [row]).map((each) => "value" in each ? each.value : each)
            return { value: spec.canPickMany ? answers : answers[0] }
        }
    }

    /**
     * Runs a command through the argument loop.
     * @param {any} current The open session, or null
     * @param {string | any} asked A command's id, or a command of the moment
     * @param {Record<string, any>} [given] Arguments that were given
     * @param {{ item?: Row | Row[], row?: Row, text?: string, via?: "pick" | "id" | "call", after?: "stay", ctx?: Record<string, any>, quiet?: boolean, used?: () => void, level?: any, turn?: any, ended?: { done: boolean, result: any, reason?: string }, changing?: Set<string> }} [how]
     *   `level` is where it was picked or its key pressed, and `turn` the question that a call is inside of
     * @returns {Promise<any>} "close", "stay", "pop" or `{ replace }`
     */
    async function runCommand(current, asked, given, how = {}) {
        const command = typeof asked === "string" ? commands.get(asked) : asked
        const id = command?.id ?? asked
        if (!command) {
            host.alert(`There is no command "${id}".`)
            return STAY
        }
        // The command that changes a context key leaves its reason to the one that waits for the key.
        const refuse = (reason, text = reason) => {
            if (how.ended) how.ended.reason = reason
            if (!how.changing) host.alert(text)
        }
        // Said before any question is asked, and looked at again, as a program can come and go.
        instants.clear()
        const need = lacking(conditionsOf(command))
        if (need) { refuse(requires.refusal(need)); return STAY }
        const ctx = current?.ctx ?? how.ctx ?? makeContext()
        const names = Object.keys(command.args ?? {})
        const values = { ...(given ?? {}) }
        const questions = []
        let own = false
        const stopper = new AbortController()
        const failed = (error) => {
            log("error", `${id}: ${stackOf(error)}`)
            // The person stopped it, and knows.
            if (stopper.signal.aborted) return
            refuse(messageOf(error), `Could not run ${command.title ?? id}: ${messageOf(error)}`)
        }
        const outer = how.turn ?? how.level?.turn
        let turn = null
        // A session this run opened for its questions closes with it. A list that a key asks for instead opens.
        const leave = (result) => {
            turn?.end()
            if (own) closeSession(current)
            if (isReplace(result) && (own || how.via === "call")) { enter(result.replace); return CLOSE }
            return own ? CLOSE : result
        }
        // Before each question: once no other command asks, in the open launcher or in one of its own.
        /** @returns {Promise<void> | undefined} What to wait for, or nothing when this can ask at once */
        const ensureSession = () => {
            const asking = (current ?? session)?.asking
            if (asking && asking !== (turn ?? outer)) return asking.over.then(() => {
                // Meanwhile that launcher closed, or closes with the command that opened it.
                if (!turn && how.via === "call" && (current?.closed || current?.isOwn)) current = null
                return ensureSession()
            })
            if (!current) {
                hide()
                current = openSession(ctx)
                own = current.isOwn = true
            }
            if (turn || current.closed) return
            turn = takeTurn(current, outer)
            // A list that is open waits behind the question.
            if (how.via === "call") settle({ type: "redraw" })
        }
        const stepBack = () => {
            if (!questions.length) return false
            delete values[questions.pop()]
            return true
        }

        // Each fills one argument, also when a question is asked again.
        let item = how.item
        let text = how.text
        // What is in front, where an argument takes it.
        const inFront = async (spec) => {
            if (!spec.current || (!spec.preferCurrent && how.via === "pick")) return undefined
            const value = await contextValue(ctx, spec.current) ?? undefined
            return value !== undefined && (!(spec.kind || spec.when) || accepts(spec, value, ctx)) ? value : undefined
        }
        try { for (;;) {
            let stepped = false
            for (const name of names) {
                const spec = command.args[name]
                if (name in values) {
                    if (values[name] === item) item = null
                    values[name] = filled(spec, values[name])
                    continue
                }
                if (item && takes(spec, item, ctx)) { values[name] = filled(spec, item); item = null; continue }
                // A key means the highlighted row, and a step of `runCommands` what the one before made: when it
                // cannot be used, nothing else is taken in its place.
                if (item && how.via !== "pick" && list(item).some((each) => fitsKind(spec, each.kind))) {
                    refuse(`${command.title ?? id} does not work on ${Array.isArray(item) ? "all of these" : item.label ?? "this row"} now`)
                    return leave(STAY)
                }
                if (text && spec.text && !spec.validate?.(text, values)) { values[name] = text; text = null; continue }
                const value = spec.current ? await inFront(spec) : undefined
                if (value !== undefined) { values[name] = filled(spec, value); continue }
                if (spec.optional) continue
                const others = ensureSession()
                if (others) await others
                // Which question of how many this is, such as `Create Branch 2/3`, without those that answer themselves.
                let total = questions.length + 1
                for (const next of names.slice(names.indexOf(name) + 1)) {
                    const later = command.args[next]
                    if (next in values || later.optional || (item && takes(later, item, ctx)) || (text && later.text)) continue
                    if (!later.current || await inFront(later) === undefined) total++
                }
                const step = total > 1 ? `${(command.title ?? "").replace(/…$/, "").replace("${query}", "…")} ${questions.length + 1}/${total}`.trim() : undefined
                const answer = await askArgument(current, command, name, spec, values, turn, step)
                if (answer === CLOSE || isReplace(answer)) return leave(answer)
                if (answer === BACK) {
                    if (!stepBack()) return leave(STAY)
                    stepped = true
                    break
                }
                values[name] = answer.value
                questions.push(name)
            }
            if (stepped) continue

            const question = typeof command.confirm === "function" ? await command.confirm(values, ctx)
                : typeof command.confirm === "string" ? template(command.confirm, values) : null
            if (!question) break
            const others = ensureSession()
            if (others) await others
            const level = newLevel({ placeholder: question, presenter: presenterFor(current.level), rows: [{ label: "Yes", value: true, key: "yes" }, { label: "No", value: false, key: "no" }] }, { answering: true, turn })
            let outcome = await show(current, level)
            // A key is no answer: it leaves the question, or does nothing and the question stays.
            while (outcome.type === "key") {
                const result = await handleKey(current, level, outcome)
                if (result === CLOSE || isReplace(result)) return leave(result)
                if (result === POP) break
                outcome = await show(current, level)
            }
            if (outcome.type === CLOSE) return leave(CLOSE)
            if (outcome.type === "pick" && outcome.row.value === true) break
            // No, and escape, step back one argument and leave from the first.
            if (!stepBack()) return leave(STAY)
        } } catch (error) {
            failed(error)
            return leave(STAY)
        }
        // The person closed the launcher while this worked something out.
        if (current?.closed && (own || how.via !== "call")) return leave(CLOSE)
        turn?.end()
        if (current && how.via !== "call") useText(current)

        const after = how.after ?? how.row?.after ?? command.after ?? CLOSE
        if (current && after === CLOSE) closeSession(current)
        const start = () => {
            // Run by its key, or picked in a view or a favorite, it is used as the command too.
            const key = `command:${id}`
            how.used?.()
            if (!how.quiet && (how.via === "id" || (how.via === "pick" && how.row?.kind === "command" && rowKey(how.row) !== key))) withRanker((ranker) => ranker.picked?.(key, ""))
            if (how.via === "pick" && !how.quiet) tell("picked", { command: id, args: { ...values }, row: how.row })
            const result = command.run(values, ctx, stopper.signal)
            if (command.title && isThenable(result)) track(command, stopper, result)
            // What was selected is done with, once a command got it.
            const selected = (how.level?.of ?? how.level)?.picked
            if (selected?.size && Object.values(values).flat().some((value) => [...selected.values()].includes(value))) selected.clear()
            return result
        }
        const required = conditionsOf(command).filter((clause) => !isInstant(clause) && !when.keys(clause).some((name) => how.changing?.has(name)))
        const startWhenMet = async () => {
            // Pressed again meanwhile, it still runs once.
            if (how.via !== "call" && waiting.has(id) && required.some((clause) => when.keys(clause).some(requires.isChanging))) {
                refuse(`${command.title ?? id} is waiting already`)
                return HELD
            }
            waiting.add(id)
            const wrong = await requires.meetAll(required, how.changing).finally(() => waiting.delete(id))
            // The plugins were unloaded meanwhile.
            if (commands.get(id) !== command) return HELD
            if (wrong) { refuse(wrong); return HELD }
            forgetKeys(ctx, required.flatMap((clause) => when.keys(clause)))
            return start()
        }
        let result
        let done = true
        try {
            result = required.length ? startWhenMet() : start()
            // Picked in a launcher that stays open, a slow command is not waited for: the
            // launcher takes the next key, and the command says when its rows changed.
            if (current && !own && after !== CLOSE && how.via !== "call" && isThenable(result)) {
                current.running++
                result.catch(failed).then(() => { current.running--; forgetToggled(command, ctx) })
            }
            else {
                result = await result
                forgetToggled(command, ctx)
            }
        } catch (error) {
            failed(error)
            done = false
            // Else a caller gets the rejected promise too, and says the same mistake again.
            result = undefined
        }
        if (result === HELD) [result, done] = [undefined, false]
        if (how.ended) Object.assign(how.ended, { done, result })
        if (!current || after === CLOSE) return CLOSE
        if (own) return leave(CLOSE)
        return after === BACK ? POP : STAY
    }

    /** The commands that run now, the newest last. One is here while its promise is pending. */
    const running = new Set()

    function track({ id, title, cancellable }, stopper, result) {
        const cancel = () => { stopper.abort(); host.alert(`Stopped: ${title.replace(/…$/, "")}`) }
        const entry = { id, title, since: host.now(), ...(cancellable ? { cancel } : {}) }
        const ended = () => { running.delete(entry); tell("running", running.size) }
        running.add(entry)
        tell("running", running.size)
        result.then(ended, ended)
    }

    // Tells the plugins what a pick runs, before it runs, as a reload would unload them, and how many commands run.
    function tell(field, value) {
        for (const plugin of plugins.values()) {
            try {
                plugin.declaration[field]?.(value)
            } catch (error) {
                log("error", `${plugin.name}: ${field}: ${messageOf(error)}`)
            }
        }
    }

    /**
     * Runs a command by id. Arguments that are missing are asked for.
     * @param {string} id
     * @param {Record<string, any>} [args]
     * @returns {Promise<any>} What the command's `run` returned
     */
    async function executeCommand(id, args) {
        if (id === "quickOpen") { enter(args); return undefined }
        if (id === "quickOpen.hide") { hide(); return undefined }
        if (id === "quickOpen.accept") return acceptRow(args?.index)
        return (await call(id === "quickOpen.input" ? question(args ?? {}) : id, args)).result
    }

    // How a command ended: `done` is false when it failed or a question was left. Each call has its
    // own, since another command can end in between.
    async function call(command, args, item = undefined) {
        const ended = { done: false, result: undefined }
        // Run from inside an open launcher, the command asks in it.
        // One that runs while the list is open again asks over the list, and the list comes back.
        const over = session?.resolve && session.running > 0 && command?.id === "quickOpen.input"
        // Called while a question is worked out, or over what is open inside one, it is part of that question.
        const turn = session?.resolve && session.level?.answering ? undefined : session?.level?.turn
        await runCommand(session && (!session.resolve || over) ? session : null, command, args, { via: "call", ended, item, turn })
        return ended
    }

    // One question for a command that finds out while it runs: some text, or one of some options.
    // `value` is a text that stands in the field at first, to be changed or accepted.
    // Its result is the answer, or nothing when the question was left.
    function question({ placeholder = "", options = undefined, value = undefined }) {
        return { id: "quickOpen.input", after: STAY, args: { answer: options ? { options, placeholder } : { text: true, placeholder, value } }, run: ({ answer }) => answer }
    }

    // VS Code's `runCommands`: one after the other, until one fails. A program that ends with
    // another code than 0 has failed too. An item that one returns is for the next, as if it had been picked.
    // It says itself whether it got to the end.
    const FAILED = { code: 1 }
    async function runCommands({ commands: steps }) {
        if (!Array.isArray(steps) || !steps.length) { host.alert("runCommands: there are no commands to run"); return FAILED }
        let item
        for (const step of steps) {
            const id = step?.command ?? step
            if (!commands.has(id)) { host.alert(`There is no command "${id}".`); return FAILED }
            if (commands.get(id).keyOnly) { host.alert(`"${id}" works only as a key, not as a step of runCommands.`); return FAILED }
            if (id === "quickOpen" || id === "quickOpen.hide") { executeCommand(id, step.args); continue }
            const { done, result } = await call(id, step.args, item)
            if (!done || (typeof result?.code === "number" && result.code !== 0)) return FAILED
            item = typeof result?.kind === "string" ? result : undefined
        }
        return undefined
    }

    /** Picks a row of the open list, by its place from 0 or the highlighted one. False when there is none. */
    function acceptRow(index = active.highlighted()) {
        if (!session?.resolve || !session.level?.shown?.[index]) return false
        active.onPick?.(index, [])
        return true
    }

    // The picker's own controls are commands, so a key reaches them like any other.
    function registerControls() {
        const control = (id, title, keyOnly = true) => commands.set(id, { id, title, keyOnly, palette: false, plugin: "", after: STAY, run: () => {} })
        commands.set("runCommands", { id: "runCommands", title: "Run Several Commands", palette: false, plugin: "", run: runCommands })
        control("quickOpen.input", "Ask for a text or a choice", false)
        control("quickOpen", "Open the launcher", false)
        control("quickOpen.back", "Go back one level")
        control("quickOpen.hide", "Close the launcher", false)
        control("quickOpen.showActions", "Show the commands for the highlighted row")
        control("quickOpen.sendText", "Send the typed text to a command")
        control("quickOpen.toggleSelection", "Select the highlighted row, to act on several")
        control(SELECTION_MODE, "Select Several")
        control("quickOpen.selectAll", "Select every row that is shown")
        control("quickOpen.selectNext", "Highlight the next row")
        control("quickOpen.selectPrevious", "Highlight the row before")
        control("quickOpen.accept", "Pick the highlighted row")
        control(IN_BACKGROUND, "Pick the highlighted row and keep the launcher open")
        control(WITHOUT_HISTORY, "Run without History")
        control("quickOpen.showRows", "Show the list of a compact launcher")
        control("quickOpen.complete", "Complete the typed text")
        control("quickOpen.showPreviousInput", "Bring back the text typed before")
        commands.set("quickOpen.clearInputHistory", {
            id: "quickOpen.clearInputHistory", title: "Forget the texts typed before", palette: false, plugin: "",
            run: () => { inputs = []; saveState() },
        })
        commands.set("quickOpen.resetRanking", {
            id: "quickOpen.resetRanking", title: "Forget the use of a row, or of every row", palette: false, plugin: "",
            run: (/** @type {any} */ args) => { withRanker((ranker) => ranker.forget?.(args?.row ? rowKey(args.row) : undefined)); saveState() },
        })
        sources.set("commands", { name: "commands", plugin: "", mode: "list", rows: commandRows })
    }

    // The first level of an opening, or nothing when there is no such picker.
    function levelFor(current, request) {
        if (request.keys) return guideLevel(current, request.keys)
        const name = request.picker ?? settings["quickOpen.defaultPicker"]
        const spec = pickers.get(name)
        if (spec) return newLevel(spec, { switches: true, query: request.query ?? "", selectQuery: request.selectQuery })
        host.alert(name ? `There is no picker "${name}".` : "No picker is set as quickOpen.defaultPicker.")
        return null
    }

    // What to open: the list and the text it was closed with a moment ago, when nothing else is asked for.
    function again(args) {
        const last = abandoned
        const isRecent = last && host.now() - last.at < settings["quickOpen.preserveInput"] * 1000 && pickers.has(last.picker)
        if (!isRecent || args.keys || args.query !== undefined || (args.picker !== undefined && args.picker !== last.picker)) return args
        return { ...args, picker: last.picker, query: last.query, selectQuery: true }
    }

    /**
     * Opens the launcher and returns when it has closed.
     * @param {{ picker?: string, query?: string, keys?: string }} [args] The picker to open and the
     *   text typed into it, or the first keys of a sequence
     * @returns {Promise<void>}
     */
    async function enter(args = {}) {
        if (session) {
            if (settle({ type: "key", entry: { command: "quickOpen", args } })) return
            hide()
        }
        const current = openSession()
        let request = again(args)
        try {
            for (;;) {
                const level = levelFor(current, request)
                if (!level) break
                const result = await navigate(current, level)
                if (!isReplace(result)) break
                request = result.replace
            }
        } finally {
            closeSession(current)
        }
    }

    // ----- keys ----------------------------------------------------------------------

    function resolveKey(chord, row, highlighted = undefined) {
        const level = session?.level
        const local = level ? { activePicker: effective(level).spec.name, hasQuery: (level.text ?? "").trim() !== "", hasPreviousInput: previousInput(level, highlighted) !== null, isCompact: Boolean(level.compact), isActions: Boolean(level.actions), isSelecting: isSelecting(level), hasCompletion: completionOf(level, row) !== null } : {}
        let ctx = session?.ctx
        // While the launcher is open, an entry for the open launcher wins over a global one.
        for (const global of session ? [false, true] : [true]) {
            for (let i = keybindings.length - 1; i >= 0; i--) {
                const entry = keybindings[i]
                if (entry.chord !== chord || Boolean(entry.global) !== global) continue
                if (entry.when) {
                    ctx ??= makeContext()
                    if (!when.evaluate(entry.when, lookup(ctx, row ?? null, local))) continue
                }
                return entry
            }
        }
        return null
    }

    const chordOf = (key) => settingsFile.normalizeTap(key) ?? settingsFile.normalizeChord(key)

    /**
     * The entries of a key, and of the sequences that begin with it, the one that counts first. `fails` are the conditions
     * that do not hold now, `by` the file that took the entry away, `depends` those on a row or the open list, which cannot be told here. Null for what is no key.
     * @param {string} key The chord, in any spelling
     * @param {Record<string, any>} ctx
     */
    async function explainKey(key, ctx) {
        const chord = chordOf(key)
        if (!chord) return null
        const isOfList = (name) => OF_LAUNCHER.includes(name) || contextKeys.get(name)?.item || !(contextKeys.has(name) || staticContext.has(name) || name.startsWith("config."))
        const found = [...removedKeybindings, ...keybindings].filter((entry) => entry.chord === chord || entry.chord.startsWith(`${chord} `)).reverse()
        return Promise.all(found.map(async (entry) => {
            const clauses = entry.when ? when.parts(entry.when) : []
            await Promise.all(clauses.flatMap(when.keys).map((name) => contextValue(ctx, name)))
            const depends = clauses.filter((clause) => when.keys(clause).some(isOfList))
            return { ...entry, depends, fails: clauses.filter((clause) => !depends.includes(clause) && !when.evaluate(clause, lookup(ctx))) }
        }))
    }

    // The commands that a key held down has run, by the chord.
    const held = new Map()

    /**
     * Handles a chord that is let go: its command hears of it, if it asks to.
     * @param {string} key The chord, in any spelling
     */
    function release(key) {
        const chord = chordOf(key)
        const command = commands.get(held.get(chord))
        held.delete(chord)
        if (!command?.released) return
        try {
            command.released()
        } catch (error) {
            log("error", `${command.id}, released: ${stackOf(error)}`)
        }
    }

    /** Runs the command of a key or of a button in the open launcher, for the highlighted row. */
    function perform(entry, row) {
        const level = session.level
        const step = { "quickOpen.selectNext": 1, "quickOpen.selectPrevious": -1 }[entry.command]
        const highlight = (index) => { level.view = { ...level.view, selected: index }; active.update(level.view) }
        if (step && level?.view && session.resolve) {
            const count = level.view.rows.length
            highlight(count ? (active.highlighted() + step + count) % count : 0)
        } else if (entry.command === "quickOpen.toggleSelection" || (entry.command === SELECTION_MODE && level.canPickMany)) {
            // In a question return is the answer, so the key of the selection mode selects the row itself.
            if (!session.resolve || !row || row.enabled === false || active.keysOnly) return
            const index = active.highlighted()
            if (!togglePicked(level, row)) { if (!level.actions) host.alert(`No command takes several of these: ${row.label}`); return }
            level.selecting = true
            draw(level, false)
            highlight(Math.min(index + 1, level.shown.length - 1))
        } else if (entry.command === "quickOpen.selectAll") {
            if (!session.resolve || active.keysOnly || level.actions) return
            for (const each of level.shown) if (each.enabled !== false && !level.picked.has(rowKey(each))) togglePicked(level, each)
            if (!level.picked.size) { host.alert("No command takes several of these"); return }
            level.selecting = true
            draw(level, false)
        } else if (entry.command === SELECTION_MODE && session.resolve && !level.actions) {
            toggleSelectionMode(level)
            draw(level, false)
        } else if (entry.command === "quickOpen.showPreviousInput") {
            const text = session.resolve ? previousInput(level) : null
            if (text !== null) {
                level.query = level.recalled = text
                draw(level, true)
            }
        } else if (entry.command === "quickOpen.complete") {
            const text = session.resolve ? completionOf(level, row) : null
            if (text !== null) {
                level.query = text
                draw(level, true)
            }
        } else if (entry.command === "quickOpen.showRows") {
            level.expanded = true
            redraw()
        } else if (entry.command === "quickOpen.accept") {
            acceptRow(entry.args?.index)
        } else if (!step) {
            // While a question's command runs, the launcher takes no key.
            settle({ type: "key", entry, row })
        }
    }

    /**
     * Handles a pressed chord.
     * @param {string} key The chord, in any spelling
     * @returns {boolean} Whether an entry took the key
     */
    function press(key) {
        const chord = chordOf(key)
        if (!chord) return false
        const row = session?.level ? session.level.shown[active.highlighted()] ?? null : null
        const entry = resolveKey(chord, row)
        if (!entry) {
            if (!keybindings.some((each) => settingsFile.isSequence(each.chord) && each.chord.startsWith(`${chord} `))) return false
            enter({ keys: chord })
            return true
        }
        held.set(chord, entry.command)
        // The key that opens the launcher closes it too, as every launcher's does.
        const start = settings["quickOpen.defaultPicker"]
        if (session && entry.global && entry.command === "quickOpen" && !entry.args?.query && (entry.args?.picker ?? start) === start) {
            hide()
            return true
        }
        if (session) {
            perform(entry, row)
            return true
        }
        if (entry.command === "quickOpen") enter(entry.args ?? {})
        else runCommand(null, entry.command, entry.args, { via: "id" })
        return true
    }

    /**
     * Handles a key that edits the text, such as space, if the search field has no use for it now: space and
     * backspace in an empty field, and an arrow key at the end of the text that it leads out of.
     * @param {string} key
     * @param {{ text: string, from: number, length: number }} field What is in it, with an unfinished letter, and what is selected
     * @returns {boolean} Whether the launcher took the key. If not, it is for the field
     */
    function pressInField(key, { text, from, length }) {
        const level = session?.level
        if (!level || !session.resolve || active.keysOnly || length || text !== level.query) return false
        const isArrow = key === "left" || key === "right"
        if (isArrow ? active.ownsArrows || from !== (key === "left" ? 0 : text.length) : text !== "") return false
        return press(key)
    }

    /**
     * Lists the chords to bind.
     * @returns {{ global: string[], open: string[], taps: string[], field: string[] }} Chords that work everywhere, chords
     *   that work while the launcher is open, those for `pressInField()`, and modifiers that are a key by themselves, of both sorts
     */
    function chords() {
        const global = new Set()
        const open = new Set()
        const taps = new Set()
        const field = new Set()
        for (const { chord, global: everywhere } of keybindings) {
            if (settingsFile.normalizeTap(chord)) taps.add(chord)
            else if (settingsFile.sharesField(chord)) field.add(chord)
            else (everywhere ? global : open).add(chord.split(" ")[0])
        }
        return { taps: [...taps], field: [...field], global: [...global], open: [...open].filter((chord) => !/(^|\+)enter$/.test(chord)) }
    }

    /**
     * Says that a source's rows changed. An open picker that shows the source asks again.
     * @param {string} name The source's name
     */
    function invalidate(name) {
        if (!session) return
        session.invalidated.set(name, (session.invalidated.get(name) ?? 0) + 1)
        const level = session.level
        const state = level?.lists.get(name) ?? level?.searches.get(name)
        if (!state) return
        state.stale = true
        redraw()
    }

    /**
     * Does what the escape key does: one level back, or closed from the first.
     */
    function escape() {
        if (!session) return
        if (active.escape) active.escape()
        else active.onDismiss?.("escape")
    }

    const commandIds = () => [...commands.keys()].sort()

    return {
        use, start, stop: unloadAll, enter, hide, escape, press, pressInField, release, chords, invalidate, executeCommand, setting,
        isOpen: () => session !== null,
        getProblems: () => problems.slice(),
        getPlugins: () => described.map(({ name, version }) => ({ name, version, enabled: plugins.has(name) })),
        getCommands: () => [...commands.values()],
        getPickers: () => [...pickers.values()],
        getSources: () => [...sources.values()],
        getKeybindings: () => keybindings.slice(),
        // For an editor: a schema for each file that the person writes.
        settingsSchema: () => settingsFile.settingsSchema(withChoices(), commandIds()),
        fileSchemas: () => [{ file: "keybindings.json", name: "keybindings.schema.json", schema: schema.keybindingsSchema({
            ids: commandIds(), withKeys: [...new Set([...plugins.values()].flatMap((plugin) => (plugin.keybindings ?? []).map(({ command }) => command)))].sort(),
            contextKeys: [...OF_LAUNCHER, ...[...contextKeys.keys(), ...staticContext.keys()].sort()],
        }) }, ...settingsFile.fileSchemas(described.flatMap(({ files }) => Object.values(files)))],
    }
}

module.exports = { create, template, rowKey }
