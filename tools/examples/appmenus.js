// Keynote is in front, with a part of its menus.

"use strict"

const item = (title, shortcut) => ({ title, enabled: true, shortcut })
const MENUS = [
    { title: "File", items: [item("New", "⌘N"), item("Save", "⌘S"), { title: "Export To", items: ["PDF…", "PowerPoint…", "Movie…", "Images…"].map((title) => item(title)) }] },
    { title: "Slide", items: [item("New Slide", "⇧⌘N"), item("Skip Slide")] },
    { title: "Play", items: [item("Play Slideshow", "⌥⌘P"), item("Rehearse Slideshow")] },
]

module.exports = {
    services: {
        after: (seconds, fn) => { setImmediate(fn) }, menus: { items: () => MENUS },
        applications: { running: () => [], frontmost: () => ({ id: "com.apple.Keynote", name: "Keynote" }) },
    },
    uses: ["apps"],
}
