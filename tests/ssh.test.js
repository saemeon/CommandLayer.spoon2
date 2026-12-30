"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick, plugin } = require("./fakehost.js")

const CONFIG = "~/.ssh/config"

// Files by path, with the time each was written; a folder is there through its files.
function disk(texts) {
    const files = new Map(Object.entries(texts))
    const times = new Map()
    const reads = []
    return {
        files, times, reads,
        fs: {
            read: (path) => { reads.push(path); return files.get(path) ?? null },
            exists: (path) => files.has(path),
            modified: (path) => times.get(path) ?? 0,
            list: (path) => [...files.keys()].filter((file) => file.slice(0, file.lastIndexOf("/")) === path).map((file) => file.slice(path.length + 1)),
        },
    }
}

const hostsOf = (texts) => plugin("ssh").readHosts(CONFIG, disk(texts).fs)
const namesOf = (texts) => hostsOf(texts).map((host) => host.name)

const BUILD = "Host build\n  HostName build.example.org\n  User me\nHost plain\n"

function launcher(texts = { [CONFIG]: BUILD }) {
    const calls = []
    const files = disk(texts)
    const recorder = (name, id) => () => ({ name, commands: [{ id, run: (args) => { calls.push([id, args]) } }] })
    const places = () => ({
        name: "places",
        sources: { places: { mode: "list", kinds: ["remoteProject", "folder"], pickers: ["root"], rows: () => [
            { kind: "remoteProject", id: "app", label: "app", path: "/srv/app", host: "me@app.example.org" },
            { kind: "folder", id: "/r/docs", label: "docs", path: "/r/docs" },
        ] } },
    })
    const made = setup([plugin("workbench"), plugin("ssh"), recorder("terminal", "terminal.run"), recorder("editor", "editor.open"), places], { services: { fs: files.fs } })
    return Object.assign(made, { calls, files })
}

async function sshRows({ kernel, host }) {
    kernel.enter({ query: "" })
    await tick()
    const labels = host.labels().filter((label) => label.startsWith("SSH: ") && !label.startsWith("SSH: Connect"))
    await host.away()
    return labels
}

async function actionsOn({ kernel, host }, label) {
    kernel.enter({ query: "" })
    await tick()
    await host.type(label)
    host.highlight(label)
    kernel.press("cmd+k")
    await tick()
    return host.labels()
}

describe("ssh config", () => {
    it("gives the hosts in order, the first HostName and User counting", () => {
        assert.deepEqual(hostsOf({ [CONFIG]: [
            "# Host commented",
            "Host box web",
            "  HostName box.example.org",
            "  User me",
            "  HostName ignored.example.org",
            "host=quoted \"two words\"",
            "\tUser = other",
            "Host box",
            "  User later",
            "Match host something",
            "  User matched",
            "Host tail",
        ].join("\r\n") }), [
            { name: "box", hostName: "box.example.org", user: "me" },
            { name: "web", hostName: "box.example.org", user: "me" },
            { name: "quoted", user: "other" },
            { name: "tail" },
        ])
    })

    it("leaves out patterns, names that ssh would read as an option, and a comment after the names", () => {
        assert.deepEqual(namesOf({ [CONFIG]: "Host * *.internal db? !bad -oProxyCommand=x a$b good # not these\n" }), ["good"])
    })

    it("fills %h in a HostName with the host's name", () => {
        assert.equal(hostsOf({ [CONFIG]: "Host build\n  HostName %h.example.org\n" })[0].hostName, "build.example.org")
    })

    it("follows Include where it stands: beside the config, in the home folder, absolute, several, and nested", () => {
        assert.deepEqual(namesOf({
            [CONFIG]: "Host first\nInclude work \"~/more hosts\" /etc/hosts.ssh missing\nHost last\n",
            "~/.ssh/work": "Host work\nInclude deep\n",
            "~/.ssh/deep": "Host deep\n",
            "~/more hosts": "Host home\n",
            "/etc/hosts.ssh": "Host absolute\n",
        }), ["first", "work", "deep", "home", "absolute", "last"])
    })

    it("follows an Include with wildcards in the order of the names, without the hidden files", () => {
        assert.deepEqual(namesOf({
            [CONFIG]: "Include config.d/*.conf\nInclude other.d/[!b]?\n",
            "~/.ssh/config.d/20.conf": "Host second\n",
            "~/.ssh/config.d/10.conf": "Host first\n",
            "~/.ssh/config.d/.hidden.conf": "Host hidden\n",
            "~/.ssh/config.d/10xconf": "Host dot\n",
            "~/.ssh/other.d/a1": "Host third\n",
            "~/.ssh/other.d/b1": "Host negated\n",
        }), ["first", "second", "third"])
    })

    it("goes on with the block an Include stands in after the file", () => {
        assert.deepEqual(hostsOf({
            [CONFIG]: "Host box\n  Include shared\n  HostName box.example.org\n",
            "~/.ssh/shared": "User shared\nHost inner\n",
        }), [{ name: "box", user: "shared", hostName: "box.example.org" }, { name: "inner" }])
    })

    it("ends when files include each other", () => {
        assert.deepEqual(namesOf({
            [CONFIG]: "Host one\nInclude loop\n",
            "~/.ssh/loop": "Host two\nInclude config\n",
        }), ["one", "two"])
    })
})

describe("ssh", () => {
    it("loads without problems", () => {
        assert.deepEqual(launcher().problems, [])
    })

    it("lists the hosts among the root's rows, with their addresses", async () => {
        const { kernel, host } = launcher()
        kernel.enter({ query: "" })
        await tick()
        const row = (label) => host.view.rows.find((each) => each.label === label)
        assert.equal(row("SSH: build").description, "SSH host · me@build.example.org")
        assert.equal(row("SSH: plain").description, "SSH host")
        await host.type("build.example.org")
        assert.deepEqual(host.labels(), ["SSH: build"])
    })

    it("has no rows without a config", async () => {
        const made = launcher({})
        assert.deepEqual(await sshRows(made), [])
        assert.deepEqual(made.host.logs, [])
    })

    it("reads the files again only when one was written or a folder of an Include changed", async () => {
        const made = launcher({ [CONFIG]: "Include config.d/*\n", "~/.ssh/config.d/a": "Host one\n" })
        const { files, times, reads } = made.files
        assert.deepEqual(await sshRows(made), ["SSH: one"])
        await sshRows(made)
        assert.deepEqual(reads, [CONFIG, "~/.ssh/config.d/a"])

        files.set("~/.ssh/config.d/a", "Host two\n")
        times.set("~/.ssh/config.d/a", 5)
        assert.deepEqual(await sshRows(made), ["SSH: two"])

        files.set("~/.ssh/config.d/b", "Host three\n")
        times.set("~/.ssh/config.d", 6)
        assert.deepEqual((await sshRows(made)).sort(), ["SSH: three", "SSH: two"])
    })

    it("logs a config that is there and cannot be read", async () => {
        const made = launcher({})
        made.files.fs.exists = () => true
        assert.deepEqual(await sshRows(made), [])
        assert.equal(made.host.logs.length, 1)
        assert.match(made.host.logs[0], /^error: .*~\/\.ssh\/config cannot be read/)
    })

    it("runs ssh in the terminal on a pick", async () => {
        const { kernel, host, calls } = launcher()
        kernel.enter({ query: "" })
        await tick()
        await host.pick("SSH: build")
        assert.deepEqual(calls, [["terminal.run", { cmd: ["ssh", "build"], title: "SSH: Connect to build" }]])
    })

    it("offers both commands on a host, and opens a remote window in the editor", async () => {
        const made = launcher()
        assert.deepEqual((await actionsOn(made, "SSH: build")).sort(), ["Connect", "Connect in Editor", "Run without History"])
        await made.host.pick("Connect in Editor")
        assert.deepEqual(made.calls, [["editor.open", { remote: "ssh-remote+build" }]])
    })

    it("connects to the host of a remote project, and is not offered on a folder", async () => {
        const made = launcher()
        assert.deepEqual(await actionsOn(made, "app"), ["Connect"])
        await made.host.pick("Connect")
        assert.deepEqual(made.calls, [["terminal.run", { cmd: ["ssh", "me@app.example.org"], title: "SSH: Connect to me@app.example.org" }]])
        assert.equal((await actionsOn(launcher(), "docs")).includes("Connect"), false)
    })

    it("asks which host when it runs with none", async () => {
        const { kernel, host, calls } = launcher()
        kernel.executeCommand("ssh.connectInEditor")
        await tick()
        assert.equal(host.view.placeholder, "Which host")
        assert.deepEqual(host.labels(), ["SSH: build", "SSH: plain"])
        await host.pick("SSH: plain")
        assert.deepEqual(calls, [["editor.open", { remote: "ssh-remote+plain" }]])
    })

    it("takes a host's name by id, and refuses what is no host", async () => {
        const { kernel, host, calls } = launcher()
        await kernel.executeCommand("ssh.connect", { host: "build" })
        assert.equal(calls.length, 1)
        for (const wrong of ["-oProxyCommand=x", "*.example.org", {}]) await kernel.executeCommand("ssh.connect", { host: wrong })
        assert.equal(calls.length, 1)
        assert.deepEqual(host.alerts, Array(3).fill("No SSH host to connect to"))
    })
})
