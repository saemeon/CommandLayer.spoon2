// The addresses of this Mac in its own network.

"use strict"

module.exports = () => ({
    network: {
        /** @returns {string | null} The address on the interface that leads to the internet, IPv4 first; null without one */
        localAddress() {
            const name = hs.network.primaryInterface()
            const own = hs.network.addresses().filter((each) => each.interface === name)
            return (own.find(({ family }) => family === "ipv4") ?? own.find(({ address }) => !/^fe80:/i.test(address)))?.address ?? null
        },
    },
})
