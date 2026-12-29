// The fields a person can set for a list under `pickers`, as JSON Schema. The settings schema, the
// checks of settings.json and the settings window all come from here.

"use strict"

const text = (description) => ({ type: "string", description })
const names = (description) => ({ type: "array", items: { type: "string" }, description })

const PROPERTIES = {
    prefix: text("Typed first, it opens this list. A word ends with a space."),
    sections: {
        type: "array", description: "What comes first while nothing is typed: some rows of a source, under a title.",
        items: {
            type: "object", required: ["source"], additionalProperties: false,
            properties: { source: text("The source of the rows."), limit: { type: "number", default: 3, minimum: 1, description: "How many rows." }, title: text("The title of the section.") },
        },
    },
    order: { type: "string", default: "use", enum: ["use", "given"], description: "The order while nothing is typed: \"use\" has the most used first, \"given\" the order of the sources. Once you type, the best match comes first." },
    title: text("The name of the list."),
    description: text("One sentence on what the list shows."),
    placeholder: text("The hint in the empty search field."),
    empty: text("What the list says when it has no rows."),
    textCommands: { type: "string", default: "never", enum: ["never", "fallback"], description: "\"fallback\" offers the commands that take text when nothing matches." },
    presenter: { type: "string", description: "What draws this list. Empty for the launcher's own." },
    sources: names("Where the rows come from, beside the sources that join the list themselves."),
    without: names("What the list leaves out, by name: a source, a command, or a list its rows lead to."),
    commands: { type: "array", description: "Makes the list a view of these commands, in this order. Each is a command's id or an object with `command` or `picker`." },
    enabled: { type: "boolean", default: true, description: "Whether the list is there at all." },
}

/**
 * The schema of one list, with the names there are now.
 * @param {{ sources: string[], presenters: string[], presenterLabels: string[] }} known
 */
function schemaFor({ sources, presenters, presenterLabels }) {
    const source = { ...PROPERTIES.sections.items.properties.source, enum: sources }
    return {
        type: "object", additionalProperties: false,
        properties: {
            ...PROPERTIES,
            sections: { ...PROPERTIES.sections, items: { ...PROPERTIES.sections.items, properties: { ...PROPERTIES.sections.items.properties, source } } },
            sources: { ...PROPERTIES.sources, items: { type: "string", enum: sources } },
            presenter: { ...PROPERTIES.presenter, enum: presenters, enumItemLabels: presenterLabels },
        },
    }
}

module.exports = { PROPERTIES, schemaFor }
