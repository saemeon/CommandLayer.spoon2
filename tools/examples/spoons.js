// Two Spoons that are loaded, with their actions, and a method of one as a row.

"use strict"

const SPOONS = [
    { name: "TeaTimer", actions: [{ name: "start", message: "Start the Timer" }, { name: "stop", message: "Stop the Timer" }] },
    { name: "WindowGrid", actions: [{ name: "showGrid", message: "Show the Grid" }, { name: "undo", message: "Undo the Last Move" }] },
]

module.exports = {
    settings: { "spoons.methods": [{ title: "Green Tea, 3 Minutes", spoon: "TeaTimer", method: "startFor", args: [3] }] },
    services: { spoons: { list: () => SPOONS, properties: () => [] } },
}
