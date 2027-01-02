"use strict"

const { describe, it, afterEach } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick, plugin } = require("./fakehost.js")
const service = require("../CommandLayer.spoon2/host/services/network.js")

function launcher({ local = "192.0.2.7", answer = { stdout: "203.0.113.9\n" }, settings = {} } = {}) {
    const copied = []
    const made = setup([plugin("workbench"), plugin("system"), plugin("help"), plugin("myip")], {
        settings: JSON.stringify(settings), services: { network: { localAddress: () => local }, clipboard: { write: (text) => copied.push(text) } },
    })
    made.host.answers = (command) => command === "/usr/bin/curl" ? answer : {}
    return Object.assign(made, { copied, asked: () => made.host.execs.filter(({ command }) => command === "/usr/bin/curl") })
}

describe("my IP", () => {
    it("copies the local address and asks nobody for it", async () => {
        const made = launcher()
        assert.deepEqual(made.problems, [])
        await made.kernel.executeCommand("myip.copyLocal")
        assert.deepEqual([made.copied, made.host.alerts, made.asked().length], [["192.0.2.7"], ["Copied", "192.0.2.7\n(local address, copied)"], 0])
    })

    it("asks the website for the public address only once the command is picked", async () => {
        const made = launcher()
        made.kernel.enter()
        for (const text of ["ip", "my ip", "public"]) await made.host.type(text)
        assert.equal(made.asked().length, 0)
        await made.host.pick("My IP: Copy Public IP Address")
        for (let i = 0; i < 8; i++) await tick()
        assert.equal(made.asked().length, 1)
        assert.equal(made.asked()[0].args.at(-1), "https://api.ipify.org")
        assert.deepEqual(made.copied, ["203.0.113.9"])
    })

    it("takes an IPv6 address, and another website", async () => {
        const made = launcher({ answer: { stdout: "2001:db8::1" }, settings: { "myip.service": "https://ip.example/me" } })
        await made.kernel.executeCommand("myip.copyPublic")
        assert.deepEqual([made.copied, made.asked()[0].args.at(-1)], [["2001:db8::1"], "https://ip.example/me"])
    })

    it("shows both addresses, and asks the website only once the list is open", async () => {
        const made = launcher()
        made.kernel.enter()
        await made.host.type("my ip")
        assert.equal(made.asked().length, 0)
        await made.host.pick("My IP")
        for (let i = 0; i < 8; i++) await tick()
        assert.deepEqual(made.host.view.rows.map(({ label, description }) => [label, description]), [["192.0.2.7", "Local IP address"], ["203.0.113.9", "Public IP address"]])
        await made.host.type("public")
        assert.deepEqual(made.host.view.rows.map(({ label }) => label), ["203.0.113.9"])
        assert.equal(made.asked().length, 1)
        await made.host.pick("203.0.113.9")
        for (let i = 0; i < 8; i++) await tick()
        assert.deepEqual(made.copied, ["203.0.113.9"])
        assert.ok(!JSON.stringify(made.host.saved ?? {}).includes("203.0.113.9"), "the address is not kept")
    })

    it("says in the list which address is not known", async () => {
        const made = launcher({ local: null, answer: { code: 6 } })
        made.kernel.enter()
        await made.host.type("my ip")
        await made.host.pick("My IP")
        for (let i = 0; i < 8; i++) await tick()
        assert.deepEqual(made.host.view.rows.map(({ label, enabled }) => [label, enabled]), [["This Mac is in no network", false], ["api.ipify.org did not say the address", false]])
    })

    it("copies nothing that is no address, and says so", async () => {
        for (const answer of [{ stdout: "<html>Sign in</html>" }, { stdout: "" }, { code: 6, stdout: "203.0.113.9" }, { stdout: "abcdef" }]) {
            const made = launcher({ answer })
            await made.kernel.executeCommand("myip.copyPublic")
            assert.deepEqual([made.copied, made.host.alerts], [[], ["api.ipify.org did not say the address"]])
        }
        const offline = launcher({ local: null })
        await offline.kernel.executeCommand("myip.copyLocal")
        assert.deepEqual([offline.copied, offline.host.alerts], [[], ["This Mac is in no network"]])
    })
})

describe("the network service", () => {
    afterEach(() => { delete globalThis.hs })

    const at = (primary, addresses) => {
        globalThis.hs = /** @type {any} */ ({ network: { primaryInterface: () => primary, addresses: () => addresses.map(([name, family, address]) => ({ interface: name, family, address })) } })
        return service().network.localAddress()
    }

    it("gives the address of the interface in use, IPv4 before IPv6, and no link-local one", () => {
        const all = [["lo0", "ipv4", "127.0.0.1"], ["utun3", "ipv4", "100.64.0.1"], ["en0", "ipv6", "fe80::1"], ["en0", "ipv6", "2001:db8::5"], ["en0", "ipv4", "192.0.2.7"]]
        assert.equal(at("en0", all), "192.0.2.7")
        assert.equal(at("en0", all.slice(0, 4)), "2001:db8::5")
        assert.equal(at("en0", all.slice(0, 3)), null)
        assert.equal(at(null, all), null)
    })
})
