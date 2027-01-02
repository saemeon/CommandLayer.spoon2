/**
 * Once the Spoon is loaded, the launcher uses it. How it looks is on the page Appearance of the settings window, or in `settings.json`:
 *
 * ```json
 * "richchooser.layout": "large",
 * "richchooser.theme": "Graphite"
 * ```
 *
 * - `richchooser.layout` has the sizes and what a row shows: `large`, `standard`, `compact`, `spacious`, `plain`, or [one of your own](https://saemeon.github.io/Spoons2/RichChooser.html).
 * - `richchooser.footer` is the line below the rows: what `return` does with the highlighted row, and `cmd+k` for the commands on it. A click works too. `false` leaves it out, and `quickOpen.footerCommands` has [commands of your own](https://saemeon.github.io/CommandLayer.spoon2/configure-look.html#the-line-below-the-rows) for it.
 * - `richchooser.theme` has the colours: `Amber`, `Violet`, `Graphite`, or a theme for VS Code. The settings window offers those that VS Code and its extensions have on your Mac. Each theme goes with each layout.
 * - `richchooser.lightTheme` is another one for when macOS is in light mode. `Amber`, `Violet` and `Graphite` are light and dark, so they need none; most themes for VS Code are one of the two.
 * - `richchooser.width` and `richchooser.textSize` are in points. Without them they are those of the layout.
 * - The settings window shows a picture of the list on the pages Appearance and RichChooser, in light or dark mode. It follows each change, and needs version 0.29 of the Spoon. With 0.30 it also shows a small picture of each theme and layout, and a click chooses it.
 * - On a slow Mac: `plain` draws in about a third of the time of the other layouts, and `"quickOpen.showKeybindings": false` saves up to a third in those. Themes and headings cost next to nothing.
 * - `"quickOpen.presenter": "chooser"` goes back to the launcher's own simple list. While the Spoon is not loaded, or is older than version 0.22, the launcher draws the list itself.
 *
 * ## Changelog
 *
 * - 0.4.0 (2027-01-02): The settings window shows a picture of each layout too, in the chosen theme.
 * - 0.3.0 (2027-01-02): The settings window shows a picture of each theme. It needs RichChooser 0.30.
 * - 0.2.2 (2027-01-02): The picture in the settings window is sharper and follows a change faster. It needs RichChooser 0.29.
 * - 0.2.1 (2027-01-02): The line below the rows says Commands for `cmd+k`.
 * - 0.2.0 (2027-01-02): `richchooser.footer` puts a line with the keys below the rows, in every layout.
 *
 * ## For keys and plugins of your own
 *
 * - The presenters `richChooser` and `grid`, which need the Spoon RichChooser.
 */

// The searchable list, drawn by the Spoon RichChooser through `host/richchooser.js`.

"use strict"

// What the Spoon's own layouts and themes are like. One of a person's own has its name only.
const LAYOUTS = {
    standard: "One line for each row, with a header and a footer.",
    large: "Rows of two lines, and large icons.",
    compact: "Small rows without icons, and a frame around the search field.",
    spacious: "A large search field, large icons and rows of two lines. No headings.",
    plain: "Only names and a highlight. The fastest to draw, for a slow Mac.",
}
const THEMES = { Amber: "Orange and gold.", Violet: "A strong violet highlight.", Graphite: "Neutral grey." }
const TYPES = { dark: "Dark.", light: "Light.", both: "Light and dark." }

module.exports = (cl) => {
    const { richChooser: presenter, grid } = cl.host.presenters
    // The grid is for single lists, which name it themselves.
    const layouts = (presenter?.layouts?.() ?? []).filter((name) => name !== "grid")
    const themes = presenter?.themes?.() ?? []
    const aboutTheme = ({ name, type }) => [THEMES[name], TYPES[type]].filter(Boolean).join(" ")
    const lightThemes = themes.filter(({ type }) => type !== "dark")
    // One of a person's own is a choice too, once the Spoon is loaded.
    const chosenTheme = () => {
        const [theme, light] = [cl.setting("theme"), cl.setting("lightTheme")]
        const chosen = light ? { dark: theme, light } : theme
        return presenter?.resolved?.(chosen) ?? chosen
    }
    const configuration = {
        layout: { category: "Appearance", order: 1, type: "string", ...(layouts.length && { enum: layouts, enumDescriptions: layouts.map((name) => LAYOUTS[name] ?? ""), enumPicture: (layout, appearance) => presenter.pictureOfLayout?.(layout, appearance, chosenTheme()) ?? null }), default: "large", description: "The sizes, and what a row shows. All but plain take about equally long to draw. You can add your own in your init.js." },
        theme: { category: "Appearance", order: 2, type: "string", ...(themes.length && { enum: themes.map(({ name }) => name), enumDescriptions: themes.map(aboutTheme), enumPicture: (theme, appearance) => presenter.pictureOfTheme?.(theme, appearance) ?? null }), default: "Amber", description: "The colours. The first ones are RichChooser's own, the others are the themes that VS Code and its extensions have on this Mac. All are equally fast. The tiles of the media controls and the display of Voice have the same." },
        lightTheme: { category: "Appearance", order: 3, type: "string", default: "", ...(themes.length && {
            enum: ["", ...lightThemes.map(({ name }) => name)], enumItemLabels: ["The same theme", ...lightThemes.map(({ name }) => name)], enumDescriptions: ["", ...lightThemes.map(aboutTheme)],
        }), description: "Another theme for when macOS is in light mode. You need it only for a theme that is not light and dark." },
        footer: { category: "Appearance", order: 4, type: "boolean", default: true, description: "A line below the rows that says what return does with the highlighted row, and the key for the commands on it." },
        width: { order: 5, type: "number", exclusiveMinimum: 0, description: "The width of the launcher, in points. By default it is that of the layout." },
        textSize: { order: 6, type: "number", exclusiveMinimum: 0, description: "The size of the name in each row, in points. By default it is that of the layout." },
    }
    return {
        name: "richchooser", displayName: "RichChooser", version: "0.4.0",
        description: "Draws the list with headings, the letters that match, and the colours of a theme. Needs the Spoon RichChooser; without it the list is plain. Here you also choose the sizes and what a row shows.",
        categories: ["The Launcher"],
        links: { RichChooser: "https://github.com/saemeon/Spoons2#richchooser" },
        requires: ["richChooserLoaded"],
        context: {
            richChooserLoaded: {
                title: "Spoon RichChooser", instant: true, get: () => Boolean(presenter?.isAvailable()),
                hint: 'Load it in your init.js: hs.spoons.use("RichChooser", { source: "saemeon/Spoons2" }). It has to be 0.22 or newer: hs.spoons.update("RichChooser").',
            },
        },
        configuration,
        // Loading the Spoon is enough. Without it the launcher draws its own list.
        ...(presenter && { configurationDefaults: { "quickOpen.presenter": "richChooser" } }),
        // Of the whole launcher, so the tiles and other Spoons that draw have it too.
        theme: chosenTheme,
        presenters: presenter && {
            richChooser: Object.assign(presenter, {
                style: () => Object.fromEntries(["layout", "footer", "width", "textSize"].map((name) => [name, cl.setting(name)]).filter(([, value]) => value !== undefined)),
            }),
            // For a list whose rows are looked at, such as pictures. Its tiles have a layout of their own.
            ...(grid && { grid: Object.assign(grid, { style: () => Object.fromEntries(["footer", "width"].map((name) => [name, cl.setting(name)]).filter(([, value]) => value !== undefined)) }) }),
        },
    }
}
