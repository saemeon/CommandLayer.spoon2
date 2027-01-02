// What only the real Mac can show, each by its name: a program's real answer, a file of macOS, a
// real search. What a fake host can show is a Node test in `tests/`.

"use strict"

const equal = (got, wanted) => {
    if (JSON.stringify(got) !== JSON.stringify(wanted)) throw new Error(`got ${JSON.stringify(got)}, wanted ${JSON.stringify(wanted)}`)
}

module.exports = {
    "calculator: bc works it out, and a pick copies it": async ({ launch }) => {
        const { host, kernel, row } = launch(["workbench", "calculator"])
        kernel.enter()
        await host.type("80 + 20%")
        await row("96")
        await host.pick("96")
        equal(host.picked.map(({ id }) => id), ["calculator.copy"])
    },

    "emoji: macOS's files are read whole": async ({ launch, until }) => {
        const { host, kernel, row } = launch(["workbench", "emoji"])
        kernel.enter({ picker: "emoji" })
        await row("grinning face")
        // Unicode has more than 1,800, without the skin tones.
        await until("1,800 emoji", () => host.view.rows.length > 1800)
        await host.type("chequered")
        await row("chequered flag")
    },

    "text search: ripgrep finds a line, also in a file with umlauts in its name": async ({ launch, until, files }) => {
        const { host, kernel, row } = launch(["workbench", "grep"], { settings: { "grep.roots": [files] }, runs: ["grep.searchIn"] })
        kernel.executeCommand("grep.searchIn")
        await until("a folder to pick", () => host.view?.rows.length)
        await host.pick(0)
        await host.type("apple")
        await row("a red apple")
        equal(host.view.rows.map(({ label, description }) => `${label} ${description}`).sort(), ["Boskoop, an apple for the winter fruit/späte Äpfel.txt:1", "a red apple fruit/apples.txt:2"])
    },
}
