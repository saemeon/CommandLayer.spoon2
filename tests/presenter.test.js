"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { placeOn } = require("../CommandLayer.spoon2/host/presenter.js")

describe("the chooser's place", () => {
    it("is centred on the screen it is given, a quarter of the way down, at the set share of its width", () => {
        // A second screen to the right of a 1440 wide one, with its top 200 points higher.
        assert.deepEqual(placeOn({ x: 1440, y: -200, w: 2000, h: 1200 }, 0.5), { x: 1940, y: 100, w: 1000 })
        assert.deepEqual(placeOn({ x: 0, y: 25, w: 1440, h: 875 }, 0.4), { x: 432, y: 244, w: 576 })
    })
})
