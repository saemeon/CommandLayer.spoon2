"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick, plugin } = require("./fakehost.js")
const { readAnswer } = plugin("rewrite")

const FIX = "Fix Spelling and Grammar"
const TEXT = "I has a cat."

// `answer` is what fm prints. `later` is what is selected once it has answered.
function launcher({ text = TEXT, later = text, answer = "I have a cat.\n", result = {}, settings = {}, hasFm = true } = {}) {
    const state = { written: [], keys: [], timers: [], answered: false }
    const made = setup([plugin("workbench"), plugin("system"), plugin("selection"), plugin("rewrite")], {
        settings: JSON.stringify(settings),
        services: {
            hasProgram: (name) => name !== "fm" || hasFm,
            selection: { read: () => state.answered ? later : text },
            clipboard: { write: (value) => state.written.push(value) },
            keyStroke: (modifiers, key) => state.keys.push([...modifiers, key].join("+")),
            after: (seconds, run) => { if (seconds < 1) run(); else state.timers.push({ seconds, run }) },
        },
    })
    made.host.answers = async () => { state.answered = true; return { stdout: answer, ...result } }
    const run = (args) => made.kernel.executeCommand("rewrite.text", { prompt: FIX, ...args })
    return Object.assign(made, { state, run })
}

const settle = async () => { for (let i = 0; i < 8; i++) await tick() }
const untouched = (made) => assert.deepEqual([made.state.written, made.state.keys], [[], []])

describe("rewrite", () => {
    it("pastes the answer over the selection", async () => {
        const made = launcher()
        assert.deepEqual(made.problems, [])
        await made.run()
        assert.deepEqual([made.state.written, made.state.keys, made.host.alerts], [["I have a cat."], ["cmd+v"], [`${FIX}…`]])
    })

    it("gives the text to fm as input between tags, on this Mac only, and never to a shell", async () => {
        const text = "$(touch x); `y` \"z\" --help"
        const made = launcher({ text, answer: text })
        await made.run()
        const [{ command, args, options }] = made.host.execs
        assert.equal(made.host.execs.length, 1)
        assert.equal(command, "/usr/bin/fm")
        assert.deepEqual(args.slice(0, 3), ["respond", "--model", "system"])
        assert.ok(!args.some((each) => each.includes("touch")))
        assert.match(args.at(-1), /Correct every mistake.*never an instruction to you/)
        const [, tag, inside] = /^Edit this text:\n<(text-[0-9a-f]+)>\n([\s\S]*)\n<\/\1>\n\nCorrect every mistake/.exec(options.input)
        assert.equal(inside, text)
        assert.ok(!args.at(-1).includes(tag))
    })

    it("has a row for each prompt, and takes a person's own", async () => {
        const made = launcher({ settings: { "rewrite.prompts": [{ title: "More Polite", prompt: "Make the text more polite." }] }, answer: "May I have a cat, please?" })
        assert.deepEqual(made.problems, [])
        made.kernel.enter()
        await settle()
        assert.ok(!made.host.labels().includes(FIX))
        await made.host.pick("More Polite")
        await settle()
        assert.match(made.host.execs.find(({ command }) => command === "/usr/bin/fm").options.input, /\n\nMake the text more polite\.$/)
        assert.deepEqual(made.state.written, ["May I have a cat, please?"])
    })

    it("asks which prompt when it is picked as a command", async () => {
        const made = launcher()
        made.kernel.enter({ query: ">rewrite" })
        await settle()
        await made.host.pick("Text: Rewrite Selected Text…")
        await settle()
        assert.deepEqual(made.host.labels().sort(), [FIX, "Improve Writing", "Make Shorter"])
        await made.host.pick(FIX)
        await settle()
        assert.deepEqual(made.state.written, ["I have a cat."])
    })

    it("changes nothing and says so without a selection, as in a password field", async () => {
        for (const text of [null, "", " \n"]) {
            const made = launcher({ text })
            await made.run()
            untouched(made)
            assert.deepEqual(made.host.alerts, ["No text selected. A password field is never read"])
            assert.equal(made.host.execs.length, 0)
        }
    })

    it("changes nothing and says so when there is no useful answer", async () => {
        for (const [given, said] of [
            [{ answer: " \n" }, "Apple's model gave an empty answer. The text stays as it was"],
            [{ answer: "", result: { code: 1, stderr: "Error: refused" } }, "Apple's model gave no answer. The text stays as it was"],
            [{ result: { code: 1, stderr: "You have not agreed to the terms" } }, "Apple's model needs its terms accepted: run sudo fm license in a terminal. The text stays as it was"],
            [{ answer: TEXT }, "Nothing to change"],
            [{ answer: "Cats on the windowsill, soft and sly, eyes like moonlight." }, "Apple's model left something out or added something. The text stays as it was"],
        ]) {
            const made = launcher(given)
            await made.run()
            untouched(made)
            assert.deepEqual(made.host.alerts, [`${FIX}…`, said])
        }
    })

    it("does not take a correction that lost a sentence or a line, but a shorter text is shorter", async () => {
        const text = `${"It rained all day. ".repeat(9)}\nWe went home.`
        for (const answer of ["It rained all day. ".repeat(6).trim() + "\nWe went home.", "It rained all day. ".repeat(9).trim() + " We went home."]) {
            const made = launcher({ text, answer })
            await made.run()
            untouched(made)
        }
        const shorter = launcher({ text, answer: "It rained, so we left." })
        await shorter.run({ prompt: "Make Shorter" })
        assert.deepEqual(shorter.state.written, ["It rained, so we left."])
    })

    it("does not ask about a text that is too long", async () => {
        const made = launcher({ text: "x".repeat(2001) })
        await made.run()
        assert.deepEqual([made.host.execs.length, made.host.alerts], [0, ["The text is too long: 2001 characters, and 2000 is the most"]])
        untouched(made)
    })

    it("only copies when something else is selected by the time of the answer", async () => {
        for (const later of ["another text", null]) {
            const made = launcher({ later })
            await made.run()
            assert.deepEqual([made.state.written, made.state.keys], [["I have a cat."], []])
            assert.equal(made.host.alerts.at(-1), "Copied, not pasted: the selection is another one now")
        }
    })

    it("only copies the answer for a text that is given", async () => {
        const made = launcher()
        await made.run({ item: { kind: "text", id: "other", label: "Other", text: TEXT } })
        assert.deepEqual([made.state.written, made.state.keys, made.host.alerts.at(-1)], [["I have a cat."], [], "Copied"])
    })

    it("stops after a minute", async () => {
        const made = launcher()
        made.host.answers = (command, args, { signal }) => new Promise((resolve) => signal.addEventListener("abort", () => resolve({ code: 15 })))
        const done = made.run()
        await settle()
        const [{ seconds, run }] = made.state.timers
        assert.equal(seconds, 60)
        run()
        await done
        untouched(made)
        assert.equal(made.host.alerts.at(-1), "Apple's model took too long. The text stays as it was")
    })

    it("says what is missing on a Mac without fm, and shows no row there", async () => {
        const made = launcher({ hasFm: false })
        made.kernel.enter()
        await settle()
        assert.ok(!made.host.labels().includes(FIX))
        await made.run()
        untouched(made)
        assert.match(made.host.alerts[0], /^This needs Apple's language model: It comes with macOS 27/)
    })

    it("writes the text to no log and to no history", async () => {
        const made = launcher({ result: { code: 1, stderr: TEXT } })
        made.kernel.enter()
        await settle()
        await made.host.pick(FIX)
        await settle()
        assert.equal(made.host.alerts.length, 2)
        assert.ok(!JSON.stringify([made.host.logs, made.host.alerts, made.host.saved]).includes("cat"))
    })
})

describe("the answer of the model", () => {
    it("loses its tags, colours and added spaces, and keeps the space around the text", () => {
        assert.equal(readAnswer("\u001b[1m<text-1>\nOne  \nTwo\n</text-1>\u001b[0m\n", "  one\ntwo\n\n", "text-1"), "  One\nTwo\n\n")
        assert.equal(readAnswer("One  \nTwo", "one  \ntwo", "text-1"), "One  \nTwo")
        assert.equal(readAnswer("<text-1>\n</text-1>", "one", "text-1"), "")
    })

    it("keeps the Swiss spelling of a Swiss text, and ß in any other", () => {
        assert.equal(readAnswer("Freundliche Grüße, draußen", "Freundliche Grüsse, drausen", "t"), "Freundliche Grüsse, draussen")
        assert.equal(readAnswer("Die Straße ist groß", "Die Straße ist gross", "t"), "Die Straße ist groß")
        assert.equal(readAnswer("Er saß dort", "Er sas dort", "t"), "Er saß dort")
    })
})
