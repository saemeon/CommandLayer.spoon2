"use strict"

// The examples in the README and the documentation are run as a person would copy them.
const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const fs = require("node:fs")
const os = require("node:os")
const path = require("node:path")
const { execFileSync, spawnSync } = require("node:child_process")
const { setup, plugin, tick } = require("./fakehost.js")

const { pages, CATEGORIES, PERMISSIONS, INDEX } = require("../tools/generate-pages.js")
// The pages of the plugins are made for the website only, and are read as if they were in docs/.
const MADE = pages()
const read = (file) => MADE[file] ?? fs.readFileSync(path.join(__dirname, "..", file), "utf8")
const noSpoons = !fs.existsSync(require("../tools/lib/spoons.js").FOLDER) && "the repository Spoons2 is not beside this one, nor in SPOONS2"
const SITE = "https://saemeon.github.io/CommandLayer.spoon2/"
const WRITTEN = ["README.md", .../** @type {string[]} */ (fs.readdirSync(path.join(__dirname, "..", "docs"), { recursive: true })).filter((file) => file.endsWith(".md")).map((file) => `docs/${file}`)]
const PAGES = [...WRITTEN, ...Object.keys(MADE)]
const CONFIGURATION = read("docs/configure/settings.md")
const settle = async () => { for (let i = 0; i < 10; i++) await tick() }

function example() {
    const code = /# Write a plugin[\s\S]*?```js\n([\s\S]*?)```/.exec(read("docs/write/plugin.md"))?.[1]
    assert.ok(code, "the page has a plugin example")
    const module = { exports: null }
    new Function("module", code)(module)
    return module.exports
}

function launcher(settings = null) {
    const opened = []
    const made = setup([...["workbench", "files", "system", "notes"].map(plugin), example()], {
        settings,
        services: {
            home: "/Users/me", expand: (file) => file.replace(/^~/, "/Users/me"), after: () => {},
            fs: { list: (folder) => folder === "/Users/me/Journal" ? ["a.md", "photo.jpg", "b.md"] : folder === "/tmp/n" ? ["c.md"] : [], read: () => null, exists: () => true, isDirectory: () => false, modified: () => 0 },
            open: async (target) => { opened.push([target].flat()[0]); return { code: 0, stdout: "", stderr: "" } },
        },
    })
    return { ...made, opened }
}

describe("the plugin in the documentation", () => {
    it("loads without problems, lists the notes and opens the one picked", async () => {
        const { kernel, host, problems, opened } = launcher()
        assert.deepEqual(problems, [])
        kernel.enter({ query: "journal " })
        await settle()
        assert.deepEqual(host.labels(), ["a.md", "b.md"])
        await host.pick("b.md")
        await settle()
        assert.deepEqual(opened, ["/Users/me/Journal/b.md"])
    })

    it("offers the file actions on a note", async () => {
        const { kernel, host } = launcher()
        kernel.enter({ query: "journal " })
        await settle()
        kernel.press("cmd+k")
        await settle()
        for (const label of ["Copy Path", "Reveal in Finder"]) assert.ok(host.labels().some((each) => each.includes(label)), host.labels().join())
    })

    it("reads the folder from the settings, and opens it with its command", async () => {
        const { kernel, host, opened } = launcher('{ "journal.folder": "/tmp/n" }')
        kernel.enter({ query: "journal " })
        await settle()
        assert.deepEqual(host.labels(), ["c.md"])
        await kernel.executeCommand("journal.openFolder")
        assert.deepEqual(opened, ["/tmp/n"])
    })
})

describe("the second plugin in the documentation", () => {
    it("loads, asks for a text and a choice, and finds rows for what is typed", async () => {
        const code = /## Questions, keys and a search[\s\S]*?```js\n([\s\S]*?)```/.exec(read("docs/write/plugin.md"))?.[1]
        const made = { exports: /** @type {any} */ ({}) }
        new Function("module", code)(made)
        const { kernel, host, problems } = setup([made.exports])
        host.answers = () => ({ stdout: "ls(1) - list files\n" })
        assert.deepEqual(problems, [])
        kernel.executeCommand("pad.add", { text: "milk", pad: "Work" })
        await tick()
        assert.equal(host.view.placeholder, "Write this to the pad of your work?")
        await host.pick("Yes")
        await tick()
        assert.deepEqual(host.alerts, ["Work: milk"])
        kernel.enter({ picker: "manuals" })
        await host.type("list")
        for (let i = 0; i < 6; i++) await tick()
        assert.deepEqual(host.labels(), ["ls(1) - list files"])
    })
})

describe("the third plugin in the documentation", () => {
    it("asks for a text, and opens a list with what it finds", async () => {
        const code = /## A command that opens a list[\s\S]*?```js\n([\s\S]*?)```/.exec(read("docs/write/plugin.md"))?.[1]
        const made = { exports: /** @type {any} */ ({}) }
        new Function("module", code)(made)
        const { kernel, host, problems } = setup([plugin("workbench"), plugin("system"), made.exports])
        host.answers = (command, args) => ({ stdout: command === "/usr/bin/look" && args[0] === "confi" ? "confide\nconfident\n" : "" })
        assert.deepEqual(problems, [])
        kernel.enter()
        await host.type("find words")
        await host.pick("Words: Find Words…")
        await settle()
        assert.equal(host.view.placeholder, "How does the word begin")
        await host.type("confi")
        await host.pick(host.labels()[0])
        await settle()
        assert.deepEqual([host.view.query, host.labels()], ["confi", ["confide", "confident"]])
    })
})

describe("the prefixes in the documentation", () => {
    it("opens no list by a prefix that is not shipped", () => {
        const shipped = setup(fs.readdirSync(path.join(__dirname, "../CommandLayer.spoon2/plugins")).map((file) => plugin(file.replace(/\.js$/, "")))).kernel.getPickers().map(({ prefix }) => prefix)
        for (const page of PAGES) for (const [, query] of read(page).matchAll(/"?query"?: "([^"]* )"/g)) assert.ok(shipped.includes(query), `${page}: ${query}`)
    })
})

describe("the names in the documentation", () => {
    const names = fs.readdirSync(path.join(__dirname, "../CommandLayer.spoon2/plugins")).map((file) => file.replace(/\.js$/, ""))
    const { kernel } = setup(names.map(plugin), { settings: JSON.stringify(Object.fromEntries(names.map((name) => [`${name}.enabled`, true]))) })
    const lists = kernel.getPickers().map(({ name }) => name)

    it("opens only lists that are shipped, or that the page makes itself", () => {
        for (const page of PAGES) {
            const text = read(page)
            const own = [...text.matchAll(/"([\w.]+)": \{\n\s+"title"|\bname: "([\w.]+)"/g)].map(([, inSettings, inPlugin]) => inSettings ?? inPlugin)
            // An input of a task asks with any source, as a question does.
            const sources = /"type": "command"/.test(text) ? kernel.getSources().map(({ name }) => name) : []
            for (const [, name] of text.matchAll(/"?\bpicker"?: "([^"]+)"/g)) assert.ok([...lists, ...own, ...sources].includes(name), `${page}: ${name}`)
        }
    })

    it("names only what is there, for keys and plugins of one's own", () => {
        const known = new Set([...kernel.getCommands().map(({ id }) => id), ...kernel.getSources().map(({ name }) => name), ...lists, ...Object.keys(kernel.settingsSchema().properties)])
        const { sourceOf } = require("../tools/lib/plugin-source.js")
        for (const name of names) for (const [, id] of sourceOf(name).others.matchAll(/`([a-z0-9]+\.[a-zA-Z.]+)`/g)) if (id.startsWith(`${name}.`)) assert.ok(known.has(id), `plugins/${name}.js: ${id}`)
    })
})

describe("several Macs in the documentation", () => {
    const mac = (isWork) => {
        const code = /## Several Macs[\s\S]*?```js\n([\s\S]*?)```/.exec(CONFIGURATION)?.[1]
        const module = { exports: null }
        new Function("module", code ?? "")(module)
        return (settings = null) => setup([plugin("workbench"), module.exports], { settings, services: { fs: { exists: (file) => isWork && file === "~/.work-mac" } } })
    }

    it("gives one Mac another default, which settings.json still wins over", () => {
        for (const [isWork, settings, screen] of [[true, null, "mouse"], [false, null, "focusedWindow"], [true, '{ "quickOpen.screen": "primary" }', "primary"]]) {
            const { kernel, problems } = mac(isWork)(settings)
            assert.deepEqual(problems, [])
            assert.equal(kernel.setting("quickOpen.screen"), screen)
        }
    })

    it("names every file that the launcher writes itself", () => {
        const written = /const WRITTEN = (\[.*\])/.exec(read("CommandLayer.spoon2/host/index.js"))?.[1]
        const ignored = /## Several Macs[\s\S]*?```\n([\s\S]*?)```/.exec(CONFIGURATION)?.[1].trim().split("\n")
        assert.deepEqual(ignored?.sort(), JSON.parse(written ?? "null").sort())
    })
})

describe("the lists in the documentation", () => {
    const page = read("docs/configure/lists.md")
    const example = (chapter) => JSON.parse(`{ ${page.split(`## ${chapter}\n`)[1]?.match(/```json\n([\s\S]*?)```/)?.[1]} }`).pickers
    const settings = JSON.stringify({ pickers: { ...example("What the first list shows before you type"), ...example("A list of your own") } })

    it("name sources that exist", () => {
        const { kernel, problems } = setup(["workbench", "calendar", "favorites", "apps", "browser", "files", "projects", "ssh", "windows", "zoxide"].map(plugin), { settings })
        assert.deepEqual(problems, [])
        const known = kernel.getSources().map((source) => source.name)
        const named = /Sources you can name include ([^\n]*?)\. An editor/.exec(page)?.[1].match(/`[^`]+`/g).map((name) => name.slice(1, -1)) ?? []
        assert.ok(named.length > 5)
        for (const name of [...named, "projects", "browser.tabs"]) assert.ok(known.includes(name), name)
    })

    it("put the sections first and add a list of two sources", async () => {
        const source = (name, labels) => () => ({
            name: name.split(".")[0],
            sources: { [name]: { mode: "list", pickers: ["root"], rows: () => labels.map((label) => ({ kind: "test", id: label, label })) } },
        })
        const { kernel, host, problems } = setup([
            source("apps", ["App"]), source("browser.tabs", ["T1", "T2", "T3", "T4"]), source("projects", ["P1", "P2", "P3", "P4"]), source("calendar.next", []), source("favorites", []), plugin("workbench"),
        ], { settings })
        assert.deepEqual(problems, [])
        kernel.enter()
        await settle()
        assert.deepEqual(host.labels().slice(0, 6), ["P1", "P2", "P3", "T1", "T2", "T3"])
        kernel.enter()
        kernel.enter({ query: "work " })
        await settle()
        assert.deepEqual(host.labels(), ["P1", "P2", "P3", "P4", "T1", "T2", "T3", "T4"])
    })
})

describe("the declared settings in the documentation", () => {
    const controls = (made) => made.kernel.settingsSchema().properties

    for (const [file, after] of [["docs/write/plugin.md", "## Settings of a plugin"], ["docs/write/reference.md", "## Settings of a plugin"]]) {
        it(`${file} declares settings that load and are checked`, () => {
            const text = fs.readFileSync(path.join(__dirname, "..", file), "utf8")
            const code = /```js\n([\s\S]*?)```/.exec(text.slice(text.indexOf(after)))?.[1]
            const { configuration } = new Function(`return { ${code} }`)()
            const made = setup([() => ({ name: "mine", configuration })])
            assert.deepEqual(made.problems, [])
            for (const key of Object.keys(configuration)) assert.ok(controls(made)[`mine.${key}`], key)
            const list = Object.keys(configuration).find((key) => configuration[key].type === "array")
            const wrong = setup([() => ({ name: "mine", configuration })], { settings: JSON.stringify({ [`mine.${list}`]: [{}] }) })
            assert.equal(wrong.problems.length, 1)
        })
    }
})

describe("the documentation", () => {
    const names = fs.readdirSync(path.join(__dirname, "../CommandLayer.spoon2/plugins")).map((file) => file.replace(/\.js$/, ""))

    it("has examples that load with the shipped plugins, each alone", () => {
        // A Spoon's settings are known only while it is loaded.
        // The entries of a recipe belong together, and recipes.test.js loads them so.
        const blocks = PAGES.filter((page) => !page.startsWith("docs/spoons/") && page !== "docs/use/recipes.md").flatMap((page) => [...read(page).matchAll(/```json\n([\s\S]*?)```/g)].map(([, text]) => text))
        assert.ok(blocks.length >= 40, `only ${blocks.length} examples`)
        // Two examples go on from another one: a key for the list "sound", and a name for some keys.
        const sound = JSON.parse(`{ ${blocks.find((text) => text.includes('"sound": {'))} }`)
        const media = blocks.find((text) => text.includes('"ctrl+alt+k m p"'))
        for (const text of blocks) {
            const isKeys = text.startsWith("{")
            const settings = isKeys ? sound : JSON.parse(`{ ${text} }`)
            if (settings.pickers?.home) settings.pickers = { ...sound.pickers, ...settings.pickers }
            // The Spoons MediaStack and WiiM bring these.
            const plex = () => ({ name: "plex", commands: [{ id: "plex.watch", title: "Watch", run() {} }], context: { wiimSource: () => "HDMI" } })
            // The host has this presenter; the stand-in for it has only the key panels.
            const rich = () => ({ name: "rich", presenters: Object.fromEntries(["richChooser", "grid"].map((name) => [name, { replaces: true, show() {}, update() {}, hide() {}, highlighted: () => 0 }])) })
            const { problems } = setup([...names.map(plugin), plex, rich], { settings: JSON.stringify(settings), keybindings: `[${isKeys ? text : text.includes("quickOpen.keyGroups") ? media : ""}]` })
            assert.deepEqual(problems, [], text)
        }
    })

    it("names each key and word of the sets like other tools, and no others", () => {
        const rows = read("docs/start/coming-from.md").split("| Like |")[1].split("\n\n")[0].split("\n").slice(2).map((row) => row.split(" | "))
        const { TOOLS } = require("../CommandLayer.spoon2/lib/liketools.js")
        assert.deepEqual(rows.map(([tool]) => tool.slice(2)), Object.keys(TOOLS))
        // Written as a person knows the key. `right` and the keys on the rows are there without the set.
        const shown = (key) => key.replace("enter", "return")
        for (const [name, opens, looks, more] of rows) {
            const { settings, keybindings } = TOOLS[name.slice(2)]
            const named = [...`${opens} ${more}`.matchAll(/`([^`]+)`/g)].map(([, text]) => text).filter((text) => text !== "right")
            const words = [...(settings["aliases.commands"] ?? []).map(({ alias }) => alias), ...[...settings["quicklinks.links"] ?? [], ...Object.values(settings.pickers ?? {})].flatMap(({ prefix }) => prefix?.trim() ?? [])]
            const keys = [...new Set(keybindings.map(({ key }) => shown(key)))].filter((key) => key !== "space")
            assert.deepEqual(named.sort(), [...keys, ...words].sort(), name)
            assert.equal(more.includes("A space in the empty field"), keybindings.some(({ key }) => key === "space"), name)
            assert.equal(looks.includes("`cmd+1` to `cmd+9`"), settings["quickOpen.showRowKeys"] === true, name)
        }
    })

    it("has sets of keys like those of other tools that are read without a mistake", () => {
        for (const [tool, { settings, keybindings }] of Object.entries(require("../CommandLayer.spoon2/lib/liketools.js").TOOLS)) {
            const { problems } = setup(names.map(plugin), { settings: JSON.stringify(settings), keybindings: JSON.stringify(keybindings) })
            assert.deepEqual(problems, [], tool)
        }
    })

    it("has tasks that are read without a mistake", () => {
        for (const page of ["docs/plugins/tasks.md", "docs/configure/entries.md"]) {
            const [, text] = /```jsonc\n(\{\n {2}"version"[\s\S]*?)```/.exec(read(page)) ?? []
            const { problems, kernel } = setup(names.map(plugin), { services: { readUserFile: (name) => name === "tasks.json" ? text : null } })
            assert.deepEqual(problems, [])
            assert.ok(kernel.getCommands().some(({ id }) => id === "tasks.countLines"), page)
        }
    })

    it("has snippets that are read without a mistake", () => {
        for (const [page, known] of [["docs/plugins/snippets.md", ["Reply", "Quote", "Name and Path"]], ["docs/configure/entries.md", ["Reply"]]]) {
            const [, text] = /```jsonc\n(\{\n {2}"Reply"[\s\S]*?)```/.exec(read(page)) ?? []
            const { value, error } = require("../CommandLayer.spoon2/lib/jsonc.js").parse(text)
            const { snippets } = require("../CommandLayer.spoon2/lib/snippets.js").readSnippets(value)
            assert.deepEqual([error, snippets.map(({ name, wrong, unused }) => [name, wrong, unused])], [null, known.map((name) => [name, null, []])], page)
        }
    })

    it("links only to files and headings that exist", () => {
        const headings = (text) => [...text.matchAll(/^#+ (.*)$/gm)].map(([, title]) => title.toLowerCase().replace(/[^\w\- ]/g, "").replace(/ /g, "-"))
        for (const page of [...WRITTEN, "CONTRIBUTING.md"]) {
            for (const [, target] of read(page).replace(/`[^`\n]*`/g, "").matchAll(/\]\((?!https?:)([^)]+)\)/g)) {
                const [file, anchor] = target.split("#")
                const at = file ? path.join(path.dirname(page), file) : page
                assert.ok(fs.existsSync(path.join(__dirname, "..", at)), `${page}: ${target}`)
                if (anchor) assert.ok(headings(read(at)).includes(anchor), `${page}: ${target}`)
            }
        }
    })

    it("installs the launcher in the same way in the README and on the page Install", () => {
        const setups = (page) => [...read(page).matchAll(/^( *)```js\n([\s\S]*?)^ *```/gm)].map(([, indent, code]) => code.replaceAll(new RegExp(`^${indent}`, "gm"), "")).filter((code) => code.includes('source: "saemeon/CommandLayer.spoon2"'))
        assert.equal(setups("README.md").length, 2)
        assert.deepEqual(setups("docs/start/install.md"), setups("README.md"))
    })

    it("calls a page by the same name in the sidebar and in its heading", () => {
        const { PAGES: sidebar } = require("../tools/generate-site.js")
        for (const { file, title } of sidebar.filter(({ file }) => file !== "README.md" && file !== INDEX)) assert.equal(/^# (.+)$/m.exec(read(file))?.[1], title, file)
    })

    it("says nothing twice on one page", () => {
        // Several extensions can have the same piece of news.
        for (const page of PAGES.filter((each) => each !== "docs/news.md")) {
            const lines = read(page).replace(/^ *```[\s\S]*?^ *```/gm, "").split("\n").filter((line) => line.length > 60 && !line.startsWith("|") && !line.startsWith("1. Switch on the plugin"))
            assert.deepEqual(lines.filter((line, index) => lines.indexOf(line) !== index), [], page)
        }
    })

    it("has one line in Contributing for each page on what belongs there", () => {
        const named = [...read("docs/write/contributing.md").matchAll(/^\| \[`[^`]+`\]\(([^)]+)\) \| /gm)].map(([, file]) => path.posix.join("docs/write", file))
        assert.deepEqual(named.sort(), [...WRITTEN].sort())
    })

    it("has a page for every shipped plugin, and stores none", () => {
        for (const name of names) {
            assert.ok(MADE[`docs/plugins/${name}.md`], name)
            assert.ok(MADE[INDEX].includes(`](${name}.md)`), name)
        }
        for (const file of Object.keys(MADE)) assert.ok(!fs.existsSync(path.join(__dirname, "..", file)), `${file} is made for the website, and is not stored`)
        assert.match(MADE["docs/lists.md"], /\n\| Context \| .* \| `context ` \| \[Context\]\(plugins\/context\.md\) \| `context` \|\n/)
    })

    it("names every source that a list can have on the page of its plugin", () => {
        const { kernel } = setup(names.map(plugin), { settings: JSON.stringify(Object.fromEntries(names.map((name) => [`${name}.enabled`, true]))) })
        const sources = kernel.getSources().filter(({ plugin: from, mode }) => from && mode !== "actions")
        assert.ok(sources.length > 90)
        for (const { name, plugin: from } of sources) assert.ok(MADE[`docs/plugins/${from}.md`].includes(`\n| \`${name}\` | `), name)
        for (const row of ["| `browser.tabs` | `tab` | Tabs, Root, Recent |", "| `files.templates` | `template` | New |", "| `git.stashes` |  |  |"]) assert.ok(Object.values(MADE).some((text) => text.includes(`\n${row}\n`)), row)
    })

    it("has a page for every Spoon that joins the launcher, with the text of the Spoon", { skip: noSpoons }, () => {
        const page = (name) => MADE[`docs/spoons/${name}.md`]
        for (const name of ["AutoQuit", "KeyboardLock", "KeyPanel", "MediaStack", "RichChooser", "ScreenEffects", "Timers", "VoiceInput", "WiiM"]) assert.ok(page(name), name)
        assert.equal(page("CanvasElements"), undefined, "it shows nothing in the launcher")
        assert.match(page("WiiM"), /hs\.spoons\.use\("WiiM", \{ source: "saemeon\/Spoons2" \}\)[\s\S]*## How to use it\n\n`wiim ` lists/)
        // It has to be started, which its own example says, and nothing for the launcher.
        // A Spoon names its author. A plugin of the launcher does not.
        assert.match(page("WiiM"), /^Version [\d.]+ · by Simon Niederberger · /m)
        assert.ok(!Object.entries(MADE).some(([file, text]) => file.startsWith("docs/plugins/") && text.includes("by Simon Niederberger")))
        assert.match(page("AutoQuit"), /source: "saemeon\/Spoons2",\n.*apps[\s\S]*start: true/)
        assert.equal(page("Timers").split("hs.spoons.use(").length, 2)
    })

    it("has the version of every plugin as it is now", () => {
        const { versions, VERSIONS } = require("../tools/plugin-versions.js")
        const { versions: now, mistakes } = versions()
        assert.deepEqual(mistakes, [])
        assert.deepEqual(JSON.parse(read(VERSIONS)), now, "run npm run versions")
    })

    it("knows the categories and the permissions that the plugins name", () => {
        for (const { name, categories, permissions } of require("../tools/lib/plugin-facts.js").shipped().plugins) {
            assert.ok(categories.length && categories.every((each) => each in CATEGORIES), `${name}: ${categories}`)
            for (const each of Object.keys(permissions)) assert.ok(PERMISSIONS.includes(each), `${name}: ${each}`)
        }
    })

    it("makes a website whose links lead to its own pages, headings and pictures", () => {
        const { site } = require("../tools/generate-site.js")
        const files = site()
        // The pictures are not drawn here, but each has its example.
        const drawn = new Set(Object.entries(require("../tools/lib/examples.js").shippedExamples()).flatMap(([name, examples]) => examples.map((_, index) => `example-${name}-${index + 1}.svg`)).concat(Object.keys(require("../tools/lib/examples.js").LOOKS)))
        const isThere = (target) => target in files || drawn.has(target) || noSpoons && target.startsWith("spoon-")
        // A written page names the address of one that only the website has.
        for (const page of [...WRITTEN, "CONTRIBUTING.md"]) for (const [, target] of read(page).matchAll(/\]\(([^)]+)\)/g)) {
            if (!target.startsWith(SITE)) continue
            const [file, anchor] = target.slice(SITE.length).split("#")
            assert.ok(!file || isThere(file), `${page}: ${target}`)
            if (anchor && file in files) assert.ok(files[file].includes(`id="${anchor}"`), `${page}: ${target}`)
        }
        for (const [name, text] of Object.entries(files)) {
            if (!name.endsWith(".html")) continue
            for (const [, target] of text.matchAll(/(?:href|src)="(?!https?:)([^"]+)"/g)) {
                const [file, anchor] = target.split("#")
                assert.ok(!file || isThere(file) || fs.existsSync(path.join(__dirname, "..", file)), `${name}: ${target}`)
                if (anchor && (!file || file in files)) assert.ok(files[file || name].includes(`id="${anchor}"`), `${name}: ${target}`)
            }
        }
        assert.ok(files["index.html"].includes("<h2>Get started</h2>"))
        // The overview for a coding agent links every page and the contract, and stays short.
        const linked = [...files["llms.txt"].matchAll(/^- \[(.+?)\]\((.+?)\): /gm)].map(([, file, address]) => { assert.equal(address, SITE + file); assert.ok(file in files, file); return file })
        assert.deepEqual(linked.sort(), [...WRITTEN.filter((file) => file !== "docs/write/style.md"), INDEX, "docs/news.md", "docs/keys.md", "docs/lists.md", "docs/commands.md", "docs/reference.md"].sort())
        // It begins with the page for agents, whose links are addresses there.
        assert.ok(files["llms.txt"].includes("## What runs code"))
        assert.deepEqual([...files["llms.txt"].matchAll(/\]\((?!https:\/\/)([^)]+)\)/g)], [])
        assert.equal([...files["extensions.html"].matchAll(/class="card"/g)].length, Object.keys(files).filter((name) => /^(plugin|spoon)-(?!reference).*\.html$/.test(name)).length, "a card for each page")
        // A page that is gone leads to the one that has the chapter now.
        const leads = (old, hash) => {
            const location = { hash, replace: (to) => { location.to = to } }
            new Function("location", /<script>([\s\S]*)<\/script>/.exec(files[old])?.[1] ?? "")(location)
            return location.to
        }
        for (const [old, hash, to] of [["plugins.html", "#text", "extensions.html"], ["configuration.html", "", "configure-settings.html"], ["configuration.html", "#keys", "configure-keys.html"],
            ["configuration.html", "#placeholders", "configure-entries.html"], ["using.html", "#permissions", "start-install.html"], ["events.html", "#the-full-way", "automate-command-line.html"],
            ["configure-requirements.html", "", "configure-entries.html#what-a-command-requires"], ["configuration.html", "#what-a-command-requires", "configure-entries.html"]]) assert.equal(leads(old, hash), to + hash)
        assert.match(files["docs/configure/requirements.md"], /\]\(entries\.md#what-a-command-requires\)/)
        // The style guide is for contributors: its page is there, and the sidebar does not have it.
        assert.ok(!files["index.html"].includes("write-style.html"))
        assert.match(files["write-contributing.html"], /<main>[\s\S]*href="write-style\.html"/)
        assert.match(files["write-style.html"], /href="write-contributing\.html" aria-current="page"/)
        // Each command is once on the page that has them all.
        const ids = [...files["docs/commands.md"].matchAll(/ \| `([^`]+)` \|$/gm)].map(([, id]) => id)
        assert.deepEqual(ids.sort(), require("../tools/lib/plugin-facts.js").shipped().plugins.flatMap(({ commands }) => commands.map(({ id }) => id)).sort())
        // Every page of the sidebar has the whole sidebar, and a heading.
        for (const name of ["configure-keys.html", "plugin-git.html"]) assert.ok(files[name].includes("<h2>Write your own</h2>") && files[name].includes("On this page"), name)
        // Those to start with are first, and exist: a wrong name would be missing without a word.
        const start = /Good to start with<\/h2>([\s\S]*?)<\/section>/.exec(files["extensions.html"])?.[1] ?? ""
        assert.equal([...start.matchAll(/class="card"/g)].length, noSpoons ? 5 : 6)
        assert.match(start, /^\s*<div class="cards">\s*<a class="card" href="plugin-windows\.html"/)
        assert.match(start, /<small>Built in · v[\d.]+ · <time>changed [\d-]+<\/time> · <abbr title="\d+ commands">⌘ \d+<\/abbr>/)
        // The cards can also be a list, which their script makes.
        assert.match(files["extensions.html"], /data-view="cards" aria-pressed="true">Cards<[\s\S]*data-view="list" aria-pressed="false">List</)
        // One menu has the kinds and the topics, and a link to one of them opens it.
        assert.equal([...files["extensions.html"].matchAll(/<select/g)].length, 1)
        assert.match(files["extensions.html"], /<option id="spoons">Spoons<\/option>/)
        for (const id of ["spoons", "built-in", "work-with-others"]) assert.ok(files["extensions.html"].includes(`id="${id}"`), id)
        assert.ok(files["llms.txt"].split(/\s+/).length < 1450)
        // The Markdown of a page leads to Markdown, and each page names its own.
        for (const [name, text] of Object.entries(files)) if (name.endsWith(".md")) {
            for (const [, target] of text.replace(/^( *)(`{3,})[\s\S]*?^\1\2$/gm, "").replace(/`[^`\n]*`/g, "").matchAll(/\]\(([^)\s]+)\)/g)) {
                const [file, anchor] = target.split("#")
                if (target.startsWith(SITE)) assert.ok(!file.endsWith(".html") || file === `${SITE}CommandLayer.html`, `${name}: ${target}`)
                else if (!/^([a-z]+:|#)/.test(target)) {
                    const at = path.posix.join(path.posix.dirname(name), file)
                    assert.ok(at in files || noSpoons && at.startsWith("docs/spoons/") || at.startsWith("assets/"), `${name}: ${target}`)
                    if (anchor && at in files) assert.ok([...files[at].matchAll(/^#+ (.*)$/gm)].some(([, title]) => title.toLowerCase().replace(/[^\w\- ]/g, "").replace(/ /g, "-") === anchor), `${name}: ${target}`)
                }
            }
        }
        assert.match(files["plugin-git.html"], /<link rel="alternate" type="text\/markdown" href="docs\/plugins\/git\.md">/)
        assert.match(files["configure-keys.html"], /<meta name="description" content="The quickest way to give something a key[^"<]+">/)
        const { version } = JSON.parse(read("CommandLayer.spoon2/spoon.json"))
        for (const [name, source] of [["configure-keys.html", "docs/configure/keys.md"], ["plugin-git.html", "CommandLayer.spoon2/plugins/git.js"], ["lists.html", null]]) {
            assert.equal(/href="[^"]+\/edit\/main\/([^"]+)">Edit this page/.exec(files[name])?.[1] ?? null, source, name)
            assert.ok(files[name].includes(`describes version ${version} of`), name)
        }
        assert.ok(!files["index.html"].includes("flowchart"))
    })
})

describe("the page of all default keys", () => {
    const page = MADE["docs/keys.md"]

    it("has the keys as the other pages write them, with what each does and when", () => {
        for (const row of ["| `alt+space` | Open the launcher |", "| `cmd+p` | Open the list Files |  |", "| `cmd+shift+k` | Send the typed text to a command | something is typed |",
            "| `shift+return` | Pick the highlighted row and keep the launcher open |  |", "| `cmd+1` to `cmd+0` | Pick one of the first 10 rows |  |", "| `m` | Maximize |"]) assert.ok(page.includes(`\n${row}\n`), row)
    })

    it("has every condition in words", () => { assert.doesNotMatch(page, /&&|isActions|viewItem|has[A-Z]/) })

    it("has each key that the page Search and lists names", () => {
        const table = /## Keys\n[\s\S]*?\n## /.exec(read("docs/use/search.md"))?.[0] ?? ""
        const named = [...table.matchAll(/^\| ([^|]+) \|/gm)].flatMap(([, cell]) => [...cell.matchAll(/`([^`]+)`/g)].map(([, key]) => key)).filter((key) => key !== "cmd+9")
        assert.ok(named.length > 12)
        for (const key of named) assert.ok(page.includes(`\`${key}\``), key)
    })
})

describe("the search of the website", () => {
    const { site } = require("../tools/generate-site.js")
    const files = site()
    const scope = /** @type {any} */ ({})
    new Function("globalThis", files["search-index.js"])(scope)
    const { pages: shown, entries } = scope.SEARCH

    it("knows each page, its chapters, and the settings, commands and lists on it", () => {
        const where = (name) => entries.filter(([each]) => each === name).map(([, page, chapter]) => `${shown[page][0]}#${chapter}`)
        assert.ok(where("Keys").includes("configure-keys.html#"))
        assert.ok(where("Key sequences").includes("configure-keys.html#key-sequences"))
        assert.ok(where("quickOpen.screen").includes("reference.html#"))
        assert.ok(where("files.recentLimit").includes("plugin-files.html#settings"))
        assert.deepEqual(entries.find(([name, , , more]) => name === "Lock Screen" && more)?.[3], "system.lockScreen")
        assert.deepEqual(where("Changelog"), [], "a chapter that every page has")
    })

    it("ends the page of each plugin with its changelog", () => {
        for (const [name, html] of Object.entries(files).filter(([name]) => /^plugin-.*\.html$/.test(name))) {
            const chapters = [...html.matchAll(/<h2 id="([^"]+)"/g)].map(([, id]) => id)
            if (chapters.includes("changelog")) assert.equal(chapters.at(-1), "changelog", name)
        }
        assert.match(files["plugin-workbench.html"], /<h2 id="changelog"/)
    })

    it("leads only to chapters that are there", () => {
        for (const [name, page, chapter] of entries) assert.ok(!chapter || files[shown[page][0]].includes(`id="${chapter}"`), `${name}: ${shown[page][0]}#${chapter}`)
    })
})

describe("the command line in the documentation", () => {
    const section = read("docs/automate/command-line.md")
    const [address, script] = [...section.matchAll(/```bash\n([\s\S]*?)```/g)].map(([, code]) => code)
    const added = [["calendar.addReminder", { text: "Call Anna & Ben tomorrow at 9" }], ["calendar.addReminder", { text: "Call Anna tomorrow at 9" }]]
    // Both commands take the arguments that the shipped one declares.
    const declared = () => { const { kernel } = setup([plugin("calendar")]); return Object.keys(kernel.getCommands().find((each) => each.id === "calendar.addReminder").args) }

    it("has an address that a shell encodes and the launcher reads", async (test) => {
        const folder = fs.mkdtempSync(path.join(os.tmpdir(), "address-"))
        try {
            // In place of macOS's `open`, one that says what it was given.
            fs.writeFileSync(path.join(folder, "open"), "#!/bin/sh\nprintf %s \"$1\"\n", { mode: 0o755 })
            const env = { ...process.env, PATH: `${folder}:${process.env.PATH}` }
            if (spawnSync("jq", ["--version"], { env }).error) { test.skip("jq is not installed"); return }
            const { protocol, host: event, searchParams } = new URL(execFileSync("/bin/sh", ["-c", address], { env, encoding: "utf8" }))
            const ran = []
            const timers = []
            let handle
            const calendar = () => ({ name: "calendar", commands: [{ id: "calendar.addReminder", args: { text: { text: true } }, run: (args) => { ran.push(["calendar.addReminder", args]) } }] })
            setup([plugin("urlhandler"), calendar], {
                settings: '{ "urlhandler.enabled": true, "urlhandler.commands": ["calendar.addReminder"] }',
                services: { after: (seconds, fn) => { timers.push(fn) }, urlEvents: { bind: (name, fn) => { if (name === event) handle = fn }, unbind() {} } },
            })
            for (const fn of timers) fn()
            assert.equal(protocol, "hammerspoon2:")
            handle(Object.fromEntries(searchParams))
            await settle()
            assert.deepEqual(ran, [added[0]])
            assert.deepEqual(Object.keys(ran[0][1]), declared())
        } finally { fs.rmSync(folder, { recursive: true }) }
    })

    it("has a line for hs2 that runs the command", () => {
        const ran = []
        const line = execFileSync("/bin/sh", ["-c", script.replace("| hs2 --no-prompt", "")], { encoding: "utf8" })
        assert.equal(line.trim().split("\n").length, 1, "hs2 reads one statement for each line")
        new Function("hs", line)({ spoons: { CommandLayer: { executeCommand: (...call) => { ran.push(call) } } } })
        assert.deepEqual(ran, [added[1]])
        assert.deepEqual(Object.keys(ran[0][1]), declared())
    })
})

describe("the example of a Spoon", () => {
    it("works without the launcher, and as a panel in it", async () => {
        const [, core, layer] = /## From a plugin to a Spoon[\s\S]*?```js\n([\s\S]*?)```[\s\S]*?```js\n([\s\S]*?)```/.exec(read("docs/write/spoon.md")) ?? []
        const load = (code, values) => { const module = { exports: /** @type {any} */ (null) }; new Function("module", ...Object.keys(values), code)(module, ...Object.values(values)); return module.exports }
        const awake = new Set()
        let ends = null
        const caffeine = load(core, { require: () => load(layer, {}), hs: {
            power: { preventSleep: (kind) => Boolean(awake.add(kind)), allowSleep: (kind) => awake.delete(kind) },
            timer: { doAfter: (seconds, fn) => { ends = [seconds, fn]; return { stop() {} } } },
        } })
        caffeine.bindings.toggle.pressed()
        assert.deepEqual([...awake], ["display"])
        // What was held is let go, also when the property has changed meanwhile.
        caffeine.display = false
        caffeine.bindings.toggle.pressed()
        assert.deepEqual([...awake], [])
        const { kernel, host, problems } = setup([plugin("workbench"), caffeine.commandLayer])
        kernel.enter({ query: "caffeine " })
        await settle()
        await host.pick("Keep Awake for an Hour")
        assert.deepEqual([[...awake], ends?.[0]], [["systemIdle"], 3600])
        ends?.[1]()
        assert.deepEqual([[...awake], caffeine.isOn(), problems], [[], false, []])
    })
})
