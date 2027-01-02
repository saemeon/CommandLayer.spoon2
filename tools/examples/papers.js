// No paper is selected, in front or copied, and Zotero is not there.

"use strict"

module.exports = { services: { now: () => Date.UTC(2027, 0, 2, 12), selection: { read: () => null }, fs: { exists: () => false }, clipboard: { read: () => "" } } }
