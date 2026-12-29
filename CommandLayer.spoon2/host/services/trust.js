// What the person said yes to, such as running the tasks of a folder. A yes counts for a text as it
// was then: a file that changed is asked about again.

"use strict"

const KEPT = "CommandLayer.trusted"

module.exports = () => {
    const read = () => JSON.parse(hs.userdefaults.get(KEPT) ?? "{}")
    return {
        trust: {
            has: (name, text) => Object.hasOwn(read(), name) && read()[name] === hs.hashing.sha256(text),
            add: (name, text) => { hs.userdefaults.set(KEPT, JSON.stringify({ ...read(), [name]: hs.hashing.sha256(text) })) },
        },
    }
}
