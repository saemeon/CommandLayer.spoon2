// The devices that play sound on a Mac.

"use strict"

const OUTPUTS = [["MacBook Pro Speakers", true], ["Anna's AirPods", false], ["Living Room", false], ["Studio Display Speakers", false]].map(([name, current]) => ({ uid: name, name, current }))

module.exports = { services: { audio: { outputs: () => OUTPUTS, inputs: () => [], inputMuted: () => false } } }
