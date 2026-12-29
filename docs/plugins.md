# Writing a plugin

A plugin is one JavaScript file in the `plugins/` folder of your configuration. This one lists the Markdown files of a folder under the prefix `notes ` and opens the one you pick. Save it as `~/.config/Hammerspoon2/commandlayer/plugins/notes.js` and reload Hammerspoon.

```js
module.exports = (cl) => {
    const folder = () => cl.host.expand(cl.setting("folder"))
    return {
        name: "notes",
        displayName: "Notes",
        description: "Lists the notes of a folder.",
        configuration: {
            folder: { type: "string", default: "~/Notes", description: "The folder with the notes." },
        },
        pickers: [{ name: "notes", title: "Notes", prefix: "notes ", placeholder: "Open a note" }],
        sources: {
            notes: {
                mode: "list",
                pickers: ["notes"],
                rows: () => cl.host.fs.list(folder()).filter((name) => name.endsWith(".md")).map((name) => {
                    const path = `${folder()}/${name}`
                    return { kind: "file", id: path, path, label: name, icon: { file: path }, command: "files.open" }
                }),
            },
        },
        commands: [
            { id: "notes.openFolder", title: "Open Folder", category: "Notes", run: () => { cl.host.open(folder()) } },
        ],
    }
}
```

- The rows have the kind `file`, so `cmd+k` offers the file actions on them, such as Copy Path and Reveal in Finder.
- `"notes.folder"` in `settings.json` sets another folder.
- A mistake in the plugin is shown in an alert.

## Settings of a plugin

`configuration` declares the settings of a plugin. The setting `folder` of the plugin `notes` is `"notes.folder"` in `settings.json`, and `cl.setting("folder")` reads it. The declaration also gives the control in the settings window, the check of the file and the completion in an editor:

```js
configuration: {
    folder: { type: "string", default: "~/Notes", description: "The folder with the notes." },
    newestFirst: { type: "boolean", default: true, description: "Shows the newest note first." },
    most: { type: "integer", default: 50, minimum: 1, description: "How many notes are shown." },
    openWith: { type: "string", default: "editor", enum: ["editor", "terminal"], description: "What opens a note." },
    templates: {
        type: "array", default: [], description: "Texts to start a note with.",
        items: {
            type: "object", required: ["title"],
            properties: {
                title: { type: "string", description: "The name of the template." },
                text: { type: "string", editPresentation: "multilineText", description: "What the note starts with." },
            },
        },
    },
},
```

This gives a text field, a switch, a number field, a menu, and a list of entries with a form for each. The words are those of VS Code's settings (JSON Schema). Only `type` is required; a list or an object that does not say what it holds is shown, and changed in the file. All forms are in [`devdocs/design.md`](../devdocs/design.md#settings-of-a-plugin).

## More

The fields are described in [`devdocs/design.md`](../devdocs/design.md#reference). The plugins in [`CommandLayer.spoon2/plugins`](../CommandLayer.spoon2/plugins) are further examples.

## With a coding agent

The repository is set up for coding agents such as Claude Code: `AGENTS.md`, `CLAUDE.md` and `devdocs/design.md` describe the rules and the plugin contract, and the tests run without Hammerspoon.

Your own plugins need no clone; they go into your configuration folder. To change the launcher itself, clone the repository, give `path` instead of `source` in `init.js`, and let the agent work in the clone.

## With Claude Code

The whole documentation is also one text file for a coding agent, with the contract for plugins: <https://saemeon.github.io/CommandLayer.spoon2/llms.txt>. Start Claude Code in the folder of your configuration and ask, for example:

```text
Read https://saemeon.github.io/CommandLayer.spoon2/llms.txt and write a plugin that lists my notes.
```

To add a plugin to Command Layer itself, work in a clone and see [`CONTRIBUTING.md`](../CONTRIBUTING.md).
