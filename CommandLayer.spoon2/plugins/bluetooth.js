/**
 * ```launcher
 * # A paired device is connected from a list
 * type bluetooth
 * press return
 * press down
 * press down
 * ```
 *
 * ## For keys and plugins of your own
 *
 * - Kinds of rows: `bluetoothDevice` (with `connected`).
 * - `bluetooth.toggle`, `bluetooth.connect`, `bluetooth.disconnect` with `{ device }` (an item or its address).
 */

// The Bluetooth devices that are paired with this Mac: a pick connects one, or disconnects it.

"use strict"

const SYMBOLS = { 2: "iphone", 4: "headphones", 5: "keyboard" }

module.exports = (cl) => {
    const nameOf = (device) => device.label ?? device
    const addressOf = (device) => device.id ?? device

    const rows = () => cl.host.bluetooth.powered() ? cl.host.bluetooth.list()
        .sort((a, b) => Number(b.connected) - Number(a.connected) || a.name.localeCompare(b.name))
        .map(({ name, address, connected, battery, type }) => ({
            kind: "bluetoothDevice", id: address, label: name, connected, command: "bluetooth.toggle",
            // The same device tomorrow, so its row can have a key.
            args: { device: { kind: "bluetoothDevice", id: address, label: name } }, icon: { symbol: SYMBOLS[type] ?? "antenna.radiowaves.left.and.right" },
            description: connected ? ["Connected", battery === null ? null : `${battery} %`].filter(Boolean).join(" · ") : "Not connected",
        })) : [{ kind: "bluetoothOff", id: "off", label: "Bluetooth is off", enabled: false }]

    async function change(device, connect) {
        const name = nameOf(device)
        // Connecting takes some seconds, in which nothing would be seen.
        if (connect) cl.alert(`Connecting ${name}…`)
        try {
            await cl.host.bluetooth[connect ? "connect" : "disconnect"](addressOf(device))
        } catch (error) {
            cl.alert(`${name}: ${error?.message ?? error}`)
            return
        }
        cl.alert(`${name} is ${connect ? "connected" : "disconnected"}`)
    }

    // What the row said may be old by the time a key uses it.
    const isConnected = (device) => cl.host.bluetooth.list().some((each) => each.address === addressOf(device) && each.connected)
    const command = (id, title, symbol, run, more = {}) => ({
        id: `bluetooth.${id}`, title, category: "Bluetooth", icon: { symbol },
        args: { device: { kind: "bluetoothDevice", placeholder: "Which device", ...more } }, run: ({ device }) => run(device),
    })

    return {
        name: "bluetooth", displayName: "Bluetooth", version: "0.1.0",
        description: "Lists the Bluetooth devices that are paired with this Mac, such as headphones. Pick one to connect it, or to disconnect it when it is connected. Pair new devices in System Settings.",
        categories: ["The Mac"],
        commands: [
            command("toggle", "Connect or Disconnect…", "antenna.radiowaves.left.and.right", (device) => change(device, !isConnected(device))),
            command("connect", "Connect…", "antenna.radiowaves.left.and.right", (device) => change(device, true), { when: "!connected" }),
            command("disconnect", "Disconnect…", "xmark.circle", (device) => change(device, false), { when: "connected" }),
        ],
        sources: { "bluetooth.devices": { mode: "list", kinds: ["bluetoothDevice"], pickers: ["bluetooth"], rows } },
        pickers: [{ name: "bluetooth", title: "Bluetooth", placeholder: "Connect or disconnect", empty: "No paired devices", order: "given", description: "The Bluetooth devices that are paired with this Mac, connected ones first." }],
    }
}
