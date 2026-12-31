// The searchable list, drawn by the Spoon RichChooser through `host/richchooser.js`.

"use strict"

// What the Spoon's own looks are like. Another look has its name only.
const ABOUT = {
    standard: "One line for each row, a header and a footer. Orange and gold.",
    plain: "Only names and a highlight. Grey. The fastest to draw, for a slow Mac.",
    vivid: "A large field, large icons, rows of two lines and a strong highlight. Violet.",
    large: "Large icons and rows of two lines. Grey.",
    compact: "Small rows without icons, and a frame around the field. Blue.",
}

module.exports = (cl) => {
    const presenter = cl.host.presenters.richChooser
    const looks = presenter?.looks?.() ?? []
    const themes = presenter?.themes?.() ?? []
    // As a choice in the settings: nothing chosen comes first.
    const themeChoice = (list, none) => list.length ? {
        enum: ["", ...list.map(({ name }) => name)], enumItemLabels: [none, ...list.map(({ name }) => name)],
        enumDescriptions: ["", ...list.map(({ type }) => type === "light" ? "Light" : "Dark")],
    } : {}
    // A look of a person's own is a choice too, once the Spoon is loaded.
    const configuration = {
        look: { category: "Appearance", order: 1, type: "string", ...(looks.length && { enum: looks, enumDescriptions: looks.map((name) => ABOUT[name] ?? "") }), default: "standard", description: "The sizes and the layout of the list, and its colours when no theme is chosen. All but plain take about equally long to draw. You can add your own look in your init.js." },
        theme: { category: "Appearance", order: 2, type: "string", default: "", ...themeChoice(themes, "Default"), description: "The colours of the list, from a theme for VS Code. You can choose from the themes that VS Code and its extensions have on this Mac. All are equally fast." },
        lightTheme: { category: "Appearance", order: 3, type: "string", default: "", ...themeChoice(themes.filter(({ type }) => type === "light"), "The same theme"), description: "Another theme for when macOS is in light mode. It needs a theme above." },
        width: { order: 4, type: "number", exclusiveMinimum: 0, description: "The width of the launcher, in points. By default it is that of the look." },
        textSize: { order: 5, type: "number", exclusiveMinimum: 0, description: "The size of the name in each row, in points. By default it is that of the look." },
    }
    return {
        name: "richchooser", displayName: "RichChooser",
        description: "Draws the list with headings, the letters that match, and the colours of a VS Code theme. Set quickOpen.presenter to richChooser to use it. Drawn by the Spoon RichChooser; without it the launcher uses the Hammerspoon Chooser.",
        links: { RichChooser: "https://github.com/saemeon/Spoons2#richchooser" },
        requires: ["richChooserLoaded"],
        context: {
            richChooserLoaded: {
                title: "The Spoon RichChooser", instant: true, get: () => Boolean(presenter?.isAvailable()),
                hint: 'Load it in your init.js: hs.spoons.use("RichChooser", { source: "saemeon/Spoons2" }).',
            },
        },
        configuration,
        presenters: presenter && {
            richChooser: Object.assign(presenter, {
                style: () => Object.fromEntries(Object.keys(configuration).map((name) => [name, cl.setting(name)]).filter(([, value]) => value !== undefined)),
            }),
        },
    }
}
