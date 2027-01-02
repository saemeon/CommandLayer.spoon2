/**
 * ## For keys and plugins of your own
 *
 * - Context keys: `tailscaleOn`.
 * - `tailscale.up`, `tailscale.down`.
 *
 * ## Changelog
 *
 * - 0.1.1 (2027-01-02): No change for you: shared code.
 */

// Tailscale's private network, switched with its command line tool.

"use strict"

const { lastLine } = require("../lib/failed.js")

const TITLE = "Tailscale"
// It gives up by itself, so that a sign-in that nobody does ends.
const SIGN_IN = "25s"

module.exports = (cl) => {
    async function change(args, done) {
        const result = await cl.exec("tailscale", args)
        if (result.code !== 0) cl.alert(`${TITLE}: ${lastLine(result.stderr) || lastLine(result.stdout) || "it did not answer"}`)
        else cl.alert(done)
        return result
    }

    return {
        name: "tailscale", displayName: TITLE, version: "0.1.1",
        description: "Connects this Mac to your Tailscale network and disconnects it. Another command can require that it is on.",
        categories: ["The Mac"],
        links: { Tailscale: "https://tailscale.com" },
        requires: ["tailscaleInstalled"],
        commands: [
            { id: "tailscale.up", title: "Connect", category: TITLE, icon: { symbol: "network" }, keywords: ["vpn"], when: "!tailscaleOn", run: () => change(["up", `--timeout=${SIGN_IN}`], "Tailscale is connected") },
            { id: "tailscale.down", title: "Disconnect", category: TITLE, icon: { symbol: "network" }, keywords: ["vpn"], when: "tailscaleOn", run: () => change(["down"], "Tailscale is disconnected") },
        ],
        context: {
            tailscaleInstalled: { title: "Tailscale's command line tool", instant: true, get: () => cl.host.hasProgram("tailscale"), hint: "see tailscale.com/download" },
            tailscaleOn: {
                title: TITLE, command: "tailscale.up", hint: "open Tailscale and sign in",
                get: async () => cl.host.hasProgram("tailscale") ? (await cl.exec("tailscale", ["status"])).code === 0 : undefined,
            },
        },
    }
}
