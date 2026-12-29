// The paired Bluetooth devices as plain data, and connecting one by its address.

"use strict"

const known = (address) => {
    const device = hs.bluetooth.device(address)
    if (!device) throw new Error("this Mac does not know the device")
    return device
}

module.exports = () => ({
    bluetooth: {
        powered: () => hs.bluetooth.powered,
        /** @returns {{ name: string, address: string, connected: boolean, battery: number | null, type: number }[]} `type` is the major class: 4 for audio, 5 for keyboards and mice */
        list: () => hs.bluetooth.pairedDevices().map((device) => ({ name: device.name ?? device.address, address: device.address, connected: device.isConnected, battery: device.batteryLevel, type: device.majorClass })),
        // Each rejects with the reason; macOS gives up after 20 seconds.
        connect: async (address) => { await known(address).connect() },
        disconnect: async (address) => { await known(address).disconnect() },
    },
})
