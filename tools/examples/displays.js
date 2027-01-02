// The display of a MacBook and one beside it.

"use strict"

const mode = (width, height) => ({ width, height, scale: 2, frequency: 60 })
const MODES = [mode(1800, 1169), mode(1512, 982), mode(1352, 878), mode(1147, 745)]
const DISPLAYS = [
    { id: "A", name: "Built-in Display", main: true, mode: MODES[1], brightness: 0.7 },
    { id: "B", name: "Studio Display", main: false, mode: mode(2560, 1440), brightness: 0.5 },
]

module.exports = { services: { after: () => {}, displays: { list: () => DISPLAYS, modes: () => MODES } } }
