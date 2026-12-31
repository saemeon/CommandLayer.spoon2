// The searchable list, drawn by the Spoon RichChooser through `host/richchooser.js`.

"use strict"

module.exports = (cl) => {
    const presenter = cl.host.presenters.richChooser
    const looks = presenter?.looks?.() ?? []
    // A look of a person's own is a choice too, once the Spoon is loaded.
    const configuration = {
        look: { order: 1, type: "string", ...(looks.length && { enum: looks }), default: "standard", description: "How the list looks. RichChooser brings several looks, and you can add your own in your init.js." },
        width: { order: 2, type: "number", exclusiveMinimum: 0, description: "The width of the launcher, in points. By default it is that of the look." },
        textSize: { order: 3, type: "number", exclusiveMinimum: 0, description: "The size of the name in each row, in points. By default it is that of the look." },
    }
    return {
        name: "richchooser", displayName: "RichChooser",
        description: "Draws the list with headings, the letters that match, and a look of your choice. Set quickOpen.presenter to richChooser to use it. Drawn by the Spoon RichChooser; without it the launcher uses the Hammerspoon Chooser.",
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
