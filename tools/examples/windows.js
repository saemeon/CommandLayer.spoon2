// The open windows of a Mac with two displays.

"use strict"

const WINDOWS = [["Safari", "Plan a trip to Lisbon", "com.apple.Safari"], ["Mail", "Inbox", "com.apple.mail"], ["Notes", "Shopping", "com.apple.Notes"], ["Calendar", "January 2027", "com.apple.iCal"], ["Terminal", "website: npm test", "com.apple.Terminal"]]
    .map(([app, title, appId], index) => ({ id: index + 1, app, title, appId, minimized: false, frame: { x: 0, y: 0, w: 900, h: 700 }, screen: { x: 0, y: 25, w: 1440, h: 875 }, display: { id: "A", name: "Built-in Display" } }))

module.exports = {
    services: { windows: {
        list: () => WINDOWS, focused: () => WINDOWS[0], get: (id) => WINDOWS.find((each) => each.id === id) ?? null, focus: () => true,
        isFullScreen: () => false, remembered: () => null, remember() {}, displays: () => [], observe() {}, unobserve() {},
    } },
}
