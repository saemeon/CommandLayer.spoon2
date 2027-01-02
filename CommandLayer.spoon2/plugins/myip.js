/**
 * "Copy Local IP Address" copies the address of this Mac in your own network. "Copy Public IP Address" copies the one that websites see. For that it asks [ipify](https://www.ipify.org), and only when you pick it. `myip.service` names another website.
 *
 * ```launcher
 * # The address of this Mac is copied with a command
 * type ip address
 * ```
 *
 * ## For keys and plugins of your own
 *
 * - `myip.copyLocal`, `myip.copyPublic`, which asks `myip.service`.
 */

// The addresses of this Mac: the one in its own network, and the one that the internet sees.

"use strict"

const MOST_SECONDS = "10"
const ADDRESS = /^(?:\d{1,3}(?:\.\d{1,3}){3}|(?=.*:)[\da-f:]{2,39})$/i

module.exports = (cl) => {
    async function give(address, what) {
        await cl.executeCommand("system.copy", { text: address })
        cl.alert(`${address}\n(${what}, copied)`)
        return address
    }

    function copyLocal() {
        const address = cl.host.network.localAddress()
        if (address) return give(address, "local address")
        cl.alert("This Mac is in no network")
        return undefined
    }

    // No Mac knows this address itself: a server has to say from where it was asked.
    async function copyPublic() {
        const service = cl.setting("service")
        // Without the person's own .curlrc, and with nothing in the request but the request.
        const { code, stdout } = await cl.exec("/usr/bin/curl", ["--disable", "--silent", "--fail", "--max-time", MOST_SECONDS, "--proto", "=https", "--", service])
        const address = stdout.trim()
        if (code === 0 && ADDRESS.test(address)) return give(address, "public address")
        cl.alert(`${service.split("/")[2]} did not say the address`)
        return undefined
    }

    const command = (id, title, symbol, run) => ({ id: `myip.${id}`, title, category: "My IP", keywords: ["network", "internet"], icon: { symbol }, run })

    return {
        name: "myip", displayName: "My IP", version: "0.1.0",
        description: "Copies the IP address of this Mac: the one in your own network, or the public one. For the public one it asks the website ipify, and only when you pick that command.",
        categories: ["The Mac"],
        privacy: "Nothing, but for the public address: then the website in `myip.service` is asked, and it sees that address.",
        links: { ipify: "https://www.ipify.org" },
        configuration: {
            service: { type: "string", format: "uri", pattern: "^https://", patternErrorMessage: "starts with https://", default: "https://api.ipify.org", description: "The address that is asked for the public IP address. It has to answer with the IP address and nothing else." },
        },
        commands: [
            command("copyLocal", "Copy Local IP Address", "network", copyLocal),
            command("copyPublic", "Copy Public IP Address", "globe", copyPublic),
        ],
    }
}
