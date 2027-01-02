"use strict"

const { describe, it, mock } = require("node:test")
const assert = require("node:assert/strict")
const fs = require("node:fs")
const os = require("node:os")
const path = require("node:path")
const { execFileSync } = require("node:child_process")
const { setup, plugin } = require("./fakehost.js")
const { fill, fillShell, misplacedHole, keysOf, hasHoles, questionsOf, shellQuote, appleScriptString } = require("../CommandLayer.spoon2/lib/fill.js")

const none = () => undefined
const given = (values) => (key) => values[key]

describe("the date in a text", () => {
    // 31 January 2027 is a Sunday; the month after it has 28 days.
    const at = async (text, now = new Date(2027, 0, 31, 15, 4, 5)) => {
        mock.timers.enable({ apis: ["Date"], now })
        try { return await fill(text, none) } finally { mock.timers.reset() }
    }

    it("is today, in the form that is asked for", async () => {
        assert.equal(await at("${date}"), "2027-01-31")
        assert.equal(await at("${date:D.M.YY} ${date:DD/MM/YYYY} ${date:HH:mm:ss} ${date:h:mm A} ${date:hh}"), "31.1.27 31/01/2027 15:04:05 3:04 PM 03")
        assert.equal(await at("${date:h A}", new Date(2027, 0, 1, 0, 30)), "12 AM")
        assert.equal(await at("${date:[Day] D [of] M}"), "Day 31 of 1")
    })

    it("names days and months in the language of the Mac", async () => {
        const name = (options) => new Date(2027, 0, 31).toLocaleDateString(undefined, options)
        assert.equal(await at("${date:dddd, D MMMM}"), `${name({ weekday: "long" })}, 31 ${name({ month: "long" })}`)
        assert.equal(await at("${date:ddd MMM}"), `${name({ weekday: "short" })} ${name({ month: "short" })}`)
    })

    it("moves by steps, and a month that is too short gives its last day", async () => {
        assert.equal(await at("${date+1d} ${date-1w} ${date+1M} ${date-1y}"), "2027-02-01 2027-01-24 2027-02-28 2026-01-31")
        assert.equal(await at("${date+1M-1d:D.M.}"), "27.2.")
        assert.equal(await at("${date+1y}", new Date(2028, 1, 29)), "2029-02-28")
        assert.equal(await at("${date+9h+56m:YYYY-MM-DD HH:mm}"), "2027-02-01 01:00")
    })

    it("says which units there are, and leaves the shell's own forms alone", async () => {
        await assert.rejects(at("${date+3x}"), /cannot move by \+3x; the units are y, M, w, d, h, m/)
        assert.equal(await at("${date:0:4} ${date:-none} ${date##*-} ${NAME:-x}"), "${date:0:4} ${date:-none} ${date##*-} ${NAME:-x}")
    })

    it("gives way to a part of that name, and is no context key", async () => {
        assert.equal(await fill("${date}", given({ date: "found" })), "found")
        assert.deepEqual([keysOf("${date} ${date:YYYY} ${clipboard:/trim}"), hasHoles("${date}"), hasHoles("${NAME:-x}")], [["clipboard"], true, false])
    })
})

describe("modifiers", () => {
    it("change a value, one after the other", async () => {
        const read = given({ name: "  éva Müller ", list: ["a", "b"], page: { title: "Home" } })
        assert.equal(await fill("[${name:/upcase}] [${name:/downcase}] [${name:/trim}] [${name:/trim:/capitalize}]", read), "[  ÉVA MÜLLER ] [  éva müller ] [éva Müller] [Éva Müller]")
        assert.equal(await fill("${list:/upcase} ${page.title:/downcase} ${gone:/upcase}", read), "A B home ")
        assert.equal(await fill("${date:[q]YYYY:/upcase}", none), `Q${new Date().getFullYear()}`)
    })

    it("ask a question once, with and without a modifier", async () => {
        const text = "${input:Name} ${input:Name:/upcase} ${pick:x,y:/upcase}"
        assert.deepEqual(questionsOf(text).map(({ name, options }) => [name, options]), [["${input:Name}", undefined], ["${pick:x,y}", ["x", "y"]]])
        assert.equal(await fill(text, none, String, async () => ({ "${input:Name}": "ann", "${pick:x,y}": "y" })), "ann ANN Y")
    })

    it("are named when there is no such one", async () => {
        await assert.rejects(fill("${name:/upper}", none), /no \/upper for \$\{name:\/upper\}; there are \/upcase, \/downcase, \/capitalize, \/trim, \/raw/)
    })

    it("come before the value is quoted or encoded", async () => {
        const read = given({ text: " a'b&c " })
        assert.equal(await fill("${text:/trim:/upcase}", read, shellQuote), "'A'\\''B&C'")
        assert.equal(await fill("${text:/trim:/upcase}", read, encodeURIComponent), "A'B%26C")
        assert.equal(await fill("${text:/trim}", given({ text: ' a"b ' }), appleScriptString), '"a\\"b"')
    })
})

describe("what is filled in", () => {
    it("is the text or the address of an item", async () => {
        assert.equal(await fill("${selectedText} ${activeTab} ${finderSelection}", given({
            selectedText: { kind: "text", text: "word" }, activeTab: { kind: "tab", url: "https://a.example" }, finderSelection: { kind: "file", path: "/a" },
        })), "word https://a.example /a")
    })

    it("is not read again for more to fill in", async () => {
        assert.equal(await fill("${clipboard} ${other}", given({ clipboard: "${other} ${input:Password} $&", other: "x" })), "${other} ${input:Password} $& x")
    })
})

describe("a value in a command line", () => {
    const HOSTILE = ["$(touch MARK)", "`touch MARK`", "'; touch MARK; '", '"; touch MARK; "', "'$(touch MARK)'", "\n touch MARK\n", "a\\'; touch MARK #", "a[$(touch MARK)]", "| touch MARK", "& touch MARK &", "${(e):-$(touch MARK)}", "EOF\ntouch MARK\n"]
    const GOOD = ["echo ${clipboard}", "echo ${clipboard:/trim} | cat", "echo a${clipboard}b", 'echo "$(echo ${clipboard})"', 'X=1; echo "${X:-"it\'s"}" ${clipboard}', "echo it\\'s ${clipboard}", "echo 'a' \"b\" ${clipboard}",
        "cat <<'EOF'\nit's\nEOF\necho ${clipboard}", "echo one # it's\necho ${clipboard}", "cat <<< ${clipboard}", "(echo ${clipboard})", "echo $((1 + 2)) ${clipboard}", "echo ${#PATH} ${clipboard}", "echo $'it\\'s' ${clipboard}"]
    const BAD = ['echo "${clipboard}"', "echo '${clipboard}'", 'echo "a ${clipboard:/upcase} b"', "echo `echo ${clipboard}`", "echo $'${clipboard}'", "cat <<EOF\n${clipboard}\nEOF", "cat <<-EOF\n\tit\n${clipboard}\n\tEOF", "echo a # ${clipboard}", "echo $((${clipboard}))",
        "((x = ${clipboard}))", 'echo "${X:-${clipboard}}"', 'echo "$(echo "${clipboard}")"', "echo \"`echo $(echo ${clipboard})`\"", 'echo "${input:Name}"', 'echo "${X:-"a ${clipboard}"}"']

    it("is refused where it would not stay one word", async () => {
        for (const line of BAD) await assert.rejects(fillShell(line, none), /out of the quotes/, line)
        for (const line of GOOD) assert.equal(misplacedHole(line), null, line)
        assert.equal(misplacedHole('echo "${NAME} ${HOME:-x}"'), "${NAME}")
        assert.equal(misplacedHole('echo "${HOME:-x}" "$HOME"'), null)
    })

    it("never runs in a real shell, whatever it says", { skip: !fs.existsSync("/bin/zsh") && "there is no /bin/zsh here" }, async () => {
        const folder = fs.mkdtempSync(path.join(os.tmpdir(), "commandlayer-fill-"))
        const mark = path.join(folder, "mark")
        const run = (line) => { try { return execFileSync("/bin/zsh", ["-fc", line], { cwd: folder, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }) } catch (error) { return error.stdout } }
        try {
            // The test sees what it looks for: as it is, the value runs.
            run(`echo ${HOSTILE[0].replace("MARK", mark)}`)
            assert.equal(fs.existsSync(mark), true)
            fs.rmSync(mark)
            for (const line of GOOD) for (const hostile of HOSTILE) {
                const value = hostile.replaceAll("MARK", mark)
                const out = run(await fillShell(line, given({ clipboard: value })))
                assert.equal(fs.existsSync(mark), false, `${line} with ${value}`)
                if (line === GOOD[0] && !value.includes("\\")) assert.equal(out, `${value}\n`)
            }
        } finally {
            fs.rmSync(folder, { recursive: true })
        }
    })
})

describe("the clipboard and the selection in a shell command", () => {
    const EVIL = "x'; rm -rf ~; $(id) `id`"
    const QUOTED = "'x'\\''; rm -rf ~; $(id) `id`'"

    function launcher(clipboard = EVIL) {
        const made = setup([plugin("workbench"), plugin("ambient"), plugin("selection"), plugin("shell")], {
            services: { ambient: { clipboardText: () => clipboard, stopWatching() {} }, selection: { read: () => EVIL } },
        })
        return Object.assign(made, { ran: () => made.host.execs.map(({ command, args }) => [command, ...args]) })
    }

    it("are one quoted word each", async () => {
        const { kernel, ran } = launcher()
        await kernel.executeCommand("shell.run", { cmd: "echo ${clipboard} ${selectedText} | wc -w" })
        assert.deepEqual(ran(), [["/bin/zsh", "-lc", `echo ${QUOTED} ${QUOTED} | wc -w`]])
    })

    it("are one word of a list, and a quoted one in the line that the list gives a shell", async () => {
        const { kernel, ran } = launcher()
        await kernel.executeCommand("shell.run", { cmd: ["say", "${clipboard}"] })
        await kernel.executeCommand("shell.run", { cmd: ["/bin/bash", "-lc", "echo ${clipboard} $1", "me", "${clipboard}"] })
        assert.deepEqual(ran(), [["say", EVIL], ["/bin/bash", "-lc", `echo ${QUOTED} $1`, "me", EVIL]])
    })

    it("run nothing inside quotes", async () => {
        const { kernel, host, ran } = launcher()
        for (const cmd of ['echo "${clipboard}"', ["zsh", "-c", "echo '${selectedText}'"]]) await kernel.executeCommand("shell.run", { cmd })
        assert.equal(host.alerts.length, 2)
        for (const text of host.alerts) assert.match(text, /out of the quotes/)
        assert.deepEqual(ran(), [])
    })
})
