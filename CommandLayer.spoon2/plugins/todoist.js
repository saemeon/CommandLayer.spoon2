/**
 * ```launcher
 * # The tasks that are overdue and those of today
 * type todoist
 * press return
 * press down
 * ```
 *
 * ## Before you start
 *
 * The token is in Todoist's settings, under [Integrations](https://app.todoist.com/app/settings/integrations).
 *
 * Enter it with `Set Token…`. It is kept in the [Keychain](../configure/settings.md#keys-and-tokens).
 *
 * ## Use it
 *
 * - **Todoist** lists what is overdue and what is due today, with its project. Pick a task to open it, or press `cmd+k` and pick Complete. A task that repeats goes to its next date.
 * - `Todoist: Add Task…` takes a text as Todoist's own quick add does: `Pay the rent tomorrow #Home p1`.
 * - `"todoist.openIn": "app"` opens tasks in Todoist's app.
 *
 * ## For keys and plugins of your own
 *
 * - Kinds of rows: `todoistTask`.
 * - `todoist.open`, `todoist.complete` with `{ task }`, `todoist.addTask` with `{ query }`; the source `todoist.tasks`; off as shipped. `lib/account.js` sends its requests: `curl` gets the token in its input, and a failure is a text for the person.
 */

// Todoist through its API v1 (https://developer.todoist.com/api/v1/): what is due, and a new task.

"use strict"

const { account } = require("../lib/account.js")

const API = "https://api.todoist.com/api/v1"
const DUE = "today | overdue"
// The most that Todoist gives at once.
const PAGE = 200

const two = (number) => String(number).padStart(2, "0")
const dayOf = (date) => `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`

/**
 * The day and time of a task here. Todoist gives a day, a time without a zone, or a time in UTC.
 * @param {string} due
 * @returns {{ day: string, time: string }} `time` is empty for a whole day
 */
function dueAt(due) {
    if (!due.includes("T")) return { day: due, time: "" }
    const date = new Date(due)
    return { day: dayOf(date), time: `${two(date.getHours())}:${two(date.getMinutes())}` }
}

function plugin(cl) {
    const { request, notice } = account(cl, { name: "todoist", displayName: "Todoist" })

    async function all(path, signal) {
        const found = []
        let cursor = ""
        do {
            const page = await request(`${API}/${path}limit=${PAGE}${cursor && `&cursor=${encodeURIComponent(cursor)}`}`, { signal })
            found.push(...page?.results ?? [])
            cursor = page?.next_cursor ?? ""
        } while (cursor)
        return found
    }

    async function rows(query, ctx, signal) {
        try {
            const [tasks, projects] = await Promise.all([all(`tasks/filter?query=${encodeURIComponent(DUE)}&`, signal), all("projects?", signal)])
            const names = new Map(projects.map((project) => [project.id, project.name]))
            const today = dayOf(new Date(cl.host.now()))
            const dated = tasks.filter((task) => task.due?.date).map((task) => ({ task, ...dueAt(task.due.date) }))
            // The most urgent has the priority 4.
            dated.sort((a, b) => a.day.localeCompare(b.day) || b.task.priority - a.task.priority || a.time.localeCompare(b.time))
            return dated.map(({ task, day, time }) => ({
                kind: "todoistTask", id: task.id, section: day < today ? "Overdue" : "Today",
                // A link in a task is written as in Markdown.
                label: task.content.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1"),
                description: [names.get(task.project_id), [day === today ? "Today" : day, time].filter(Boolean).join(" ")].filter(Boolean).join(" · "),
                icon: { symbol: "circle" }, command: "todoist.open",
            }))
        } catch (error) {
            return signal?.aborted ? [] : [notice(error)]
        }
    }

    // Says what went wrong itself, as the launcher's alert would begin with "Could not run".
    const orAlert = (run) => async (values) => {
        try { await run(values) } catch (error) { cl.alert(error.message) }
    }

    const task = { kind: "todoistTask", pick: "todoist.tasks" }
    return {
        name: "todoist", displayName: "Todoist", version: "0.1.0",
        description: "Lists your tasks of today and those that are overdue, and completes or opens them. Adds a task from a text with its date, project and priority, such as “Pay the rent tomorrow #Home p1”. It uses your Todoist account, with a token that you make there.",
        categories: ["Answers and Dates", "Work with Others"],
        privacy: "Your token and the tasks that you add go to Todoist.",
        links: { Todoist: "https://www.todoist.com" },
        configurationDefaults: { "todoist.enabled": false },
        configuration: {
            token: { type: "string", secret: true, description: "Your API token. It is in Todoist's settings, under Integrations: app.todoist.com/app/settings/integrations." },
            openIn: { type: "string", default: "browser", enum: ["browser", "app"], enumItemLabels: ["The browser", "Todoist's app"], description: "Where a task opens." },
        },
        pickers: [{ name: "todoist", title: "Todoist", placeholder: "Your tasks of today", description: "Your tasks of today and those that are overdue.", empty: "Nothing is due today", order: "given" }],
        sources: { "todoist.tasks": { mode: "list", kinds: ["todoistTask"], pickers: ["todoist"], rows } },
        commands: [
            {
                id: "todoist.open", title: "Open in Todoist", category: "Todoist", icon: { symbol: "arrow.up.forward.app" }, palette: false, args: { task },
                run: ({ task: { id } }) => cl.executeCommand("system.open", { target: cl.setting("openIn") === "app" ? `todoist://task?id=${encodeURIComponent(id)}` : `https://app.todoist.com/app/task/${encodeURIComponent(id)}` }),
            },
            {
                id: "todoist.complete", title: "Complete", category: "Todoist", icon: { symbol: "checkmark.circle" }, palette: false, after: "back", args: { task },
                run: orAlert(async ({ task: { id, label } }) => {
                    await request(`${API}/tasks/${encodeURIComponent(id)}/close`, { method: "POST" })
                    cl.alert(`Completed: ${label}`)
                    cl.invalidate("todoist.tasks")
                }),
            },
            {
                id: "todoist.addTask", title: "Add Task ${query}", category: "Todoist", keywords: ["new"], icon: { symbol: "plus.circle" },
                args: { query: { text: true, placeholder: "A task, such as: Pay the rent tomorrow #Home p1" } },
                run: orAlert(async ({ query }) => {
                    const added = await request(`${API}/tasks/quick`, { data: { text: query } })
                    cl.alert(`Added: ${[added?.content ?? query, added?.due?.string].filter(Boolean).join(" · ")}`)
                }),
            },
        ],
    }
}

module.exports = Object.assign(plugin, { dueAt })
