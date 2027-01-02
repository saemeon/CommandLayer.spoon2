// A catalogue of Spoons that are not there, in the form of awesome-hs2. One of them is loaded.

"use strict"

const SPOONS = {
    PlantTimer: "Reminds you to water the plants", WindowGrid: "Moves windows on a grid",
    TeaTimer: "Counts down in the menu bar until the tea is ready", MoonPhase: "Shows the moon in the menu bar",
}
const CATALOG = { example: { url: "https://github.com/example/spoons", archived: false, spoons: Object.entries(SPOONS)
    .map(([name, description]) => ({ name, description, path: `${name}.spoon2`, problems: [] })) } }

module.exports = {
    services: { spoons: { list: () => [{ name: "WindowGrid", actions: [] }], properties: () => [] } },
    answers: (command) => command.endsWith("curl") ? { stdout: JSON.stringify(CATALOG) } : undefined,
}
