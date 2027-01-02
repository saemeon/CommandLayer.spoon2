/**
 * ```launcher
 * # Describe Data asks for a file, and offers only those with data
 * type describe data
 * press return
 * ```
 *
 * ## For keys and plugins of your own
 *
 * - Context keys: `isDataFile` of a row.
 * - `duckdb.describe` with `{ file }`.
 *
 * ## Changelog
 *
 * - 0.1.1 (2027-01-02): No change for you: shared code.
 */

// What is in a data file: its columns, their types and values, and the first rows, read by DuckDB.

"use strict"

const { page, table, escapeHtml } = require("../lib/html.js")
const { nameOf } = require("../lib/paths.js")
const { firstLine } = require("../lib/failed.js")

const DATA = /\.(csv|tsv|parquet|json|jsonl|ndjson)(\.gz)?$/i
const SHOWN = 50

/** A path as a text in SQL. `*`, `?` and `[` would stand for other files, so each is put in brackets. */
const sqlPath = (path) => `'${path.replace(/[[*?]/g, "[$&]").replace(/'/g, "''")}'`

// The columns of SUMMARIZE that say something, under short names.
const summary = (rows) => rows.map((row) => ({
    column: row.column_name, type: row.column_type, min: row.min, max: row.max, "different (about)": row.approx_unique,
    mean: row.avg === null || row.avg === undefined ? null : Number.isFinite(Number(row.avg)) ? Number(Number(row.avg).toPrecision(6)) : row.avg, "null %": row.null_percentage,
}))

function plugin(cl) {
    const isDataFile = (item) => typeof item?.path === "string" && DATA.test(item.path)

    async function ask(sql) {
        const { code, stdout, stderr } = await cl.exec("duckdb", ["-no-init", "-json", "-c", sql])
        if (code !== 0) throw new Error(firstLine(stderr) || "DuckDB is not installed")
        return stdout.trim() ? JSON.parse(stdout) : []
    }

    async function describe({ file }) {
        const path = cl.host.expand(file.path ?? file)
        const name = nameOf(path)
        cl.alert(`Reading ${name}`)
        const from = `FROM ${sqlPath(path)}`
        const [columns, rows] = await Promise.all([ask(`SUMMARIZE SELECT * ${from}`), ask(`SELECT * ${from} LIMIT ${SHOWN}`)])
        const count = Number(columns[0]?.count ?? 0)
        return cl.executeCommand("webview.open", {
            title: name,
            html: page(`<p><b>${escapeHtml(name)}</b> <span class="soft">${count.toLocaleString("en-GB")} rows, ${columns.length} columns</span></p>
<h2>Columns</h2>${table(summary(columns))}<h2>${count > SHOWN ? `First ${SHOWN} rows` : "Rows"}</h2>${table(rows)}`),
        })
    }

    return {
        name: "duckdb", displayName: "DuckDB", version: "0.1.1",
        description: "Shows what is in a CSV, TSV, Parquet or JSON file: each column with its type, smallest and largest value and empty cells, and the first rows. DuckDB reads the file on this Mac.",
        categories: ["Developer Tools"],
        links: { DuckDB: "https://duckdb.org" },
        requires: ["duckdbInstalled"],
        commands: [{
            id: "duckdb.describe", title: "Describe Data…", description: "Shows the columns and the first rows of a data file.", category: "DuckDB", icon: { symbol: "tablecells" },
            args: { file: { kind: "file", when: "isDataFile", placeholder: "Which CSV, Parquet or JSON file" } }, run: describe,
        }],
        context: {
            duckdbInstalled: { title: "DuckDB", instant: true, get: () => cl.host.hasProgram("duckdb"), hint: "brew install duckdb" },
            isDataFile: { item: true, get: (ctx, item) => isDataFile(item) },
        },
    }
}

module.exports = Object.assign(plugin, { sqlPath })
