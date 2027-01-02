"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick, plugin } = require("./fakehost.js")
const spoonsService = require("../CommandLayer.spoon2/host/services/spoons.js")

async function openPalette({ kernel }) {
    kernel.enter({ query: ">" })
    await tick()
}

const OWN = {
    Signature: { prefix: ";sig", body: ["Kind regards", "Ada"] },
    Note: { prefix: "note", body: "${CURRENT_YEAR}: ${CLIPBOARD/^\\s+|\\s+$//g} ($TM_SELECTED_TEXT) ${place} ${date+1d:YYYY}", description: "A note" },
    Greeting: { prefix: ["hi", "note"], body: "Dear ${1:Ada}, $& ${1/(.*)/${1:/upcase}/}$0!é" },
    Mail: { body: "$1 ${2|a,b|} ${stranger}" },
    Link: { body: "[$TM_FILENAME_BASE]($TM_FILEPATH)", include: ["*.md"] },
}
const OWN_FILE = "/me/user/snippets/my.code-snippets"
const CODE = "/me/Library/Application Support/Code/User/snippets"

describe("snippets of the person's own", () => {
    // What is before the cursor, for an app that selects it back from there.
    function own({ snippets = OWN, files = {}, settings = {}, clipboard = " copied; $(id) ${1:x} ", before = "", selection = "it's", app = "com.apple.TextEdit" } = {}) {
        const keys = []
        const written = []
        const opened = []
        const disk = { ...(snippets ? { [OWN_FILE]: typeof snippets === "string" ? snippets : JSON.stringify(snippets) } : {}), ...files }
        const user = {}
        let taken = 0
        const here = () => ({ name: "here", context: { place: () => "here", frontmostAppID: () => app, currentFile: () => null } })
        const made = setup([plugin("workbench"), plugin("system"), plugin("selection"), here, plugin("snippets")], {
            settings: JSON.stringify(settings),
            services: {
                userDir: () => "/me/user", expand: (path) => path.replace(/^~/, "/me"), writeUserFile: (name, text) => { user[name] = text },
                open: async (path) => { opened.push(path); return { code: 0 } },
                fs: {
                    list: (folder) => Object.keys(disk).filter((path) => path.startsWith(`${folder}/`)).map((path) => path.slice(folder.length + 1)),
                    read: (path) => disk[path] ?? null, exists: (path) => path in disk, modified: () => 1, isDirectory: () => false,
                },
                selection: { read: () => before ? before.slice(before.length - taken) || null : selection },
                clipboard: { write: (text) => { written.push(text) } }, after: (seconds, run) => { setImmediate(run) },
                keyStroke: (modifiers, key) => {
                    keys.push([...modifiers, key].join("+"))
                    const word = /\w+\s*$/.exec(before)
                    if (keys.at(-1) === "alt+shift+left") taken = word ? word[0].length : 1
                    if (keys.at(-1) === "shift+left") taken = Math.min(before.length, taken + 1)
                    if (keys.at(-1) === "shift+right") taken--
                },
            },
        })
        made.kernel.use(() => ({ name: "clip", context: { clipboard: () => clipboard } }))
        made.kernel.start({ settings: JSON.stringify(settings) })
        const wait = async () => { for (let i = 0; i < 60; i++) await tick() }
        const pick = async (label) => { made.kernel.enter(); await wait(); await made.host.pick(label); await wait() }
        const problems = () => made.kernel.getProblems().map(({ message }) => message)
        return Object.assign(made, { keys, written, opened, user, wait, pick, problems })
    }

    it("are rows that paste their text after the launcher has closed", async () => {
        const made = own()
        await made.pick("Signature")
        assert.deepEqual([made.written, made.keys, made.host.visible], [["Kind regards\nAda"], ["cmd+v"], false])
    })

    it("are filled in once, as plain text, with VS Code's variables and the context keys", async () => {
        const made = own()
        await made.pick("Note")
        const year = new Date().getFullYear()
        assert.deepEqual(made.written, [`${year}: copied; $(id) \${1:x} (it's) here ${new Date(Date.now() + 86400000).getFullYear()}`])
        const empty = own({ clipboard: null, selection: null })
        await empty.pick("Note")
        assert.match(empty.written[0], /^\d+: {2}\(\) here/)
    })

    it("ask for their gaps, put the cursor at $0, and paste nothing when one is left", async () => {
        const made = own()
        await made.pick("Greeting")
        assert.deepEqual([made.host.view.placeholder, made.host.labels()], ["Ada", ["Ada", "Another text…"]])
        await made.host.pick("Another text…")
        await made.wait()
        await made.host.type("Éva")
        await made.host.pick("Éva")
        await made.wait()
        assert.deepEqual([made.written, made.keys], [["Dear Éva, $& ÉVA!é"], ["cmd+v", "left", "left"]])
        await made.pick("Greeting")
        await made.host.escape()
        await made.wait()
        assert.deepEqual([made.written.length, made.keys.length, made.host.alerts], [1, 3, []])
    })

    it("ask in one form, with a gap for a variable that nobody knows", async () => {
        const made = own()
        const asked = []
        made.kernel.use(() => ({ name: "form", commands: [{ id: "form.open", run: (args) => { asked.push(args); return { 1: "", 2: "b", stranger: "x" } } }] }))
        made.kernel.start({})
        await made.pick("Mail")
        assert.deepEqual([asked, made.written], [[{ title: "Mail", fields: [
            { name: "1", placeholder: "Text 1", optional: true }, { name: "2", placeholder: "Which one", options: ["a", "b"] }, { name: "stranger", placeholder: "stranger", value: "stranger", optional: true },
        ] }], [" b x"]])
    })

    it("can be copied, chosen from the command, and run by name from a key", async () => {
        const made = own()
        await openPalette(made)
        await made.host.pick("Snippets: Copy Snippet…")
        await made.wait()
        assert.deepEqual(made.host.labels().sort(), ["Greeting", "Link", "Mail", "Note", "Signature"])
        assert.equal(made.host.view.rows.find(({ label }) => label === "Note").description, "A note · note")
        await made.host.pick("Signature")
        await made.wait()
        assert.deepEqual([made.written, made.keys], [["Kind regards\nAda"], []])
        await made.kernel.executeCommand("snippets.insert", { snippet: "Signature" })
        await made.wait()
        assert.deepEqual(made.keys, ["cmd+v"])
        assert.deepEqual(await made.kernel.executeCommand("snippets.insert", { snippet: "Gone" }), { code: 1 })
        assert.deepEqual(made.host.alerts, ["Copied", 'There is no snippet "Gone"'])
    })

    it("are for a file when they name one, and only for the files of include", async () => {
        const made = own()
        const labels = async (path) => {
            made.kernel.executeCommand("snippets.copyForFile", { file: { kind: "file", path } })
            await made.wait()
            return made.host.labels()
        }
        assert.deepEqual(await labels("/x/a.js"), ["No snippet for this file"])
        await made.host.escape()
        assert.deepEqual(await labels("/x/a b.md"), ["Link"])
        await made.host.pick("Link")
        await made.wait()
        assert.deepEqual([made.written, made.keys], [["[a b](/x/a b.md)"], []])
        made.kernel.executeCommand("snippets.insert", { snippet: "Link" })
        await made.wait()
        assert.equal(made.host.view.placeholder, "For which file")
    })

    it("are rows that name their snippet, so a favorite of one saves no text", async () => {
        const made = own()
        let rowsOf
        made.kernel.use((cl) => { rowsOf = cl.getRows; return { name: "reader" } })
        made.kernel.start({})
        const { kind, command, args } = (await rowsOf("snippets.list")).find((row) => row.label === "Signature")
        assert.deepEqual({ kind, command, args }, { kind: "snippet", command: "snippets.insert", args: { snippet: "Signature" } })
    })

    it("are files that are made when there is none, with no mistake in them", async () => {
        const made = own({ snippets: null })
        await openPalette(made)
        assert.deepEqual(made.host.labels().filter((label) => /Snippet/.test(label) && !/Project/.test(label)), ["Snippets: Add Snippet…", "Snippets: Configure Snippets"])
        await made.kernel.executeCommand("snippets.configure")
        assert.deepEqual([Object.keys(made.user), made.opened], [["snippets/my.code-snippets"], [OWN_FILE]])
        assert.deepEqual(own({ snippets: made.user["snippets/my.code-snippets"] }).problems(), [])
    })

    it("name each mistake with its file, and keep the others", async () => {
        const made = own({ snippets: { Empty: {}, Signature: OWN.Signature, Line: { body: "$TM_LINE_NUMBER" }, Odd: { body: "x", isFileTemplate: true } }, files: { "/me/user/snippets/python.json": "{ \"A\": }" }, settings: { "snippets.snippets": [] } })
        await made.wait()
        assert.match(made.problems()[0], /^"snippets\.snippets" has ended: each snippet is an entry in a file/)
        assert.deepEqual(made.problems().slice(1), [
            'snippets/my.code-snippets: "Empty" has no body, so it was left out', 'snippets/my.code-snippets: "Line" uses TM_LINE_NUMBER, which only an editor knows, so it was left out',
            'snippets/my.code-snippets: "Odd": isFileTemplate has no effect here', "snippets/python.json, line 1, column 8: a value is missing",
        ])
        await made.pick("Signature")
        assert.equal(made.written.length, 1)
    })

    it("have those of VS Code beside them, unless that is switched off", async () => {
        const files = { [`${CODE}/python.json`]: JSON.stringify({ Signature: { body: "theirs" }, Main: { body: "$TM_CURRENT_LINE" }, Def: { body: "def", isFileTemplate: true } }) }
        const shown = async (made) => { made.kernel.executeCommand("snippets.insert"); await made.wait(); return made.host.view.rows.map(({ label, description, enabled }) => [label, description, enabled !== false]) }
        assert.equal((await shown(own({ files, settings: { "snippets.includeVSCode": false } }))).length, 5)
        const made = own({ files })
        assert.deepEqual((await shown(made)).filter(([, description]) => /VS Code|editor/.test(description)).sort(), [
            ["Def", "def · python · VS Code · without isFileTemplate", true], ["Main", "It uses TM_CURRENT_LINE, which only an editor knows", false], ["Signature", "theirs · python · VS Code", true],
        ])
        assert.deepEqual(made.problems(), [])
        await made.kernel.executeCommand("snippets.insert", { snippet: "Signature (python.json)" })
        await made.wait()
        assert.deepEqual(made.written, ["theirs"])
    })

    describe("of a project", () => {
        const files = {
            "/p/site/.vscode/team.code-snippets": JSON.stringify({ Signature: { body: "the team" }, Where: { body: "$WORKSPACE_NAME in $WORKSPACE_FOLDER" }, Line: { body: "$TM_LINE_NUMBER" }, Path: { body: "$TM_FILENAME of $WORKSPACE_NAME" } }),
            "/p/site/.vscode/settings.json": JSON.stringify({ "editor.x": { body: "no snippet" } }), "/p/site/.vscode": "", "/p/site/src/a.txt": "",
        }
        const asked = async (made, id, args) => { made.kernel.executeCommand(id, args); await made.wait(); return made.host.labels() }

        it("are offered for it, and not in the first list", async () => {
            const made = own({ files })
            const project = { kind: "project", path: "/p/site" }
            assert.deepEqual(await asked(made, "snippets.copyOfProject", { project }), ["Signature", "Where"])
            await made.host.pick("Where")
            await made.wait()
            await made.kernel.executeCommand("snippets.copyOfProject", { project, snippet: "Signature" })
            await made.kernel.executeCommand("snippets.copy", { snippet: "Signature" })
            assert.deepEqual(made.written, ["site in /p/site", "the team", "Kind regards\nAda"])
            assert.ok(!(await asked(made, "snippets.insert")).includes("Where"))
            assert.deepEqual(made.problems(), [])
        })

        it("are offered on its files when they name one, and on no others", async () => {
            const made = own({ files })
            assert.deepEqual(await asked(made, "snippets.copyForFile", { file: { kind: "file", path: "/p/site/src/a.txt" } }), ["Path"])
            await made.host.pick("Path")
            await made.wait()
            assert.deepEqual(made.written, ["a.txt of site"])
            assert.deepEqual(await asked(made, "snippets.copyForFile", { file: { kind: "file", path: "/p/other/a.txt" } }), ["No snippet for this file"])
        })

        it("have their actions only on a project that has some", async () => {
            const made = own({ files })
            made.kernel.use(() => ({ name: "rows", kinds: { project: "folder" }, sources: { rows: { mode: "list", kinds: ["project"], pickers: ["root"], rows: () => ["site", "other"].map((label) => ({ kind: "project", id: label, label, path: `/p/${label}`, command: "x" })) } } }))
            made.kernel.start({})
            const actions = async (label) => {
                made.kernel.enter({ query: label })
                await made.wait()
                made.host.view.select?.(made.host.view.rows.findIndex((row) => row.label === label))
                made.kernel.press("cmd+k")
                await made.wait()
                return made.host.labels().filter((each) => /Project Snippet/.test(each)).length
            }
            assert.deepEqual([await actions("site"), await actions("other")], [2, 0])
        })
    })

    describe("Expand Prefix", () => {
        const expand = async (options) => {
            const made = own(options)
            made.kernel.executeCommand("snippets.expandPrefix")
            await made.wait()
            return made
        }

        it("puts the snippet in the place of the word before the cursor, with the signs of its prefix", async () => {
            const made = await expand({ before: "See;sig" })
            assert.deepEqual([made.keys, made.written, made.host.alerts], [["alt+shift+left", "shift+left", "cmd+v"], ["Kind regards\nAda"], []])
        })

        it("goes back to the shorter prefix when a longer one is not there", async () => {
            const made = await expand({ snippets: { Short: { prefix: "sig", body: "short" }, Long: { prefix: "x;sig", body: "long" } }, before: "a;sig" })
            assert.deepEqual([made.keys, made.written], [["alt+shift+left", "shift+left", "shift+left", "shift+right", "shift+right", "cmd+v"], ["short"]])
        })

        it("takes what is selected", async () => {
            const made = await expand({ selection: ";SIG" })
            assert.deepEqual([made.keys, made.written], [["cmd+v"], ["Kind regards\nAda"]])
        })

        it("asks when two have the prefix", async () => {
            const made = await expand({ before: "a note" })
            assert.deepEqual(made.host.labels(), ["Note", "Greeting"])
            await made.host.pick("Note")
            await made.wait()
            // The prefix itself is no selected text of the person.
            assert.match(made.written[0], /\(\) here/)
        })

        it("leaves the text as it was when nothing fits, and says what an app does not", async () => {
            const made = await expand({ before: "See other" })
            assert.deepEqual([made.keys, made.written, made.host.alerts], [["alt+shift+left", "right"], [], ['No snippet has the prefix "other"']])
            const silent = await expand({ selection: null })
            assert.deepEqual([silent.written, silent.host.alerts], [[], ["This app does not say what is before the cursor"]])
            const terminal = await expand({ app: "com.apple.Terminal" })
            assert.deepEqual([terminal.keys, terminal.host.alerts.length], [[], 1])
        })
    })
})

describe("the snippets of the Spoon Snippets", () => {
    const TEXTS = { ";sig": "Best ${date}", ";n": () => { made.count++; return `number ${made.count}` }, ";bad": () => { throw new Error("broken") }, Mine: "theirs", ";odd": 3 }
    const made = { count: 0 }

    function withSpoon(run, snippets = TEXTS) {
        return async () => {
            const before = globalThis.hs
            globalThis.hs = /** @type {any} */ ({ spoons: snippets ? { Snippets: { snippets } } : {} })
            made.count = 0
            const written = []
            try {
                const launcher = setup([plugin("workbench"), plugin("system"), plugin("snippets")], {
                    services: { ...spoonsService(), userDir: () => "/me/user", fs: { exists: () => false, list: (folder) => folder === "/me/user/snippets" ? ["my.code-snippets"] : [], read: () => '{ "Mine": { "body": "mine" } }' }, clipboard: { write: (text) => { written.push(text) } }, after() {} },
                })
                launcher.kernel.enter()
                await tick()
                await run({ ...launcher, written })
            } finally {
                globalThis.hs = before
            }
        }
    }
    const shown = (host) => host.view.rows.filter((row) => row.kind === "snippet").map(({ label, description }) => [label, description])

    it("are rows beside the person's own, which win, and no function is called for them", withSpoon(({ host, problems }) => {
        assert.deepEqual(problems, [])
        assert.deepEqual(shown(host).sort(), [[";bad", "Spoon Snippets"], [";n", "Spoon Snippets"], [";sig", "Spoon Snippets · Best ${date}"], ["Mine", "mine"]])
        assert.equal(made.count, 0)
    }))

    it("are pasted as the Spoon has them, and a function is called once at the pick", withSpoon(async ({ host, kernel, written }) => {
        await host.pick(";n")
        await tick()
        assert.deepEqual([written, made.count], [["number 1"], 1])
        for (const snippet of [";sig", "Mine"]) await kernel.executeCommand("snippets.insert", { snippet })
        assert.deepEqual(written, ["number 1", "Best ${date}", "mine"])
    }))

    it("paste nothing when the function fails", withSpoon(async ({ host, written }) => {
        await host.pick(";bad")
        await tick()
        assert.deepEqual([written, host.alerts.length], [[], 1])
        assert.match(host.alerts[0], /broken/)
    }))

    it("are not there without the Spoon", withSpoon(({ host }) => {
        assert.deepEqual(shown(host), [["Mine", "mine"]])
    }, null))
})
