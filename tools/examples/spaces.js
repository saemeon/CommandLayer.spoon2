// Three desktops and an app in full screen, with the apps on each.

"use strict"

const APPS = ["Mail", "Calendar", "Safari", "Terminal", "Keynote"]
const space = (id, number, windows, more = {}) => ({ id, number, fullscreen: number === null, screen: "Built-in Display", screenId: 1, current: false, focused: false, windows, ...more })
const SPACES = [space(1, 1, [0, 1], { current: true, focused: true }), space(2, 2, [2, 3]), space(3, 3, []), space(4, null, [4])]

module.exports = { services: { windows: { list: () => APPS.map((app, id) => ({ id, app })) }, spaces: { list: () => SPACES } } }
