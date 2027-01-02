// The titles of a few notes, the one changed last first.

"use strict"

const TITLES = ["Shopping", "Packing list for Lisbon", "Ideas for the garden", "Lisbon: cafés and museums", "Books to read", "Questions for Ben"]

module.exports = { uses: ["applescript"], answers: (command) => command === "/usr/bin/osascript" ? { stdout: JSON.stringify(TITLES.map((title, index) => [`note-${index + 1}`, title])) } : undefined }
