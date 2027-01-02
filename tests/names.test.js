// The names a person sees or types are spelled as in VS Code, which is American. Descriptions and
// the documentation are British, so they are not read here.

"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const fs = require("node:fs")
const path = require("node:path")
const { setup, plugin } = require("./fakehost.js")

const BRITISH = /colour|centre|favourit|behaviour|neighbour|grey|catalogue|dialogue|licence|cancelled|labelled|analys(e|ing)|(maxim|minim|summar|organ|recogn|custom|synchron|initial|normal|optim|capital|categor|local|visual|personal)is(e|ing|ation)/i

/** Every name that the shipped plugins and the launcher declare. */
function names() {
    const files = fs.readdirSync(path.join(__dirname, "..", "CommandLayer.spoon2", "plugins")).map((file) => file.replace(/\.js$/, ""))
    /** @type {any} */
    let cl
    const { kernel } = setup([...files.map(plugin), (given) => { cl = given; return { name: "reader" } }], {
        settings: JSON.stringify(Object.fromEntries(files.map((name) => [`${name}.enabled`, true]))),
    })
    const settings = Object.entries(kernel.settingsSchema().properties)
    return [
        ...cl.getPlugins().flatMap((each) => [each.name, each.displayName]),
        ...kernel.getCommands().flatMap(({ id, title, category }) => [id, title, category]),
        ...cl.getPickers().flatMap(({ name, title }) => [name, title]),
        // A list of texts that is offered as it is, such as the questions for an AI, is a list of titles.
        ...settings.flatMap(([key, { enum: values, enumItemLabels, default: shipped }]) => [key, values, enumItemLabels, Array.isArray(shipped) ? shipped.map((entry) => entry?.title ?? entry) : []]),
    ].flat().filter((name) => typeof name === "string")
}

describe("the names", () => {
    it("are American in titles, setting names and ids", () => {
        const all = names()
        assert.ok(all.length > 900, `read only ${all.length} names`)
        assert.deepEqual([...new Set(all.filter((name) => BRITISH.test(name)))], [])
    })

    it("say a command's name once, not also as its category", () => {
        const made = setup(["workbench", "fm", "say"].map(plugin), { settings: '{ "fm.enabled": true }' })
        assert.deepEqual(made.kernel.getCommands().filter(({ title, category }) => title && title === category), [])
    })
})
