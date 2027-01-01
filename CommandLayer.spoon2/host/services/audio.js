// The sound devices as plain data, and what can be done to one by its UID.

"use strict"

/**
 * Describes devices as plain data. `current` marks the system's default one.
 * @param {HSAudioDevice[]} devices
 * @param {HSAudioDevice | null} current
 * @returns {{ uid: string, name: string, current: boolean }[]}
 */
const describe = (devices, current) => devices.map((device) => ({
    uid: device.uid, name: device.name || device.uid, current: device.uid === current?.uid,
}))

module.exports = () => ({
    audio: {
        outputs: () => describe(hs.audiodevice.allOutputDevices(), hs.audiodevice.defaultOutputDevice()),
        inputs: () => describe(hs.audiodevice.allInputDevices(), hs.audiodevice.defaultInputDevice()),
        setOutput: (uid) => hs.audiodevice.findDeviceByUID(uid)?.setDefaultOutputDevice() ?? false,
        setInput: (uid) => hs.audiodevice.findDeviceByUID(uid)?.setDefaultInputDevice() ?? false,
        /**
         * Sets how loud the current output device plays. A muted one plays again, as with the volume keys.
         * @param {number} share From 0 to 1
         * @returns {boolean} False when macOS cannot change its volume, as with many external displays
         */
        setVolume(share) {
            const device = hs.audiodevice.defaultOutputDevice()
            if (!device || device.volume === null) return false
            device.volume = share
            if (share > 0 && device.muted) device.muted = false
            return true
        },
        // `false` also for a device that has no mute.
        inputMuted: (uid) => hs.audiodevice.findDeviceByUID(uid)?.inputMuted ?? false,
        setInputMuted(uid, muted) {
            const device = hs.audiodevice.findDeviceByUID(uid)
            if (device) device.inputMuted = muted
        },
    },
})
