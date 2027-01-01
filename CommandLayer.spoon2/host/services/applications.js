// Running applications, as plain data.

"use strict"

/**
 * Describes a running application as plain data.
 * @param {HSApplication | null} app
 * @returns {{ id: string, name: string, pid: number, path: string | null, hidden: boolean } | null}
 */
function describeApplication(app) {
    if (!app) return null
    return { id: app.bundleID ?? app.name ?? String(app.pid), name: app.name ?? "", pid: app.pid, path: app.bundlePath, hidden: app.isHidden }
}

module.exports = (host) => ({
    applications: {
        running: () => hs.application.runningApplications()
            .filter((app) => app.kind === "standard").map(describeApplication),
        frontmost: () => describeApplication(hs.application.frontmost()),
        launchOrFocus: (id) => hs.application.launchOrFocus(id),
        hide: (id) => { hs.application.matchingBundleID(id)?.hide() },
        isRunning: (id) => hs.application.matchingBundleID(id) !== null,
        quit: (id) => hs.application.matchingBundleID(id)?.kill() ?? false,
        // The app is not asked, so nothing in it is saved.
        forceQuit: (id) => hs.application.matchingBundleID(id)?.kill9() ?? false,
    },
})
