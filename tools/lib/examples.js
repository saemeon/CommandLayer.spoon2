// The examples in the comments of the plugins: a code block `launcher` with what a person does. It is played with
// the real launcher on the host of the tests, and RichChooser writes what would be on the screen as an SVG.
//
// Each line is a step: `type <text>`, or `press <key>` with return, down, up, escape or a key of the launcher such as
// cmd+k. The last one can be `result <picture>`, for what is on the screen once the launcher has closed. The first line
// can be `# <what it shows>`. What the plugin reads is made up, in tools/examples/<plugin>.js:
// `{ uses, services, answers, settings }`. `uses` has the other plugins that take part: the name of one, or one made up.
// A Spoon can have them too: its own actions and plugins are listed, and none of them runs.

"use strict"

const fs = require("node:fs")
const path = require("node:path")
const { setup, plugin, tick } = require("../../tests/fakehost.js")
const { CODICONS } = require("../../CommandLayer.spoon2/plugins/codicons.js")
const { size, paths } = require("../icons.json")
const { sectionsOf } = require("../../CommandLayer.spoon2/lib/plugintext.js")
const { ownSpoons } = require("./spoons.js")

const ROOT = path.join(__dirname, "..", "..")
const SPOONS2 = path.resolve(process.env.SPOONS2 ?? path.join(ROOT, "..", "Spoons2"))
const BLOCK = /^```launcher\n([\s\S]*?)^```$/gm
// Seconds: a letter, what a key leads to, and the end.
const LETTER = 0.12
const PAUSE = 1
// They have no switch, so no setting for it.
const ALWAYS_ON = ["chooser", "settingswindow"]
const END = 3

// A key as it is printed: cmd+k is ⌘K.
const SIGNS = { return: "↩ return", down: "↓", up: "↑", escape: "esc", tab: "⇥ tab", cmd: "⌘", shift: "⇧", alt: "⌥", ctrl: "⌃" }
const signs = (key) => key.split("+").map((part) => SIGNS[part] ?? part.toUpperCase()).join("")

/** @param {string} text @returns {{ title: string, steps: { does: string, what: string }[] }} */
function parse(text) {
    const lines = text.split("\n").filter((line) => line.trim())
    const title = /^# (.+)$/.exec(lines[0] ?? "")?.[1] ?? ""
    const steps = lines.slice(title ? 1 : 0).map((line) => {
        const [, does, what] = /^(type|press|result) (.+)$/.exec(line) ?? []
        if (!does) throw new Error(`"${line}" in an example must be "type <text>", "press <key>" or "result <picture>"`)
        return { does, what }
    })
    if (!steps.length) throw new Error("an example needs a step")
    if (steps.slice(0, -1).some(({ does }) => does === "result")) throw new Error("the result of an example is its last step")
    return { title, steps }
}

/** The examples in a Markdown text. */
const examplesIn = (text) => [...text.matchAll(BLOCK)].map(([, steps]) => parse(steps))

// Long enough for a plugin that waits for several programs, one after the other.
const wait = async () => { for (let i = 0; i < 40; i++) await tick() }

function madeUpFor(name) {
    const file = path.join(ROOT, "tools", "examples", `${name}.js`)
    return fs.existsSync(file) ? require(file) : {}
}

/**
 * Plays an example, and gives each view that a person sees, with how long it is shown.
 * @param {string} name The plugin
 * @param {{ steps: { does: string, what: string }[] }} example
 * @param {any} [made] What the plugin reads, in place of the file with its name; `folder` has the pictures of the results
 * @returns {Promise<any[]>}
 */
async function play(name, { steps }, made = madeUpFor(name)) {
    /** @type {any} The presenter that is open, its view and its highlighted row */
    let open = null
    const presenter = (layout) => {
        /** @type {any} */
        const own = {
            layout, isAvailable: () => true, drawsKeys: true, drawsChecks: true, onQuery: null, onPick: null, onDismiss: null, onHighlight: null, view: null, selected: 0,
            show(view) { own.update(view); open = own }, update(view) { own.view = view; own.selected = view.selected ?? 0 },
            hide() { if (open === own) open = null }, highlighted: () => own.selected,
        }
        return own
    }
    const list = presenter("large")
    const uses = made.uses ?? []
    const names = [...new Set(["ranking", "system", "help", ...uses.filter((each) => typeof each === "string"), name])].filter((each) => each !== "workbench")
    const { kernel, host, problems } = setup([...["workbench", ...names].map(plugin), ...uses.filter((each) => typeof each === "function")], {
        settings: JSON.stringify({ ...Object.fromEntries(names.filter((each) => !ALWAYS_ON.includes(each)).map((each) => [`${each}.enabled`, true])), ...made.settings }),
        services: { ...made.services, presenter: list, presenters: { grid: presenter("grid") } },
    })
    if (problems.length) throw new Error(problems.map((problem) => `${problem.source}: ${problem.message}`).join("\n"))
    host.answers = made.answers
    const views = []
    const look = (seconds) => {
        if (!open) throw new Error("the launcher is closed, so there is nothing to draw")
        const { view, selected, layout } = open
        const seen = (one, highlighted) => ({ selected: highlighted, text: one.query ?? "", placeholder: one.placeholder ?? "", rows: one.rows.map((row, index) => ({
            id: `${index} ${row.kind ?? ""} ${row.id ?? row.label}`, label: row.label, description: row.description, section: row.section,
            positions: row.positions, keys: row.keybinding, enabled: row.enabled, checked: row.picked, icon: row.icon,
        })) })
        // The commands on a row are a small panel over the list.
        views.push({ seconds, layout, ...seen(view, selected), ...(view.over ? { over: seen(view.over, view.over.selected) } : {}) })
    }
    const keys = {
        return: () => { const own = open; const row = own.view.rows[own.selected]; if (row?.enabled && row.picked === undefined) own.hide(); own.onPick(own.selected, []) },
        down: () => { open.selected = Math.min(open.selected + 1, open.view.rows.length - 1); open.onHighlight?.(open.selected) },
        up: () => { open.selected = Math.max(open.selected - 1, 0); open.onHighlight?.(open.selected) },
        escape: () => { const own = open; own.hide(); own.onDismiss("escape") },
    }

    kernel.enter()
    await wait()
    // Before the first letter it lists what this host happens to have, which says nothing.
    if (steps[0].does !== "type") look(PAUSE)
    for (const [index, { does, what }] of steps.entries()) {
        if (does === "result") {
            if (open) throw new Error("the launcher is still open, and a result is what comes after it")
            views.push({ seconds: END, result: path.join(made.folder ?? ROOT, what) })
            break
        }
        if (does === "press") {
            if (views.length) Object.assign(views[views.length - 1], { press: signs(what), seconds: PAUSE })
            if (keys[what]) keys[what]()
            else if (!kernel.press(what)) throw new Error(`the key "${what}" does nothing here`)
            await wait()
            if (steps[index + 1]?.does !== "result") look(PAUSE)
            continue
        }
        const before = open.view.query ?? ""
        const letters = [...what]
        if (!open) throw new Error(`the launcher is closed before "${what}" is typed`)
        for (let at = 1; at <= letters.length; at++) {
            const text = before + letters.slice(0, at).join("")
            open.view.query = text
            open.onQuery(text)
            await wait()
            look(at === letters.length ? PAUSE : LETTER)
        }
    }
    views[views.length - 1].seconds = END
    kernel.stop?.()
    return views
}

/** The drawing of an icon: an emoji as it is, a symbol as its codicon. */
function drawing(icon) {
    if (icon.glyph) return { text: icon.glyph }
    const name = icon.file && !icon.file.endsWith(".app") ? "file" : CODICONS[icon.symbol]?.[0]
    return name && paths[name] ? { path: paths[name], size } : undefined
}
// About five rows, or two of tiles, so that the picture of a long list does not fill the page.
const LAYOUTS = { large: { extends: "large", listHeight: 276 }, grid: { extends: "grid", listHeight: 240 } }
// The Spoon takes icons of its own kinds only, and hands them to `drawing` as they are.
const simple = (icon) => icon && (icon.symbol || icon.glyph || !icon.fallback ? icon : simple(icon.fallback))

/** What writes an SVG, or nothing without the repository Spoons2 beside this one. */
function writer() {
    const file = path.join(SPOONS2, "RichChooser.spoon2", "lib", "svg.js")
    return fs.existsSync(file) ? require(file) : undefined
}

/** @param {any[]} views @param {string} label */
function svgOf(views, label) {
    const result = views.at(-1).result
    // The result takes the place of a last view, which the writer counts and which is then not shown.
    const seen = result ? [...views.slice(0, -1), { ...views.at(-2), press: undefined, seconds: END }] : views
    const withIcons = (view) => ({ ...view, rows: view.rows.map((row) => ({ ...row, icon: simple(row.icon) })) })
    const svg = /** @type {any} */ (writer()).draw({
        label, drawing, empty: "",
        steps: seen.map((view) => ({ ...withIcons(view), layout: LAYOUTS[view.layout], ...(view.over ? { over: withIcons(view.over) } : {}) })),
    })
    return result ? withResult(svg, result, seen.length - 1) : svg
}

const TYPES = { ".jpg": "image/jpeg", ".png": "image/png", ".webp": "image/webp" }
/** Puts a picture over the last step. It is in the file itself, as an SVG in a page may load nothing. */
function withResult(svg, file, step) {
    const type = TYPES[path.extname(file)]
    if (!type) throw new Error(`the result "${path.basename(file)}" must be a picture: ${Object.keys(TYPES).join(", ")}`)
    const [, w, h] = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svg) ?? []
    const style = `<style>.light>.s${step},.dark>.s${step}{display:none}</style>`
    const image = `<image width="${w}" height="${h}" href="data:${type};base64,${fs.readFileSync(file).toString("base64")}"/>`
    return svg.replace(/<\/svg>\s*$/, `${style}<g class="s${step}">${image}</g>\n</svg>\n`)
}

// What the page Look shows: each theme of RichChooser in light and dark, and each layout. Its example has icons, headings and descriptions.
const LOOK = { plugin: "workbench", theme: "Amber", layout: "standard" }
const THEMES = ["Amber", "Violet", "Graphite"]
const LOOK_LAYOUTS = ["large", "standard", "compact", "spacious", "plain"]
/** The pictures of the page Look, by the name of their file: what is put over the example. */
const LOOKS = Object.fromEntries([
    ...THEMES.flatMap((theme) => ["light", "dark"].map((appearance) => [`look-${theme.toLowerCase()}-${appearance}.svg`, { label: `The theme ${theme} in ${appearance} mode`, theme, appearance, layout: LOOK.layout }])),
    ...LOOK_LAYOUTS.map((layout) => [`look-${layout}.svg`, { label: `The layout ${layout}`, theme: LOOK.theme, layout }]),
])

/** A layout with the line below the rows, as the launcher has it in each. Always an object. */
function withFooter(name) {
    const { layers } = require(path.join(SPOONS2, "RichChooser.spoon2", "lib", "layouts.js")).layouts[name]
    return !layers || layers.includes("footer") ? { extends: name } : { extends: name, footerHeight: 36, layers: [...layers, "footer"] }
}

/** Draws them, with the last view of the example. */
async function drawLooks() {
    const view = (await play(LOOK.plugin, shippedExamples()[LOOK.plugin][0])).at(-1)
    const footer = { text: "", buttons: [{ id: "open", label: "Open", keys: ["↩"] }, { id: "actions", label: "Commands", keys: ["⌘K"] }] }
    const given = { drawing, empty: "", text: view.text, selected: view.selected, rows: view.rows.slice(0, 6).map((row) => ({ ...row, icon: simple(row.icon) })), footer }
    return Object.fromEntries(Object.entries(LOOKS).map(([file, look]) => [file, /** @type {any} */ (writer()).draw({ ...given, ...look, layout: withFooter(look.layout) })]))
}

/** The examples of each shipped plugin that has one, by the plugin's name. */
function shippedExamples() {
    const folder = path.join(ROOT, "CommandLayer.spoon2", "plugins")
    return Object.fromEntries(fs.readdirSync(folder).filter((file) => file.endsWith(".js")).sort()
        .map((file) => [path.basename(file, ".js"), examplesIn(sectionsOf(fs.readFileSync(path.join(folder, file), "utf8")).map(({ text }) => text).join("\n\n"))])
        .filter(([, examples]) => examples.length))
}

/** The examples of each Spoon that has one, each with what `play` needs, by the Spoon's name. None without a clone of Spoons2. */
function spoonExamples() {
    return Object.fromEntries(Object.entries(ownSpoons([])).map(([name, { use, folder, brings, listed }]) => [name, examplesIn(use).map((example) => ({
        ...example,
        made: {
            folder, uses: brings,
            services: { spoons: { list: () => listed, properties: () => [], setProperty() {}, texts: () => [], run: () => ({ found: true }), call: () => ({ found: true }) } },
        },
    }))]).filter(([, examples]) => examples.length))
}

module.exports = { SPOONS2, parse, examplesIn, play, svgOf, writer, shippedExamples, spoonExamples, LOOKS, drawLooks, simple, withFooter }
