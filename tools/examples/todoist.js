// The tasks of a made-up day, with their projects.

"use strict"

const PROJECTS = [{ id: "1", name: "Home" }, { id: "2", name: "Work" }]
const TASKS = [["Pay the rent", "1", "2026-12-31", 4], ["Send the report to Anna", "2", "2027-01-02", 4],
    ["Water the plants", "1", "2027-01-02", 1], ["Book a table for Friday", "1", "2027-01-02", 2], ["Prepare the meeting with Ben", "2", "2027-01-02", 3]]
    .map(([content, project, date, priority], index) => ({ id: String(index + 1), content, project_id: project, priority, due: { date } }))

module.exports = {
    // Noon of that day, in any time zone.
    services: { now: () => new Date(2027, 0, 2, 12).getTime(), secrets: { get: async () => "made-up", keys: () => [] } },
    answers: (command, args, { input = "" } = {}) => command === "/usr/bin/curl" ? { stdout: `${JSON.stringify({ results: input.includes("/projects?") ? PROJECTS : TASKS })}\n200` } : undefined,
}
