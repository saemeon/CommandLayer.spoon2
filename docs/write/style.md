# Style guide

How we write and review the README, the pages, and the texts in extensions. Break a rule only where you can say what it would make worse.

## Principles

1. **Write for the reader of the page.** Most readers want to use the launcher, not know how it is built. What only authors need is under "Write your own".
2. **Correct comes first.** Check each statement against the code or the running launcher. A wrong sentence is worse than a missing one.
3. **Extensions describe themselves.** What a plugin or a Spoon is, needs and can do is in its own files. Its page and every full list are made from there. Only a choice is kept by hand, such as the extensions that we recommend.
4. **One topic for each page.** A reader can do what the title promises without opening another page. Repeat the steps and values that they need.
5. **Explain a detail in one place.** Reasons, special cases and other options are on one page, and the others link to it.
6. **Leave out what does not help.** Not every setting needs a paragraph, and not every page needs a picture.

## Kinds of pages

| Page | What it has, in this order |
|---|---|
| README | What it is, a picture, how to install it, what it does, how it works in short, links to the pages |
| For users | What you can do and the quickest way. Then one chapter for each task, the most common first |
| Of an extension | Its description: one sentence on what you get, and what you type for it. A small extension needs no more. Then an example, and one chapter for each task, and for a setting only if its description is not enough. `Changelog` and `For keys and plugins of your own` last |
| For authors | What you will make. A small, complete example that works. Its parts explained. Then one chapter for each addition |
| How it works | The terms, one example followed through, then the rules |
| Reference | One line on what it covers. Tables for fields: meaning, values, default. Short paragraphs for what involves several fields |

Leave out a part that does not apply. Keep the kinds apart: a page for users does not list every field, and a reference does not teach.

## Language

1. **Start with what matters.**
   - Not: This page describes the settings for the look.
   - But: You can change where the launcher opens, its colours and its theme.
2. **One idea in each sentence.** Split a sentence with more than 25 words, or one that has to be read twice.
3. **Say "you", and say who acts.** Use the active voice and the present tense. On a page for authors, "you" is the author, and "the user" is who uses the extension.
   - Not: More Spoons can be added in the same way.
   - But: Add more Spoons in the same way.
4. **Use plain words in their normal order.**
   - Not: Empty, it is your default browser.
   - But: If it is empty, the launcher uses your default browser.
5. **Put the condition first.** "If a command needs no arguments, leave out `args`."
6. **Use one word for one thing**, also when it repeats. The words are [below](#words).
7. **Describe, do not promote.** Leave out praise ("powerful", "nicer") and words that make a task sound small ("simply", "just", "easy"). Say what it does.
8. **Say the limits.** What is needed stands before the first step, and a limit stands at the task that it limits. Say what happens then.
9. **Write British English.** Titles, settings and ids are American, exactly as in the launcher: your favourites, but `Add to Favorites`.
10. **Write no number that goes out of date**, such as how many plugins there are.

## Form

- **Headings** name a task or a thing, in sentence case. Keep them where you can, since links use them.
- **Examples** come early: one or two sentences, the example, then the details. They are short, real and can be copied. One sentence says what the example does.
- **Steps in order** are a numbered list, one step each. Other lists have bullets. Tables are for things with the same fields.
- **Settings** have their meaning, their values and their default.
- **Code style** is for what you type, press or look for by name: commands, keys, settings, ids, files and values. `Lock Screen`, `Window: Left Half`, `return`, `settings.json`.
- **Bold** is for a term where it is defined, for the name of a list (**Files**), for the first words of an entry in a list, and for the one sentence of a chapter that nobody should miss.
- **Double quotes** are for words that someone says, for messages, and for titles in other apps.
- **Names** of extensions, apps and pages have no mark.
- **Links** say where they lead: "All keys", not "More" or "here".
- **Warnings** are only for harm: lost data, or control given away. Say what can happen and what to do.
- **Pictures** show what words cannot. Each has a text that says what it shows.

## Words

A word under "Not" is wrong only in the meaning of its row. Names in code stay as they are, such as `pickers`, and so does "action" for what a Spoon has in `bindings`.

| Write | For | Not |
|---|---|---|
| launcher | Command Layer, in the text | app, palette, tool |
| list | what you search in | picker, chooser |
| row | a line of a list, as you see it | entry |
| item | the thing behind a row, such as an app or a file. For How it works and for authors. Other pages say row | object |
| entry | one line of a setting or a file that is a list, such as a link | row |
| source | where the rows of a list come from | provider |
| command | one thing that the launcher can do. It has a title and an id | action |
| command on a row | what `cmd+k` offers for a row, or for several that you selected | action |
| highlight | move to a row | focus |
| pick | press `return` on a row | select |
| select | mark several rows with their checkboxes, or a text in an app | pick |
| key | what you press to run a command | shortcut, hotkey |
| extension | what adds to the launcher: a plugin or a Spoon. Use it if the sentence is true of both | add-on, module |
| plugin | an extension that runs inside the launcher | |
| Spoon | a package for Hammerspoon, loaded in `init.js`. It is an extension if it adds to the launcher, and it can bring a plugin | |
| switch on, off | a plugin or a setting | enable, disable |
| by default | what holds until you change it | off at first, initially |

## Review

Read the page once as someone who does not know the launcher. Then go through the rules. Report the most important first: wrong, then missing, then unclear or badly ordered, then wording. Quote the sentence, name the rule and propose a better text. Do not report taste.

## Sources

The rules follow the guides of [VS Code](https://github.com/microsoft/vscode-docs/blob/main/.github/instructions/docs-writing.instructions.md), [Matplotlib](https://matplotlib.org/stable/devel/style_guide.html), [NumPy](https://numpy.org/doc/stable/dev/howto-docs.html), [Django](https://docs.djangoproject.com/en/dev/internals/contributing/writing-documentation/), [GitHub](https://docs.github.com/en/contributing/writing-for-github-docs/best-practices-for-github-docs), [Google](https://developers.google.com/style/highlights) and [Raycast](https://developers.raycast.com/basics/prepare-an-extension-for-store). The kinds of pages are after [Diátaxis](https://diataxis.fr).
