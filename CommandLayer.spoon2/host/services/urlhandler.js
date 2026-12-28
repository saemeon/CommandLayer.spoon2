// The `hammerspoon2://<name>?key=value` URLs that reach Hammerspoon 2.

"use strict"

module.exports = () => ({
    urlEvents: {
        // `fn` gets the query's fields, already decoded, as plain texts by name.
        bind: (name, fn) => hs.urlevent.bind(name, (event, params) => fn({ ...params })),
        unbind: (name) => hs.urlevent.bind(name, null),
    },
})
