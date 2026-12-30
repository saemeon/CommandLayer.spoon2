// The devices on the local network that announce themselves with Bonjour.

"use strict"

const RESOLVE_SECONDS = 5

module.exports = () => ({
    network: {
        /**
         * Looks for the devices of one type until `stop`. macOS asks the person once whether it may.
         * @param {string} type Such as "_http._tcp."
         * @param {() => void} changed Runs when a device came, went or has another address
         * @returns {{ list: () => { name: string, address: string }[], retry: () => void, stop: () => void }}
         *   `retry` asks again for the addresses that did not come
         */
        find(type, changed) {
            /** @type {Map<string, { service: HSBonjourService, address?: string }>} */
            const found = new Map()
            const resolve = (name, entry) => entry.service.resolve(RESOLVE_SECONDS, (outcome) => {
                if (outcome !== "resolved" || found.get(name) !== entry) return
                const address = entry.service.addresses.find((each) => /^\d+\.\d+\.\d+\.\d+$/.test(each))
                if (!address || address === entry.address) return
                entry.address = address
                changed()
            })
            const search = hs.bonjour.createSearch()
            search.findServices(type, "local.", (event, service) => {
                if (event === "serviceRemoved" && found.delete(service.name)) changed()
                if (event !== "serviceFound") return
                const entry = { service }
                found.set(service.name, entry)
                resolve(service.name, entry)
            })
            return {
                list: () => [...found].flatMap(([name, { address }]) => address ? [{ name, address }] : []),
                retry: () => { for (const [name, entry] of found) if (!entry.address) resolve(name, entry) },
                stop: () => { search.stop(); hs.bonjour.removeSearch(search) },
            }
        },
    },
})
