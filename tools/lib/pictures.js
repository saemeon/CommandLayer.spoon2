// The pictures of the README that RichChooser draws, with the icons of the Mac. What is in them comes from the real
// launcher on the host of the tests, with made-up projects, tabs and windows.

"use strict"

const { parse, play, simple, withFooter } = require("./examples.js")

const listed = (source, kind, entries) => () => ({ name: source.split(".")[0], sources: { [source]: {
    mode: "list", kinds: [kind], pickers: ["recent"], rows: () => entries.map(([label, description, icon]) => ({ kind, id: label, label, description, icon })),
} } })
const FOLDER = { symbol: "folder" }
const SAFARI = { app: "com.apple.Safari" }
const RECENT = { uses: [
    listed("projects", "project", [["weather-app", "~/Projects/weather-app", FOLDER], ["notes-site", "~/Projects/notes-site", FOLDER], ["recipes", "~/Projects/recipes", FOLDER]]),
    listed("browser.tabs", "tab", [["Hammerspoon 2", "hammerspoon.org", SAFARI], ["Weather forecast – Wikipedia", "en.wikipedia.org", SAFARI]]),
    listed("windows", "window", [["Downloads", "Finder", { app: "com.apple.finder" }], ["Holiday in May", "Notes", { app: "com.apple.Notes" }]]),
] }
// Names that are short enough for a tile. The whole list begins with many arrows.
const ICONS = ["star", "heart", "bell", "calendar", "clock", "envelope", "folder", "doc", "magnifyingglass", "gearshape", "person", "lock", "house", "camera", "cloud", "trash", "pencil", "eye"]

const footer = (does) => ({ text: "", buttons: [{ id: "pick", label: does, keys: ["↩"] }, { id: "commands", label: "Commands", keys: ["⌘K"] }] })
const drawn = ({ text, placeholder, rows }) => ({ text, placeholder, empty: "", title: "", shadow: true, caret: false, rows: rows.map((row) => ({ ...row, icon: simple(row.icon) })) })

/** For each picture, by its file in `assets`: what `draw()` of RichChooser gets, which can be written as JSON, and the pixels of an icon, twice the points it is drawn with. */
async function pictures() {
    const recent = (await play("workbench", parse("type recent "), RECENT)).at(-1)
    const icons = (await play("codicons", parse("type icons\npress return"))).at(-1)
    const tiles = ICONS.map((name) => {
        const row = icons.rows.find(({ label }) => label === name)
        if (!row) throw new Error(`the list Icons has no "${name}"`)
        // Apple's symbols, as the launcher has them by default.
        return { ...row, icon: { symbol: name } }
    })
    const theme = { ...drawn(recent), layout: { ...withFooter("large"), width: 560, listHeight: 330 }, footer: footer("Open") }
    return {
        "theme-amber.svg": { side: 64, options: { ...theme, theme: "Amber", appearance: "dark", label: "The theme Amber in dark mode: a dark list with an orange highlight" } },
        "theme-violet.svg": { side: 64, options: { ...theme, theme: "Violet", appearance: "light", label: "The theme Violet in light mode: a light list with a violet highlight" } },
        "grid.svg": { side: 128, options: { ...drawn({ ...icons, rows: tiles }), layout: { ...withFooter("grid"), listHeight: 360 }, theme: "Amber", appearance: "dark", footer: footer("Copy Icon Name"), label: "The list Icons as a grid: tiles with an icon and its name, six in a row, below the search field" } },
    }
}

/** The texts in an SVG, in their order. The letter that stands for the icon of an app is none. */
const textsOf = (svg) => [...svg.matchAll(/<text ([^>]*)>([^<]*)<\/text>/g)].filter(([, given]) => !given.includes("text-anchor")).map(([, , text]) => text)

module.exports = { pictures, textsOf }
