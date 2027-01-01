"use strict"

const { describe, it, afterEach } = require("node:test")
const assert = require("node:assert/strict")

describe("the host's permissions", () => {
    const before = globalThis.hs
    afterEach(() => { globalThis.hs = before })

    function on(major, minor, allowed = true) {
        const opened = []
        const check = () => allowed
        globalThis.hs = /** @type {any} */ ({
            appinfo: { osVersionParts: { major, minor, patch: 0 } },
            permissions: { checkAccessibility: check, checkEventPosting: check, checkCalendars: check, checkReminders: check, requestAccessibility() {} },
            urlevent: { openURL: (url) => { opened.push(url) } },
        })
        return { opened, permissions: require("../CommandLayer.spoon2/host/services/permissions.js")().permissions }
    }

    // https://support.apple.com/en-us/148830 and https://developer.apple.com/news?id=oqng0zjk
    for (const [major, minor, title] of /** @type {[number, number, string][]} */ ([
        [26, 5, "Accessibility"], [27, 0, "Device Control and Data Access"], [27, 2, "Device Control and Data Access"],
        [27, 3, "System & App Protection Override"], [28, 0, "System & App Protection Override"],
    ])) {
        it(`calls the control of other apps "${title}" on macOS ${major}.${minor}`, () => {
            const [first] = on(major, minor).permissions.list()
            assert.deepEqual([first.id, first.title, first.granted], ["accessibility", title, true])
        })
    }

    it("opens System Settings when macOS did not say yes", async () => {
        const { permissions, opened } = on(27, 2, false)
        await permissions.request("accessibility")
        assert.deepEqual(opened, ["x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility"])
    })
})
