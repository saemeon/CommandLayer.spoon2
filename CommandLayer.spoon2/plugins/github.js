// GitHub through gh: the issues and pull requests of a repository you choose, opened in the browser.

"use strict"

/**
 * Reads `gh issue list --json number,title,url,author,updatedAt` (and the same of `gh pr list`).
 * @param {string} stdout
 * @returns {{ kind: string, id: string, label: string, description: string, url: string, value: string }[]}
 */
function parseIssues(stdout) {
    let entries
    try {
        entries = JSON.parse(stdout)
    } catch {
        return []
    }
    if (!Array.isArray(entries)) return []
    const rows = entries.filter((entry) => typeof entry?.url === "string" && typeof entry.title === "string").map((entry) => ({
        kind: "url", id: entry.url, label: `#${entry.number} ${entry.title}`,
        description: [entry.author?.login, String(entry.updatedAt ?? "").slice(0, 10)].filter(Boolean).join(" · "),
        url: entry.url, value: entry.url,
    }))
    return rows
}

function plugin(cl) {
    // The rows of the question after the repository's: `given.repository` is `owner/name`.
    const listed = (what) => async (query, ctx, signal, given) => {
        if (typeof given.repository !== "string" || given.repository === "") return []
        const result = await cl.exec("gh", [what, "list", "--repo", given.repository, "--state", "open",
            "--limit", String(cl.setting("limit")), "--json", "number,title,url,author,updatedAt"], { signal })
        if (result.code !== 0) cl.log("error", `gh ${what} list ${given.repository}: ${result.stderr}`)
        return result.code === 0 ? parseIssues(result.stdout) : []
    }
    const repository = { pick: "git.repositories", text: true, placeholder: "Repository: owner/name" }
    const open = (id, title, name, spec) => ({
        id: `github.${id}`, title, category: "GitHub", icon: { symbol: name === "issue" ? "exclamationmark.circle" : "arrow.triangle.pull" }, args: { repository, [name]: spec },
        run: (values) => cl.executeCommand("system.open", { target: values[name] }),
    })

    return {
        name: "github",
        configuration: {
            limit: { type: "number", default: 50, description: "The most issues or pull requests listed for a repository." },
        },
        commands: [
            open("openIssue", "Open Issue…", "issue", { pick: "github.issues", placeholder: "Which issue", empty: "No open issues" }),
            open("openPullRequest", "Open Pull Request…", "pullRequest", { pick: "github.pullRequests", placeholder: "Which pull request", empty: "No open pull requests" }),
        ],
        sources: {
            "github.issues": { mode: "list", kinds: ["url"], rows: listed("issue") },
            "github.pullRequests": { mode: "list", kinds: ["url"], rows: listed("pr") },
        },
    }
}

module.exports = Object.assign(plugin, { parseIssues })
