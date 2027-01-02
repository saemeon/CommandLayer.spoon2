// VS Code is in front.

"use strict"

const APP = { id: "com.microsoft.VSCode", name: "Code" }

module.exports = {
    uses: [() => ({ name: "apps", context: { frontmostAppID: () => APP.id } })],
    services: { applications: { frontmost: () => APP, running: () => [APP] }, fs: { exists: () => true, isDirectory: () => false } },
}
