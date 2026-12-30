// WiiM's network speakers and streamers, found with Bonjour or given by address. It talks to their
// HTTP interface through curl: https://www.wiimhome.com/pdf/HTTP%20API%20for%20WiiM%20Products.pdf

"use strict"

const panel = require("../lib/panel.js")

const SECONDS = 5
// A state older than this is read again before a command changes it.
const FRESH = 3000
// How long a command waits for the first speaker to be found.
const FIND_SECONDS = 2
const READS = ["getPlayerStatus", "getMetaInfo", "EQGetBand", "getNewAudioOutputHardwareMode", "getShutdown"]
// Between the answers of one curl call.
const BREAK = "\u001e"

const SOURCES = { wifi: "Wi-Fi", bluetooth: "Bluetooth", "line-in": "Line In", optical: "Optical", HDMI: "HDMI", udisk: "USB Disk" }
// The input that a number in the state stands for; the others come in by the network.
const INPUTS = { 11: "udisk", 40: "line-in", 41: "bluetooth", 42: "udisk", 43: "optical" }
// What plays, by the number in the state. The other numbers are Wi-Fi's own playlists.
const MODES = { 1: "AirPlay", 2: "DLNA", 11: "USB Disk", 31: "Spotify", 32: "TIDAL", 40: "Line In", 41: "Bluetooth", 42: "USB Disk", 43: "Optical", 99: "In a group" }
const OUTPUTS = { 1: "Optical", 2: "Line Out", 3: "Coaxial" }
// The state has other numbers than the command that sets it.
const REPEATS = [
    { label: "Off", state: 4, value: 0 }, { label: "Repeat All", state: 0, value: -1 },
    { label: "Repeat One", state: 1, value: 1 }, { label: "Shuffle", state: 2, value: 2 },
]
const MINUTES = [0, 15, 30, 45, 60, 90, 120]
const OFF = "Off"

const parse = (text) => { try { return JSON.parse(text) } catch { return null } }
const known = (text) => typeof text === "string" && !/^(unknow|unknown|)$/i.test(text.trim()) ? text.trim() : ""

/** A speaker's state from its answers to READS, or null when it gave none. */
function stateOf(answers) {
    const [player, meta, eq, output, timer] = answers.map(parse)
    if (!player || !/^\d+$/.test(player.vol)) return null
    return {
        volume: Number(player.vol), muted: player.mute === "1", playing: player.status === "play" || player.status === "loading",
        source: MODES[player.mode] ?? SOURCES[eq?.source_name] ?? "Wi-Fi", input: INPUTS[player.mode] ?? (eq?.source_name in SOURCES ? eq.source_name : "wifi"), repeat: Number(player.loop),
        title: known(meta?.metaData?.title), artist: known(meta?.metaData?.artist),
        eq: eq?.EQStat === "On" ? eq.Name ?? "On" : OFF, output: Number(output?.hardware), sleep: Math.max(0, Number(timer) || 0),
    }
}

function plugin(cl) {
    /** @type {Map<string, any>} The state by speaker: null when it does not answer */
    const states = new Map()
    const readAt = new Map()
    const reading = new Map()
    // An answer that was asked for before a change is dropped.
    const changes = new Map()
    /** @type {{ list: () => { name: string, address: string }[], retry: () => void, stop: () => void } | null} */
    let search = null
    /** @type {(() => void)[]} */
    let waiting = []

    function speakers() {
        // It starts with the first use, since macOS asks the person for it.
        search ??= cl.host.network.find("_linkplay._tcp.", () => {
            for (const ready of waiting.splice(0)) ready()
            refresh()
        })
        const own = cl.setting("speakers")
        return [...own, ...search.list().filter(({ name }) => !own.some((each) => each.name === name))]
            .map((speaker) => ({ ...speaker, id: speaker.name })).sort((a, b) => a.name.localeCompare(b.name))
    }

    const now = (speaker) => states.get(speaker.name)

    async function ask(speaker, commands) {
        const urls = commands.map((command) => `https://${speaker.address}/httpapi.asp?command=${command}`)
        const { code, stdout } = await cl.exec("/usr/bin/curl", ["--silent", "--insecure", "--globoff", "--max-time", "3", "--write-out", BREAK, ...urls])
        return code === 0 ? stdout.split(BREAK).slice(0, commands.length) : null
    }

    function read(speaker) {
        const { name } = speaker
        if (reading.has(name)) return reading.get(name)
        const at = changes.get(name)
        const job = ask(speaker, READS).then((answers) => {
            reading.delete(name)
            if (changes.get(name) !== at) return
            states.set(name, answers && stateOf(answers))
            readAt.set(name, cl.host.now())
        })
        reading.set(name, job)
        return job
    }

    async function refresh() {
        const all = speakers()
        search?.retry()
        await Promise.all(all.map(read))
        parts.changed()
    }

    // The new value is shown at once, and read again when the speaker has it.
    async function tell(speaker, command, change = {}) {
        const { name } = speaker
        const count = (changes.get(name) ?? 0) + 1
        changes.set(name, count)
        if (now(speaker)) Object.assign(now(speaker), change)
        readAt.set(name, cl.host.now())
        if (!await ask(speaker, [command])) { cl.alert(`${name} does not answer`); return }
        if (changes.get(name) !== count) return
        reading.delete(name)
        await read(speaker)
    }

    const describe = (speaker) => {
        const state = now(speaker)
        if (state === undefined) return "…"
        if (!state) return "Does not answer"
        const what = [state.title, state.artist].filter(Boolean).join(" – ")
        return [state.playing ? what || "Playing" : "Paused", state.source, state.muted ? "Muted" : `Volume ${state.volume}`].join(" · ")
    }

    // Some models tell which inputs they have; the others are offered all.
    async function sources(speaker) {
        const answers = await ask(speaker, ["getAudioInputCapbility"])
        const has = parse(answers?.[0] ?? "")?.audioInput?.map((each) => each.mode).filter(Boolean)
        return (has?.length ? has : Object.keys(SOURCES)).map((value) => ({ label: SOURCES[value] ?? value, value, key: value }))
    }

    async function sounds(speaker) {
        const names = parse((await ask(speaker, ["EQGetList"]))?.[0] ?? "")
        return [OFF, ...(Array.isArray(names) ? names : [])]
    }

    async function presets(speaker) {
        const found = parse((await ask(speaker, ["getPresetInfo"]))?.[0] ?? "")?.preset_list ?? []
        return found.map(({ number, name, source }) => ({ label: name, value: number, key: String(number), description: known(source) }))
    }

    const answers = (speaker) => Boolean(now(speaker))
    const item = (make, id, label, symbol, more) => make({ id, label, icon: { symbol }, when: answers, ...more })

    const parts = panel(cl, {
        name: "wiim", title: "WiiM", description: "Your WiiM speakers and streamers, with what each one plays.", prefix: "wiim ", placeholder: "Choose a speaker",
        root: true, icon: { symbol: "hifispeaker" }, every: SECONDS, refresh,
        value: () => speakers().map(({ name }) => name).join(", ") || "No speaker found yet",
        items: [
            panel.each({
                id: "speaker", icon: { symbol: "hifispeaker" }, entries: speakers, label: ({ name }) => name, value: describe,
                items: [
                    panel.status({ id: "now", label: "Now", get: (speaker) => speaker, format: describe }),
                    item(panel.action, "playPause", "Play or Pause", "playpause", { run: (speaker) => tell(speaker, "setPlayerCmd:onepause", { playing: !now(speaker)?.playing }) }),
                    item(panel.action, "next", "Next Track", "forward.end", { run: (speaker) => tell(speaker, "setPlayerCmd:next") }),
                    item(panel.action, "previous", "Previous Track", "backward.end", { run: (speaker) => tell(speaker, "setPlayerCmd:prev") }),
                    item(panel.stepper, "volume", "Volume", "speaker.wave.2", {
                        min: 0, max: 100, step: () => cl.setting("volumeStep"), get: (speaker) => now(speaker)?.volume ?? 0, set: (volume, speaker) => tell(speaker, `setPlayerCmd:vol:${volume}`, { volume }),
                    }),
                    item(panel.toggle, "mute", "Mute", "speaker.slash", { get: (speaker) => now(speaker)?.muted, set: (muted, speaker) => tell(speaker, `setPlayerCmd:mute:${muted ? 1 : 0}`, { muted }) }),
                    item(panel.choice, "source", "Source", "arrow.triangle.branch", { get: (speaker) => now(speaker)?.source, options: sources, set: (source, speaker) => tell(speaker, `setPlayerCmd:switchmode:${source}`) }),
                    item(panel.choice, "preset", "Preset", "star", { get: () => "", options: presets, set: (number, speaker) => tell(speaker, `MCUKeyShortClick:${number}`) }),
                    item(panel.choice, "equaliser", "Equaliser", "slider.horizontal.3", {
                        get: (speaker) => now(speaker)?.eq, options: sounds, set: (eq, speaker) => tell(speaker, eq === OFF ? "EQOff" : `EQLoad:${encodeURIComponent(eq)}`, { eq }),
                    }),
                    item(panel.choice, "repeat", "Repeat and Shuffle", "repeat", {
                        get: (speaker) => now(speaker)?.repeat, format: (state) => state === 3 ? "Shuffle Once" : REPEATS.find((each) => each.state === state)?.label ?? "",
                        options: () => REPEATS.map(({ label, value }) => ({ label, value, key: label })), set: (value, speaker) => tell(speaker, `setPlayerCmd:loopmode:${value}`),
                    }),
                    // Other models have outputs that WiiM's document has no number for.
                    item(panel.choice, "output", "Output", "cable.connector", {
                        when: (speaker) => Boolean(OUTPUTS[now(speaker)?.output]), get: (speaker) => now(speaker)?.output, format: (output) => OUTPUTS[output] ?? "",
                        options: () => Object.entries(OUTPUTS).map(([value, label]) => ({ label, value: Number(value), key: value })), set: (output, speaker) => tell(speaker, `setAudioOutputHardwareMode:${output}`, { output }),
                    }),
                    item(panel.choice, "sleepTimer", "Sleep Timer", "timer", {
                        get: (speaker) => Math.ceil((now(speaker)?.sleep ?? 0) / 60), format: (minutes) => minutes ? `${minutes} min` : OFF, options: () => MINUTES,
                        set: (minutes, speaker) => tell(speaker, `setShutdown:${minutes ? minutes * 60 : -1}`, { sleep: minutes * 60 }),
                    }),
                    item(panel.action, "restart", "Restart Speaker", "arrow.clockwise", { run: (speaker) => tell(speaker, "reboot") }),
                ],
            }),
        ],
    })

    // The speaker that a command means: the chosen one, or the only one. Else the person is asked.
    async function current() {
        if (!speakers().length) await new Promise((resolve) => { waiting.push(() => resolve(undefined)); cl.host.after(FIND_SECONDS, () => resolve(undefined)) })
        const all = speakers()
        return (all.find(({ name }) => name === cl.setting("defaultSpeaker")) ?? (all.length === 1 ? all[0] : undefined))?.name
    }

    // That speaker's input, read anew when it is old.
    async function input() {
        const name = await current()
        const one = speakers().find((each) => each.name === name)
        if (!one) return undefined
        if (cl.host.now() - (readAt.get(name) ?? -Infinity) > FRESH) await read(one)
        return now(one)?.input
    }

    const ICONS = {
        playPause: "playpause", next: "forward.end", previous: "backward.end", "volume.increase": "speaker.wave.3", "volume.decrease": "speaker.wave.2", mute: "speaker.slash",
        source: "arrow.triangle.branch", preset: "star", equaliser: "slider.horizontal.3", repeat: "repeat", output: "cable.connector", sleepTimer: "timer", restart: "arrow.clockwise",
    }
    const speaker = { title: "Speaker", placeholder: "Which speaker", empty: "No speaker found", current: "wiimSpeaker", preferCurrent: true, options: () => speakers().map(({ name }) => ({ label: name, value: name, key: name, description: describe({ name }) })) }

    // Each option of a speaker is a command too, for the first list and for a key.
    const commands = parts.commands.map((command) => {
        const id = command.id.slice("wiim.".length)
        return {
            ...command, palette: true, icon: { symbol: ICONS[id] }, args: { entry: speaker, ...command.args },
            ...(id === "restart" ? { confirm: ({ entry }) => `Restart ${entry}?` } : {}),
            run: async (values) => {
                const one = speakers().find(({ name }) => name === values.entry)
                if (!one) { cl.alert(`There is no speaker "${values.entry}" on the network`); return }
                if (cl.host.now() - (readAt.get(one.name) ?? -Infinity) > FRESH) await read(one)
                await command.run(values)
            },
        }
    })

    return {
        name: "wiim", displayName: "WiiM",
        description: "Steers WiiM speakers and streamers: play, volume, source, presets, equaliser and sleep timer. It finds them on your network by itself and uses WiiM's HTTP API.",
        links: { WiiM: "https://www.wiimhome.com", "HTTP API": "https://www.wiimhome.com/pdf/HTTP%20API%20for%20WiiM%20Products.pdf" },
        configurationDefaults: { "wiim.enabled": false },
        configuration: {
            defaultSpeaker: { type: "string", default: "", description: "The name of the speaker that the commands and keys mean. Without one they ask, if there is more than one speaker." },
            volumeStep: { type: "number", default: 5, minimum: 1, maximum: 50, description: "How far one step of the volume goes, of 100." },
            speakers: {
                type: "array", default: [], description: "Speakers that are not found by themselves, such as in another network.",
                items: { type: "object", additionalProperties: false, required: ["name", "address"], properties: { name: { type: "string", description: "What to call it." }, address: { type: "string", description: "Its IP address or host name." } } },
            },
        },
        commands, sources: parts.sources, pickers: parts.pickers,
        context: {
            wiimSpeaker: current,
            // The same word as `wiim.source` takes: wifi, bluetooth, line-in, optical, HDMI or udisk.
            wiimSource: { title: "WiiM Source", command: "wiim.source", hint: "is the speaker on, and named in wiim.defaultSpeaker?", get: input },
        },
        dispose: () => search?.stop(),
    }
}

module.exports = Object.assign(plugin, { stateOf })
