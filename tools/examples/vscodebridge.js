// VS Code with the extension that the plugin needs.

"use strict"

module.exports = { services: { fs: { read: () => JSON.stringify([{ identifier: { id: "saemeon.command-layer" } }]), list: () => [], exists: () => true } } }
