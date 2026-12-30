// The displays as plain data, and changing one by its id.

"use strict"

const known = (id) => {
    const screen = hs.screen.all().find((each) => each.uuid === id)
    if (!screen) throw new Error("it is no longer connected")
    return screen
}

module.exports = () => ({
    displays: {
        /** @returns {{ id: string, name: string, main: boolean, mode: { width: number, height: number, scale: number, frequency: number }, brightness: number | null }[]} `brightness` from 0 to 1, `null` when macOS cannot change it */
        list() {
            const main = hs.screen.primary()?.uuid
            return hs.screen.all().map((screen) => ({ id: screen.uuid, name: screen.name, main: screen.uuid === main, mode: screen.mode, brightness: screen.getBrightness() }))
        },
        /** @returns {{ width: number, height: number, scale: number, frequency: number }[]} */
        modes: (id) => known(id).availableModes,
        // Until the person logs out. Each answers whether macOS did it.
        setMode: (id, { width, height, scale, frequency }) => known(id).setMode(width, height, scale, frequency),
        setBrightness: (id, brightness) => known(id).setBrightness(brightness),
        setMain: (id) => known(id).setPrimary(),
    },
})
