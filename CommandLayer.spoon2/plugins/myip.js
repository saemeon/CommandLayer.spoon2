/**
 * **My IP** shows both addresses of this Mac: the local one, in your own network, and the public one, which websites see. `return` copies one. `Copy Local IP Address` and `Copy Public IP Address` copy it without the list.
 *
 * ```launcher
 * # Both addresses of this Mac, ready to copy
 * type my ip
 * press return
 * ```
 *
 * This Mac does not know its public address. The launcher asks the website [ipify](https://www.ipify.org) for it, and only when you open the list or pick the command. `myip.service` names another website.
 *
 * ## Changelog
 *
 * - 0.2.0 (2027-01-02): The list **My IP** shows both addresses.
 *
 * ## For keys and plugins of your own
 *
 * - `myip.copyLocal`, `myip.copyPublic`, which asks `myip.service`; the **My IP** picker, which asks it too.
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
    async function publicAddress(signal) {
        // Without the person's own .curlrc, and with nothing in the request but the request.
        const { code, stdout } = await cl.exec("/usr/bin/curl", ["--disable", "--silent", "--fail", "--max-time", MOST_SECONDS, "--proto", "=https", "--", cl.setting("service")], { signal })
        const address = stdout.trim()
        return code === 0 && ADDRESS.test(address) ? address : undefined
    }
    const noPublic = () => `${cl.setting("service").split("/")[2]} did not say the address`

    async function copyPublic() {
        const address = await publicAddress()
        if (address) return give(address, "public address")
        cl.alert(noPublic())
        return undefined
    }

    // The key keeps the address itself out of the history.
    const row = (id, address, what, symbol, missing) => address
        ? { key: `myip:${id}`, label: address, description: what, keywords: [what], icon: { symbol }, command: "system.copy", args: { text: address } }
        : { key: `myip:${id}`, label: missing, description: what, icon: { symbol }, enabled: false }

    const command = (id, title, symbol, run) => ({ id: `myip.${id}`, title, category: "My IP", keywords: ["network", "internet"], icon: { symbol }, run })

    return {
        name: "myip", displayName: "My IP", version: "0.2.0",
        description: "Shows and copies the IP addresses of this Mac: the one in your own network, and the public one. For the public one it asks the website ipify, and only when you open the list or pick that command.",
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
        // Two sources, so that the local address does not wait for the website.
        sources: {
            "myip.local": { mode: "list", pickers: ["myip"], rows: () => [row("local", cl.host.network.localAddress(), "Local IP address", "network", "This Mac is in no network")] },
            "myip.public": { mode: "list", pickers: ["myip"], rows: async (query, ctx, signal) => [row("public", await publicAddress(signal), "Public IP address", "globe", noPublic())] },
        },
        pickers: [{ name: "myip", title: "My IP", description: "The local and the public IP address of this Mac. Return copies one.", placeholder: "Copy an address" }],
    }
}
