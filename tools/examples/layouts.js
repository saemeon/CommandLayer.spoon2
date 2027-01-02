// The keyboard layouts that are switched on.

"use strict"

const LAYOUTS = ["Swiss German", "U.S.", "French", "Greek"].map((name, index) => ({ id: name, name, current: index === 0 }))

module.exports = { services: { layouts: { list: () => LAYOUTS } } }
