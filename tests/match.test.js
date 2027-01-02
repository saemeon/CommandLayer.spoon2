"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { create } = require("../CommandLayer.spoon2/core/match.js")
const shipped = require("../CommandLayer.spoon2/core/synonyms.js")
const settings = require("../CommandLayer.spoon2/core/settings.js")

const match = {
    find: (rows, text, at = undefined, type = "fuzzy", smartCase = false) => create({ type: /** @type {any} */ (type), smartCase }).find(rows, text, at),
    guess: (rows, text) => create().guess(rows, text),
}
const labels = (found) => found.map((entry) => entry.row.label)

describe("match", () => {
    it("looks at the first 400 characters of the keywords", () => {
        const row = (length) => ({ label: "tears", keywords: ["x".repeat(length), "congrats"] })
        assert.equal(labels(match.find([row(300)], "congrats")).length, 1)
        assert.equal(labels(match.find([row(400)], "congrats")).length, 0)
    })

    const rows = [
        { label: "Safari" }, { label: "System Settings" }, { label: "Visual Studio Code", keywords: ["vscode"] },
        { label: "Mail" }, { label: "Maps" },
    ]

    it("keeps every row in order for an empty query", () => {
        assert.deepEqual(labels(match.find(rows, "")), rows.map((row) => row.label))
        assert.deepEqual(labels(match.find(rows, "  ")), rows.map((row) => row.label))
    })

    it("matches letters in order and drops what does not match", () => {
        assert.deepEqual(labels(match.find(rows, "sfr")), ["Safari"])
        assert.deepEqual(labels(match.find(rows, "xyz")), [])
    })

    it("needs every word of the query", () => {
        assert.deepEqual(labels(match.find(rows, "s set")), ["System Settings"])
        assert.deepEqual(labels(match.find(rows, "ma il")), ["Mail"])
    })

    it("matches keywords beside the label", () => {
        assert.deepEqual(labels(match.find(rows, "vscode")), ["Visual Studio Code"])
    })

    it("puts the better match first", () => {
        assert.equal(labels(match.find(rows, "ma"))[0], "Mail")
        assert.equal(labels(match.find(rows, "s"))[0], "Safari")
    })

    it("matches words as VS Code's command palette does", () => {
        const all = ["Git: Pull", "Go to Page", "Log Popup", "Visual Studio Code", "openGitProject"].map((label) => ({ label }))
        const words = (text) => { const at = new Map(); const found = match.find(all, text, at, "words"); return found.map(({ row }) => [row.label, at.get(row).map((each) => row.label[each]).join("")]) }
        assert.deepEqual(words("gp"), [["Git: Pull", "GP"], ["Go to Page", "GP"], ["openGitProject", "GP"]])
        assert.deepEqual(words("git pu"), [["Git: Pull", "GitPu"]])
        assert.deepEqual(words("vscode"), [["Visual Studio Code", "VSCode"]])
        assert.deepEqual(words("vis code"), [["Visual Studio Code", "VisCode"]])
        // Letters inside a word have to stand together. Words can come in another order.
        assert.deepEqual(words("stdio"), [])
        assert.deepEqual(words("pull git"), [["Git: Pull", "GitPull"]])
        assert.deepEqual(words("pull page"), [])
        assert.deepEqual(words("ull"), [["Git: Pull", "ull"]])
        // A whole word before the starts of several.
        assert.deepEqual(match.find([{ label: "Paste All Links" }, { label: "My Pal" }], "pal", undefined, "words").map(({ row }) => row.label), ["My Pal", "Paste All Links"])
        assert.deepEqual(words("p").map(([label]) => label), ["Log Popup", "Git: Pull", "Go to Page", "openGitProject"])
        assert.deepEqual(match.find([{ label: "Quit", keywords: ["vscode"] }], "vscode", undefined, "words").length, 1)
    })

    it("does not look at accents and capitals, but at capitals with smartCase", () => {
        const all = ["Zürich Map", "Café", "Łódź", "Smørrebrød", "Git: Pull", "Cafe\u0301 Noir"].map((label) => ({ label }))
        for (const type of /** @type {const} */ (["fuzzy", "contiguous", "words"])) {
            const found = (text, smart) => match.find(all, text, undefined, type, smart).map(({ row }) => row.label.normalize("NFC"))
            assert.deepEqual([found("zurich"), found("ZÜRICH"), found("Zu\u0308rich")], [["Zürich Map"], ["Zürich Map"], ["Zürich Map"]], type)
            assert.deepEqual([found("lodz"), found("smorrebrod"), found("GIT")], [["Łódź"], ["Smørrebrød"], ["Git: Pull"]], type)
            assert.deepEqual(found("café").sort(), ["Café", "Café Noir"], type)
            assert.deepEqual([found("GIT", true), found("Git", true), found("git", true)], [[], ["Git: Pull"], ["Git: Pull"]], type)
        }
        const at = new Map()
        match.find(all, "map", at, "words")
        assert.deepEqual(at.get(all[0]), [7, 8, 9])
    })

    it("finds a title in any script as it is written, also in the parts that some file names have", () => {
        const titles = ["Мой файл", "Настройки", "プログラム", "ブック", "がくせい", "한글 메모", "Ρυθμίσεις", "Ёлка", "שלום", "设置"]
        for (const type of /** @type {const} */ (["fuzzy", "contiguous", "words"])) {
            for (const title of titles) for (const form of ["NFC", "NFD"]) {
                const all = [{ label: title.normalize(form) }]
                for (const text of [title, title.normalize("NFD")]) assert.equal(match.find(all, text, undefined, type).length, 1, `${type}: ${title} ${form}`)
            }
            // An accent does not count, but й, ブ and 한 are not и, フ and 하.
            const found = (text) => labels(match.find(titles.map((label) => ({ label })), text, undefined, type))
            assert.deepEqual([found("ρυθμισεις"), found("елка"), found("мои"), found("フック"), found("하글")], [["Ρυθμίσεις"], ["Ёлка"], [], [], []], type)
        }
        const at = new Map()
        const folder = { label: "한글 mail".normalize("NFD") }
        match.find([folder], "mail", at)
        assert.equal(at.get(folder).map((place) => folder.label[place]).join(""), "mail")
    })

    it("finds ß, æ and œ by two letters, and marks the letter itself", () => {
        const all = ["Lange Straße 12", "Œuvre", "Ærø", "Strasse"].map((label) => ({ label }))
        for (const type of /** @type {const} */ (["fuzzy", "contiguous", "words"])) {
            const at = new Map()
            const found = (text) => match.find(all, text, at, type).map(({ row }) => [row.label, at.get(row).map((place) => row.label[place]).join("")])
            assert.deepEqual(found("strasse").sort(), [["Lange Straße 12", "Straße"], ["Strasse", "Strasse"]], type)
            assert.deepEqual(found("straße").sort(), [["Lange Straße 12", "Straße"], ["Strasse", "Strasse"]], type)
            assert.deepEqual([found("12"), found("oeuvre"), found("œuvre"), found("aero")], [[["Lange Straße 12", "12"]], [["Œuvre", "Œuvre"]], [["Œuvre", "Œuvre"]], [["Ærø", "Ærø"]]], type)
        }
        assert.deepEqual(labels(create().guess(all, "strassse")), ["Lange Straße 12", "Strasse"])
    })

    it("counts the match in the title, also where the keywords match better", () => {
        const all = [
            { label: "Voice: Speak a Command", keywords: ["voice.speak"] }, { label: "VS Code: Show Task Menu…", keywords: ["vscode.showTaskMenu"] },
            { label: "Visual Studio Code", keywords: ["com.microsoft.VSCode"] }, { label: "Screenshot: Show Toolbar", keywords: ["screenshots.toolbar", "shot"] },
            { label: "Unrelated", keywords: ["vsc"] },
        ]
        const { find } = create({ strictness: "medium", synonyms: shipped })
        const at = new Map()
        const found = labels(find(all, "vsc", at))
        assert.ok(found.indexOf("Visual Studio Code") < found.indexOf("Voice: Speak a Command"), found.join(", "))
        assert.deepEqual(at.get(all[2]), [0, 7, 14])
        assert.equal(found.at(-1), "Unrelated")
        assert.ok(labels(find(all, "shot")).slice(0, 2).includes("Screenshot: Show Toolbar"))
        // The same score with the keywords as without them.
        const score = (row) => find([row, { label: "vsc vsc" }], "vsc").find((entry) => entry.row === row)?.score
        assert.equal(score(all[2]), score({ label: "Visual Studio Code" }))
        // What the whole text does not have is not found by the title.
        assert.deepEqual(labels(find([{ label: "Git: Pull", keywords: ["push"] }], "git !push")), [])
    })

    it("puts of equal matches the one that starts earlier first, then the shorter title, then the one given first", () => {
        for (const type of /** @type {const} */ (["fuzzy", "contiguous", "words"])) {
            const order = (text, ...titles) => labels(match.find(titles.map((label) => ({ label })), text, undefined, type))
            assert.deepEqual(order("sleep", "Keep Awake: Allow Sleep", "System: Sleep Displays", "System: Sleep"), ["System: Sleep", "System: Sleep Displays", "Keep Awake: Allow Sleep"], type)
            assert.deepEqual(order("note", "Obsidian: Open Daily Note", "Notes App", "Notes"), ["Notes", "Notes App", "Obsidian: Open Daily Note"], type)
            assert.deepEqual(order("ma", "Maps", "Mail"), ["Maps", "Mail"], type)
            // Found by their keywords only, or in a list with an order of its own: as given.
            assert.deepEqual(labels(match.find([{ label: "Long Title", keywords: ["word"] }, { label: "Title", keywords: ["word"] }], "word", undefined, type)), ["Long Title", "Title"], type)
            assert.deepEqual(labels(create({ type }).find([{ label: "My Notes" }, { label: "Our Note" }], "note", undefined, true)), ["My Notes", "Our Note"], type)
        }
    })

    it("takes the signs of fzf as letters when nothing is found with their meaning", () => {
        const all = ["US$ rates", "!important", "^caret", "'quoted", "a | b", "Maps"].map((label) => ({ label }))
        for (const type of /** @type {const} */ (["fuzzy", "contiguous", "words"])) {
            const at = new Map()
            const found = (text, rows = all) => match.find(rows, text, at, type).map(({ row }) => [row.label, at.get(row).map((place) => row.label[place]).join("").replace(" ", "")])
            assert.deepEqual([found("us$"), found("US$ ra"), found("^caret")], [[["US$ rates", "US$"]], [["US$ rates", "US$ra"]], [["^caret", "^caret"]]], type)
            assert.deepEqual(found("!important", [all[1]]), [["!important", "!important"]], type)
            assert.deepEqual(found("!nothing", [all[1]]).length, type === "words" ? 0 : 1, type)
        }
        // With a meaning that finds something they keep it.
        assert.deepEqual([labels(match.find(all, "^ma")), labels(match.find(all, "ps$")), labels(match.find(all, "!a"))], [["Maps"], ["Maps"], ["'quoted"]])
        assert.deepEqual(labels(match.find([{ label: "Total US$" }, { label: "Bus" }], "us$")), ["Bus"])
    })

    it("finds a keyword below a label, and only by the parts of its words", () => {
        const all = [{ label: "Toggle Dark Mode", keywords: ["theme", "system.toggleDarkMode"] }, { label: "Theme Park" }, { label: "Show Problems", keywords: ["errors", "warnings"] }]
        const found = (text) => match.find(all, text).map(({ row }) => row.label)
        assert.deepEqual(found("theme"), ["Theme Park", "Toggle Dark Mode"])
        assert.deepEqual([found("syst"), found("dark theme"), found("'theme")], [["Toggle Dark Mode"], ["Toggle Dark Mode"], ["Theme Park", "Toggle Dark Mode"]])
        // s, o and p in the label, r and g far apart in the keywords.
        assert.deepEqual([found("sprg"), found("shpb")], [[], ["Show Problems"]])
    })

    it("guesses a text with one mistake in a word", () => {
        const all = ["System Settings", "Safari", "Mail", "Set Volume"].map((label) => ({ label, keywords: label === "Mail" ? ["letters"] : [] }))
        const guessed = (text) => match.guess(all, text).map(({ row }) => row.label)
        // Swapped, wrong, missing, too many, and at the end.
        for (const text of ["settigns", "sattings", "setings", "setttings", "settingz", "SETTIGNS"]) assert.deepEqual(guessed(text), ["System Settings"], text)
        assert.deepEqual(guessed("sy settigns"), ["System Settings"])
        assert.deepEqual(guessed("lettesr"), ["Mail"])
        // The first letter, two mistakes, and a short word.
        assert.deepEqual([guessed("aettings"), guessed("settigsn"), guessed("mal"), guessed("mxl")], [[], [], [], []])
        assert.deepEqual(guessed("sxt volume"), [])
    })

    it("allows more mistakes in a longer word, up to the number set", () => {
        const guess = (typos, text) => labels(create({ typos }).guess([{ label: "Screen Recording Preferences" }, { label: "Internationalisation" }], text))
        // Two swaps in ten letters, three in twenty.
        assert.deepEqual([1, 2, 4].map((typos) => guess(typos, "prefreneces").length), [0, 1, 1])
        assert.deepEqual([0, 2, 3, 4].map((typos) => guess(typos, "itnernaitonalisaiton").length), [0, 0, 1, 1])
        // Two in six letters are too many, whatever is set.
        assert.deepEqual(guess(4, "rceodr"), [])
    })

    it("allows two mistakes from eight letters on", () => {
        const match = create({ typos: 2 })
        const all = [{ label: "System Preferences" }, { label: "Calendar" }]
        assert.deepEqual(labels(match.guess(all, "prefrenecs")), ["System Preferences"])
        assert.deepEqual(labels(match.guess(all, "calednra")), ["Calendar"])
        assert.deepEqual(labels(match.guess(all, "prfrneecs")), [])
    })

    it("finds a title by a word that means the same, whole words and their plurals only", () => {
        const all = [{ label: "Restart…" }, { label: "Shut Down…" }, { label: "Wi-Fi" }, { label: "Open Settings" }, { label: "Displays" }, { label: "Newsletter" }, { label: "Reboot Guide" }]
        for (const type of /** @type {const} */ (["fuzzy", "contiguous", "words"])) {
            const { find, guess } = create({ type, synonyms: shipped })
            const found = (text) => labels(find(all, text))
            assert.deepEqual([found("reboot"), found("power off"), found("wifi"), found("prefer"), found("monitor")], [["Reboot Guide", "Restart…"], ["Shut Down…"], ["Wi-Fi"], ["Open Settings"], ["Displays"]], type)
            assert.deepEqual(found("create"), [], type)
            assert.deepEqual(labels(guess(all, "reboto")), ["Restart…", "Reboot Guide"])
        }
        const pages = [{ label: "Privacy & Security" }, { label: "Privacy" }, { label: "Spelling and Grammar" }]
        for (const type of ["fuzzy", "contiguous", "words"]) {
            const { find } = create({ type, synonyms: shipped })
            // Also half typed, so that the row does not go away for a moment.
            for (const text of ["privacy an", "privacy and", "privacy and security", "privacy & security"]) assert.deepEqual(labels(find(pages, text)), ["Privacy & Security"], `${type}: ${text}`)
            assert.deepEqual(labels(find(pages, "spelling & grammar")), ["Spelling and Grammar"], type)
        }
        for (const type of ["fuzzy", "contiguous", "words"]) assert.deepEqual(labels(create({ type, synonyms: shipped }).find([{ label: "Disney+" }, { label: "Disney" }], "disney plus")), ["Disney+"], type)
        assert.deepEqual(labels(create({ synonyms: ["Newsletter, Bulletin"] }).find(all, "bulletin")), ["Newsletter"])
    })

    it("finds a title with curly quotes, long dashes and fixed spaces by the plain signs, and marks the same letters", () => {
        const all = [{ label: "Don\u2019t Allow" }, { label: "Wi\u2011Fi" }, { label: "Apple\u00a0Pay" }, { label: "Notes \u2013 Work" }]
        for (const type of /** @type {const} */ (["fuzzy", "contiguous", "words"])) {
            const { find } = create({ type })
            for (const [text, label] of [["don't", all[0].label], ["wi-fi", all[1].label], ["apple pay", all[2].label], ["notes - w", all[3].label], ["don\u2019t", all[0].label]]) assert.deepEqual(labels(find(all, text)), [label], `${type}: ${text}`)
            const positions = new Map()
            find(all, "wi-fi", positions)
            assert.deepEqual(positions.get(all[1]), [0, 1, 2, 3, 4], type)
        }
    })

    it("finds a performance app as a task manager", () => {
        const own = require("../CommandLayer.spoon2/core/match.js").create({ synonyms: require("../CommandLayer.spoon2/core/synonyms.js") })
        for (const text of ["task manager", "cpu", "performance", "memory", "ram", "processes"]) assert.equal(own.find([{ label: "Speed Performance Meter" }, { label: "Notes" }], text)[0]?.row.label, "Speed Performance Meter", text)
    })

    it("finds a short text in the keywords only where a word starts", () => {
        const all = [{ label: "Diary", keywords: ["agenda"] }, { label: "Weekend" }]
        for (const type of ["fuzzy", "contiguous", "words"]) {
            const found = (text) => labels(match.find(all, text, undefined, type)).sort()
            assert.deepEqual([found("gen"), found("end"), found("age"), found("genda")], [[], ["Weekend"], ["Diary"], ["Diary"]], type)
        }
    })

    it("leaves out a scattered fuzzy match when it is strict", () => {
        const all = ["Command: Show Problems", "Displays", "System Settings", "Visual Studio Code", "Google Chrome"].map((label) => ({ label }))
        const strict = (text) => labels(create({ strictness: "medium" }).find(all, text))
        assert.deepEqual(labels(match.find(all, "dspl")), ["Displays", "Command: Show Problems"])
        assert.deepEqual([strict("dspl"), strict("setings"), strict("vsc"), strict("chrm"), strict("afari"), strict("isplay"), strict("cmd"), strict("sual oogle"), strict("sual tudio")], [["Displays"], ["System Settings"], ["Visual Studio Code"], ["Google Chrome"], [], ["Displays"], [], [], ["Visual Studio Code"]])
    })

    it("ships groups of at least two words, none twice in a group", () => {
        for (const group of shipped) {
            const words = group.split(", ")
            assert.ok(words.length > 1 && new Set(words).size === words.length && group === group.toLowerCase(), group)
        }
    })

    it("scores the best match with 1, and nothing without a text", () => {
        assert.deepEqual(match.find(rows, "ma").map((entry) => entry.score), [1, 1])
        assert.ok(match.find(rows, "s").at(-1).score < 1)
        assert.deepEqual([...new Set(match.find(rows, "").map((entry) => entry.score))], [0])
    })
})

describe("match by words", () => {
    it("gives up on a long text in no time", () => {
        const words = create({ type: "words" })
        const start = Date.now()
        assert.deepEqual(words.find([{ label: "ab ".repeat(40) }], `${"ab ".repeat(7)}z`), [])
        assert.ok(Date.now() - start < 500)
    })
})

describe("chords", () => {
    it("writes a chord in one spelling", () => {
        assert.equal(settings.normalizeChord("Cmd+Shift+P"), "shift+cmd+p")
        assert.equal(settings.normalizeChord("command+option+control+k"), "ctrl+alt+cmd+k")
        assert.equal(settings.normalizeChord("hyper+space"), "ctrl+alt+shift+cmd+space")
        assert.equal(settings.normalizeChord("cmd+return"), "cmd+enter")
        assert.equal(settings.normalizeChord("cmd++"), "cmd++")
    })

    it("does not read a chord with no key or two keys", () => {
        assert.equal(settings.normalizeChord("cmd+"), null)
        assert.equal(settings.normalizeChord("cmd+shift"), null)
        assert.equal(settings.normalizeChord("a+b"), null)
        assert.equal(settings.normalizeChord(""), null)
        assert.equal(settings.normalizeChord(undefined), null)
    })

    it("knows the keys the search field needs", () => {
        for (const chord of ["a", "shift+a", "space", "backspace", "left", "cmd+v", "cmd+a"]) assert.equal(settings.editsText(chord), true, chord)
        for (const chord of ["cmd+k", "alt+space", "tab", "ctrl+n", "cmd+enter", "shift+cmd+p"]) assert.equal(settings.editsText(chord), false, chord)
    })
})
