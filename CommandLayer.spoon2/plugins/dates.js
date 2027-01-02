/**
 * Type a question about dates in the first list, and the answer is a row. Type the whole phrase; capitals do not matter. `Paste` under `cmd+k` writes the result into the app in front; the plugin Calculator brings that command.
 *
 * ```launcher
 * # A question about dates has its answer as a row
 * type days until 24 december
 * ```
 *
 * | Type | Answer |
 * | --- | --- |
 * | `today + 30 days`, `1 march 2027 - 2 weeks`, `now + 90 min` | The date, or the date and time. Days, weeks, months and years, also several: `today + 1 month - 3 days` |
 * | `days until 24 december`, `days since 2026-05-01`, `weeks until friday`, `2027-03-01 - 2027-01-01` | How many days or weeks |
 * | `time in tokyo`, `15:30 in new york`, `9am new york in zurich` | The time there now, your time there, and the time of one city in another |
 * | `week number`, `week of 1 march`, `cw 12`, `kw 12 2028` | The calendar week (ISO 8601), or the days of a week |
 * | `unix`, `unix 2027-01-01 12:00`, `unix 1700000000` | The Unix time of now or of a date, and the date of a Unix time in seconds or milliseconds |
 *
 * - A date is `today`, `tomorrow`, `yesterday`, a weekday (the next one), `2027-03-01`, `1.3.2027`, `1 march` or `march 1 2027`. `3/1/2027` is a sum, as it is read differently in each country.
 * - A place is a large city, or a zone as in `europe/zurich`. Short names with one meaning work too, such as `utc`, `cet` and `est`. `est` and `pst` are the time in New York and Los Angeles, also in summer.
 *
 * ## Changelog
 *
 * - 0.1.1 (2027-01-02): A result also has the commands for a text, such as Show in Large Type and Translate.
 *
 * ## For keys and plugins of your own
 *
 * - Kinds of rows: `number`.
 * - The source `dates.answer`, in the first list.
 */

// Dates and times typed into the launcher, answered as one row that can be copied. JavaScript's own
// Date and Intl do the work. Only whole phrases are answered, so a search text gives no row.

"use strict"

const { startOfDay, readDate } = require("../lib/days.js")

const MINUTE = 60 * 1000
const DAY = 24 * 60 * MINUTE

const SUM = /^(.+?)((?: ?[+-] ?\d{1,5} ?(?:minutes?|mins?|hours?|h|days?|d|weeks?|w|months?|years?|y))+)$/
const TERM = /([+-]) ?(\d+) ?([a-z]+)/g
const DISTANCE = /^(days|weeks) (until|till|to|since) (.+)$/
const DIFFERENCE = /^(.+?) - (.+)$/
const WEEK_OF = /^(?:(?:iso week|week number|week)(?: of| for)|cw|kw) (.+)$/
const WEEK = /^(?:iso week|week number|cw|kw) ?(\d{1,2})(?:[ /](\d{4}))?$/
const UNIX = /^(?:unix|epoch)(?: time(?:stamp)?)?(?: (.+))?$/
const TIME_IN = /^(?:time|now) in (.+)$/
const TIME_TO = /^(\d{1,2})(?::(\d{2}))? ?(am|pm)?(?: ([a-z][a-z /_-]*?))? (?:in|to) (.+)$/

// Cities and short names that the list of time zones does not have, and cities that an older list spells
// in another way. A short name with more than one
// meaning, such as IST or CST, is not here.
const PLACES = {
    "Europe/Zurich": "zürich|bern|basel|geneva|lausanne|lucerne|switzerland", "Europe/Berlin": "munich|hamburg|frankfurt|cologne|germany", "Europe/Paris": "lyon|france",
    "Europe/Rome": "milan|italy", "Europe/Madrid": "barcelona|spain", "Europe/London": "edinburgh|manchester|oxford|cambridge|uk", "Europe/Brussels": "cet|cest",
    "America/New_York": "boston|washington|washington dc|philadelphia|miami|atlanta|nyc|et|est|edt", "America/Chicago": "houston|dallas|austin",
    "America/Denver": "salt lake city", "America/Los_Angeles": "san francisco|seattle|san diego|las vegas|la|pt|pst|pdt", "America/Toronto": "montreal|ottawa",
    "America/Sao_Paulo": "são paulo|rio de janeiro", "Asia/Kolkata": "kolkata|calcutta|mumbai|delhi|new delhi|bangalore|chennai|india", "Asia/Shanghai": "beijing|shenzhen|china",
    "Asia/Tokyo": "osaka|kyoto|japan|jst", "Asia/Dubai": "abu dhabi", "Asia/Kathmandu": "kathmandu",
    "Asia/Ho_Chi_Minh": "ho chi minh city|saigon", "Asia/Yangon": "yangon", "Europe/Kyiv": "kyiv|kiev", "Australia/Sydney": "canberra", "Pacific/Auckland": "wellington", "UTC": "gmt",
}

/** @type {Map<string, string> | null} Filled when a time zone is first asked for. */
let zones = null

/**
 * The time zone of a city, or one named as in the database.
 * @param {string} name In lower case
 * @returns {string | undefined}
 */
function zoneOf(name) {
    if (!zones) {
        zones = new Map()
        for (const zone of /** @type {any} */ (Intl).supportedValuesOf("timeZone")) {
            if (zone.startsWith("Etc/")) continue
            zones.set(zone.toLowerCase(), zone)
            zones.set(zone.split("/").at(-1).replaceAll("_", " ").toLowerCase(), zone)
        }
        zones.set("utc", "UTC")
        for (const [zone, names] of Object.entries(PLACES)) for (const each of names.split("|")) zones.set(each, zone)
    }
    return zones.get(name)
}

// How far the clocks of a zone are before UTC at a time.
function offsetAt(at, zone) {
    const parts = Object.fromEntries(new Intl.DateTimeFormat("en-GB", {
        timeZone: zone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric",
    }).formatToParts(at).map(({ type, value }) => [type, Number(value)]))
    return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second) - Math.floor(at / 1000) * 1000
}

// The time at which the clocks of a zone show a time today.
function clockIn(zone, hours, minutes, now) {
    const today = new Date(now + offsetAt(now, zone))
    const shown = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate(), hours, minutes)
    const guess = shown - offsetAt(shown, zone)
    // Once more, as the clocks may have changed between the two.
    return shown - offsetAt(guess, zone)
}

// Days by the calendar, so a day with 23 hours is one too.
const dayNumber = (date) => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY

// The last day of a shorter month stands for a day that it does not have.
function addMonths(date, count) {
    const moved = new Date(date)
    moved.setDate(1)
    moved.setMonth(moved.getMonth() + count)
    moved.setDate(Math.min(date.getDate(), new Date(moved.getFullYear(), moved.getMonth() + 1, 0).getDate()))
    return moved
}

function addTerms(start, terms, hasTime) {
    let date = start
    for (const [, sign, digits, unit] of terms.matchAll(TERM)) {
        const count = Number(digits) * (sign === "-" ? -1 : 1)
        if (/^(?:h|min)/.test(unit)) {
            if (!hasTime) return null
            date = new Date(date.getTime() + count * (unit.startsWith("h") ? 60 : 1) * MINUTE)
        } else if (/^[my]/.test(unit)) {
            date = addMonths(date, unit.startsWith("y") ? count * 12 : count)
        } else {
            date = new Date(date)
            date.setDate(date.getDate() + count * (unit.startsWith("w") ? 7 : 1))
        }
    }
    return Number.isNaN(date.getTime()) ? null : date
}

/** The week of a date by ISO 8601: it starts on Monday, and its Thursday says which year it is of. */
function weekOf(date) {
    const thursday = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 3 - (date.getDay() + 6) % 7)
    const year = thursday.getFullYear()
    return { year, week: Math.floor((dayNumber(thursday) - dayNumber(new Date(year, 0, 1))) / 7) + 1 }
}

// The Monday of a week, or null for a week that the year does not have. 4 January is always in week 1.
function mondayOf(year, week) {
    const monday = new Date(year, 0, 4 - (new Date(year, 0, 4).getDay() + 6) % 7 + (week - 1) * 7)
    const found = weekOf(monday)
    return found.year === year && found.week === week ? monday : null
}

function readUnix(text, now) {
    if (text === undefined || text === "now") return { unix: Math.floor(now / 1000), at: now }
    // From 12 digits on it is in milliseconds; in seconds that would be after the year 5000.
    if (/^\d{1,13}$/.test(text)) return { moment: Number(text) * (text.length >= 12 ? 1 : 1000), inUTC: true }
    const [, day, hours = "0", minutes = "0"] = /^(.+?)(?: (\d{1,2}):(\d{2}))?$/.exec(text) ?? []
    const read = readDate(day, now)
    if (!read || Number(hours) > 23 || Number(minutes) > 59) return null
    const at = new Date(read.date).setHours(Number(hours), Number(minutes))
    return { unix: Math.floor(at / 1000), at }
}

function readClock(found, now) {
    const [, hour, minute, half, from, to] = found
    // A bare number is a count: "5 in cm".
    if (minute === undefined && !half) return null
    if (half && (Number(hour) < 1 || Number(hour) > 12)) return null
    const hours = half ? Number(hour) % 12 + (half === "pm" ? 12 : 0) : Number(hour)
    const zone = zoneOf(to)
    const fromZone = from === undefined ? undefined : zoneOf(from)
    if (!zone || (from !== undefined && !fromZone) || hours > 23 || Number(minute ?? 0) > 59) return null
    const at = fromZone ? clockIn(fromZone, hours, Number(minute ?? 0), now) : new Date(now).setHours(hours, Number(minute ?? 0), 0, 0)
    return { moment: at, zone, ...(fromZone ? { fromZone } : {}) }
}

/**
 * What a text asks for, worked out but not yet written as a row.
 * @param {string} query
 * @param {number} now Milliseconds since the epoch, as all times here
 * @returns {{ day: number } | { moment: number, zone?: string, fromZone?: string, inUTC?: boolean } | { days: number, weeks?: boolean, from: number, to: number }
 *   | { week: number, year: number, monday: number } | { unix: number, at: number } | null} null for any other text
 */
function readQuestion(query, now) {
    // Every phrase has two words or more, or is one of these two.
    const text = query.toLowerCase().replace(/\s*=\s*$/, "").trim().replace(/\s+/g, " ")
    if (text.length > 60 || (!text.includes(" ") && !/^(?:unix|epoch|[ck]w\d|today[+-]|now[+-])/.test(text))) return null

    const sum = SUM.exec(text)
    if (sum) {
        const hasTime = sum[1] === "now"
        const start = hasTime ? new Date(now) : readDate(sum[1], now)?.date
        const date = start && addTerms(start, sum[2], hasTime)
        if (!date) return null
        return hasTime ? { moment: date.getTime() } : { day: date.getTime() }
    }

    const distance = DISTANCE.exec(text)
    if (distance) {
        const [, unit, direction, day] = distance
        const today = startOfDay(now)
        const isSince = direction === "since"
        const read = readDate(day, now)
        if (!read || (isSince && read.isWeekday)) return null
        let { date } = read
        // Without a year it is the next one, or the last one.
        if (read.isOpen && (isSince ? date > today : date < today)) date = readDate(`${day} ${today.getFullYear() + (isSince ? -1 : 1)}`, now)?.date ?? null
        if (!date) return null
        const days = dayNumber(date) - dayNumber(today)
        return { days: isSince ? 0 - days : days, ...(unit === "weeks" ? { weeks: true } : {}), from: (isSince ? date : today).getTime(), to: (isSince ? today : date).getTime() }
    }

    const week = WEEK.exec(text)
    if (week) {
        const number = Number(week[1])
        // In the first days of January, week 53 is still the one of the year before.
        for (const year of week[2] ? [Number(week[2])] : [new Date(now).getFullYear(), weekOf(new Date(now)).year]) {
            const monday = mondayOf(year, number)
            if (monday) return { week: number, year, monday: monday.getTime() }
        }
        return null
    }
    const day = WEEK_OF.exec(text)?.[1] ?? (/^(?:iso week|week number)$/.test(text) ? "today" : undefined)
    if (day !== undefined) {
        const read = readDate(day, now)
        if (!read) return null
        const found = weekOf(read.date)
        return { ...found, monday: /** @type {Date} */ (mondayOf(found.year, found.week)).getTime() }
    }

    const unix = UNIX.exec(text)
    if (unix) return readUnix(unix[1], now)

    const place = TIME_IN.exec(text)
    if (place) {
        const zone = zoneOf(place[1])
        return zone ? { moment: now, zone } : null
    }
    const clock = TIME_TO.exec(text)
    if (clock) return readClock(clock, now)

    const difference = DIFFERENCE.exec(text)
    if (difference) {
        const [to, from] = difference.slice(1).map((part) => readDate(part, now))
        // Both have to be certain: "monday - friday" and "1 may - 5 may" are words of a title.
        if (!to || !from || [to, from].some((read) => read.isOpen || read.isWeekday)) return null
        return { days: dayNumber(to.date) - dayNumber(from.date), from: from.date.getTime(), to: to.date.getTime() }
    }
    return null
}

function plugin(cl) {
    const long = (at) => new Date(at).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" })
    const short = (at, zone) => new Date(at).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: zone })
    const time = (at, zone) => new Date(at).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit", timeZone: zone })
    const placeOf = (zone) => zone.split("/").at(-1).replaceAll("_", " ")
    const counted = (count, unit) => `${count} ${unit}${Math.abs(count) === 1 ? "" : "s"}`

    function utcOffset(at, zone) {
        const minutes = Math.round(offsetAt(at, zone) / MINUTE)
        const [hours, rest] = [Math.floor(Math.abs(minutes) / 60), Math.abs(minutes) % 60]
        return `UTC${minutes < 0 ? "-" : "+"}${hours}${rest ? `:${String(rest).padStart(2, "0")}` : ""}`
    }

    // The label and what stands beside it. The label is what is copied.
    function written(answer) {
        if ("day" in answer) {
            const days = dayNumber(new Date(answer.day)) - dayNumber(new Date(cl.host.now()))
            const { week } = weekOf(new Date(answer.day))
            return [long(answer.day), [days > 0 ? `In ${counted(days, "day")}` : days < 0 ? `${counted(-days, "day")} ago` : "Today", `week ${week}`].join(" · ")]
        }
        if ("days" in answer) {
            const weeks = Math.trunc(answer.days / 7)
            const rest = answer.days % 7
            const label = answer.weeks ? [counted(weeks, "week"), rest && counted(rest, "day")].filter(Boolean).join(" ") : counted(answer.days, "day")
            return [label, `${short(answer.from)} to ${short(answer.to)}`]
        }
        if ("week" in answer) {
            const sunday = new Date(answer.monday)
            sunday.setDate(sunday.getDate() + 6)
            return [`Week ${answer.week}, ${answer.year}`, `${short(answer.monday)} to ${short(sunday)}`]
        }
        if ("unix" in answer) return [String(answer.unix), `Unix time of ${short(answer.at)}, ${time(answer.at)}`]
        const { moment, zone, fromZone, inUTC } = answer
        if (zone) return [time(moment, zone), [placeOf(zone), short(moment, zone), utcOffset(moment, zone), `${time(moment, fromZone)} ${fromZone ? `in ${placeOf(fromZone)}` : "here"}`].join(" · ")]
        return [`${long(moment)}, ${time(moment)}`, inUTC ? `${short(moment, "UTC")}, ${time(moment, "UTC")} UTC` : ""]
    }

    function rows(query) {
        const answer = readQuestion(query, cl.host.now())
        if (!answer) return []
        const [label, description] = written(answer)
        return [{ kind: "number", id: label, text: label, label, description, icon: { symbol: "zone" in answer ? "clock" : "calendar" }, command: "system.copy", args: { text: label } }]
    }

    return {
        name: "dates", displayName: "Dates and Times", version: "0.1.1",
        description: "Answers a question about dates as you type it, such as today + 30 days, days until 24 December, time in Tokyo, week number or unix 1700000000. Pick the row to copy the answer.",
        categories: ["Answers and Dates"],
        kinds: { number: "text" },
        sources: { "dates.answer": { mode: "search", kinds: ["number"], pickers: ["root"], rows } },
    }
}

module.exports = Object.assign(plugin, { readQuestion, weekOf, zoneOf })
