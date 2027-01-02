// Some pages of System Settings, as the scan of macOS gives them.

"use strict"

const PAGES = { Keyboard: "Keyboard-Settings.extension", Displays: "Displays-Settings.extension", Sound: "Sound-Settings.extension", Notifications: "Notifications-Settings.extension", "Date & Time": "Date-Time-Settings.extension", "Lock Screen": "Lock-Screen-Settings.extension", "Screen Time": "Screen-Time-Settings.extension" }

module.exports = { answers: (command) => command.endsWith("osascript") ? { stdout: JSON.stringify(Object.entries(PAGES).map(([localisedName, id]) => ({ id: `com.apple.${id}`, localisedName }))) } : undefined }
