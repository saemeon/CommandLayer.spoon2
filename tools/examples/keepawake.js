// A Mac that nothing keeps awake.

"use strict"

module.exports = { services: { after: () => {}, power: { prevent: () => true, allow() {}, remember() {}, forget() {}, remembered: () => null } } }
