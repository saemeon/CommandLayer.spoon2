// A page in Safari with a selected text, and the window that it is in.

"use strict"

const SAFARI = "com.apple.Safari"
const WINDOW = { id: 1, app: "Safari", title: "Lisbon: a Weekend on Foot", appId: SAFARI, frame: { x: 0, y: 0, w: 900, h: 700 }, screen: { x: 0, y: 25, w: 1440, h: 875 } }

module.exports = {
    uses: ["apps", "files", "browser", "selection", "windows"],
    services: {
        home: "/Users/me", expand: (path) => path, selection: { read: () => "The tram 28 leaves every ten minutes." }, openDocument: () => null,
        fs: { exists: () => false, isDirectory: () => false, list: () => [], read: () => null, modified: () => 0 },
        applications: { running: () => [{ id: SAFARI }], frontmost: () => ({ id: SAFARI, name: "Safari" }) },
        windows: { list: () => [WINDOW], focused: () => WINDOW, get: () => WINDOW, isFullScreen: () => false, remembered: () => null, displays: () => [], observe() {}, unobserve() {} },
    },
    answers: (command, args) => command === "/usr/bin/osascript" && args[1].includes("front document") ? { stdout: "https://travel.example.com/lisbon\nLisbon: a Weekend on Foot\n" } : undefined,
}
