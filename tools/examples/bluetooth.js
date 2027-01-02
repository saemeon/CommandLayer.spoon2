// Four paired devices, two of them connected.

"use strict"

const DEVICES = [["Ada's AirPods", true, 80, 4], ["Magic Keyboard", true, 65, 5], ["Kitchen Speaker", false, null, 4], ["Ada's iPhone", false, null, 2]]
    .map(([name, connected, battery, type], index) => ({ name, connected, battery, type, address: `00-00-00-00-00-0${index}` }))

module.exports = { services: { bluetooth: { powered: () => true, list: () => DEVICES.map((each) => ({ ...each })) } } }
