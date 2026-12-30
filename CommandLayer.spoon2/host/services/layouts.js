// The keyboard layouts and input methods that are switched on in System Settings.

"use strict"

module.exports = () => ({
    layouts: {
        /** @returns {{ name: string, method: boolean, current: boolean }[]} `method` for an input method, such as one for Japanese */
        list() {
            const method = hs.keycodes.currentMethod()
            const layout = hs.keycodes.currentLayout()
            return [
                ...hs.keycodes.layouts().map((name) => ({ name, method: false, current: !method && name === layout })),
                ...hs.keycodes.methods().map((name) => ({ name, method: true, current: name === method })),
            ]
        },
        select: ({ name, method }) => method ? hs.keycodes.setMethod(name) : hs.keycodes.setLayout(name),
    },
})
