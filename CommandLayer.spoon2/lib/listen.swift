// Hears one sentence in several languages at once, with Apple's Speech library on this Mac, and
// keeps the text of the language it is surest of. It listens until its input ends.
//
//     listen en_US de_CH            the microphone
//     listen --file a.wav en_US     a sound file, for tests
//
// Each line it prints is JSON: {"listening":true}, {"live":"…"}, then {"text":"…"} or {"error":"…"}.
import AVFoundation
import Speech

func tell(_ line: [String: Any]) {
    let data = (try? JSONSerialization.data(withJSONObject: line)) ?? Data("{}".utf8)
    FileHandle.standardOutput.write(data + Data("\n".utf8))
}

func fail(_ reason: String) -> Never {
    tell(["error": reason])
    exit(1)
}

/// What every language has heard so far. The longest text is shown while the person speaks.
actor Heard {
    private var texts: [Int: String] = [:]
    func set(_ index: Int, _ text: String) {
        texts[index] = text
        tell(["live": texts.values.max { $0.count < $1.count } ?? ""])
    }
}

struct Ear {
    let analyzer: SpeechAnalyzer
    let input: AsyncStream<AnalyzerInput>.Continuation
    let result: Task<(text: String, sure: Double), Error>

    init(_ index: Int, _ locale: Locale, _ format: AVAudioFormat, _ heard: Heard) async throws {
        let preset = DictationTranscriber.Preset.progressiveShortDictation
        let transcriber = DictationTranscriber(
            locale: locale, contentHints: preset.contentHints, transcriptionOptions: preset.transcriptionOptions,
            reportingOptions: preset.reportingOptions, attributeOptions: preset.attributeOptions.union([.transcriptionConfidence]))
        analyzer = SpeechAnalyzer(modules: [transcriber])
        let (stream, continuation) = AsyncStream.makeStream(of: AnalyzerInput.self)
        input = continuation
        result = Task {
            var text = ""
            var sure: [Double] = []
            for try await part in transcriber.results {
                await heard.set(index, text + String(part.text.characters))
                guard part.isFinal else { continue }
                text += String(part.text.characters)
                sure += part.text.runs.compactMap(\.transcriptionConfidence)
            }
            return (text, sure.isEmpty ? 0 : sure.reduce(0, +) / Double(sure.count))
        }
        try await analyzer.prepareToAnalyze(in: format)
        try await analyzer.start(inputSequence: stream)
    }

    func finish() async throws -> (text: String, sure: Double) {
        input.finish()
        try await analyzer.finalizeAndFinishThroughEndOfInput()
        return try await result.value
    }
}

func convert(_ buffer: AVAudioPCMBuffer, _ converter: AVAudioConverter) -> AVAudioPCMBuffer? {
    let ratio = converter.outputFormat.sampleRate / converter.inputFormat.sampleRate
    guard let out = AVAudioPCMBuffer(pcmFormat: converter.outputFormat, frameCapacity: AVAudioFrameCount(Double(buffer.frameLength) * ratio) + 64) else { return nil }
    var given = false
    converter.convert(to: out, error: nil) { _, status in
        status.pointee = given ? .noDataNow : .haveData
        defer { given = true }
        return given ? nil : buffer
    }
    return out.frameLength > 0 ? out : nil
}

func listen() async throws {
    var languages = Array(CommandLine.arguments.dropFirst())
    var file: AVAudioFile?
    if languages.count > 1, languages[0] == "--file" {
        file = try AVAudioFile(forReading: URL(fileURLWithPath: languages[1]))
        languages.removeFirst(2)
    }
    let installed = await DictationTranscriber.installedLocales.map(\.identifier)
    for language in languages where !installed.contains(language) {
        fail("\(language) is not on this Mac. There are: \(installed.sorted().joined(separator: ", "))")
    }
    let probes = languages.map { DictationTranscriber(locale: Locale(identifier: $0), preset: .progressiveShortDictation) }
    guard !probes.isEmpty, let format = await SpeechAnalyzer.bestAvailableAudioFormat(compatibleWith: probes) else { fail("No language to listen for") }
    let heard = Heard()
    var ears: [Ear] = []
    for (index, language) in languages.enumerated() { ears.append(try await Ear(index, Locale(identifier: language), format, heard)) }

    func hear(_ buffer: AVAudioPCMBuffer, _ converter: AVAudioConverter) {
        guard let out = convert(buffer, converter) else { return }
        for ear in ears { ear.input.yield(AnalyzerInput(buffer: out)) }
    }
    if let file {
        guard let converter = AVAudioConverter(from: file.processingFormat, to: format) else { fail("The file has an unknown sound format") }
        while file.framePosition < file.length {
            guard let buffer = AVAudioPCMBuffer(pcmFormat: file.processingFormat, frameCapacity: 4096) else { break }
            try file.read(into: buffer)
            hear(buffer, converter)
        }
    } else {
        guard await AVCaptureDevice.requestAccess(for: .audio) else { fail("Hammerspoon 2 may not use the microphone. Allow it in System Settings, Privacy & Security") }
        let engine = AVAudioEngine()
        let from = engine.inputNode.outputFormat(forBus: 0)
        guard from.sampleRate > 0, let converter = AVAudioConverter(from: from, to: format) else { fail("There is no microphone") }
        engine.inputNode.installTap(onBus: 0, bufferSize: 2048, format: from) { buffer, _ in hear(buffer, converter) }
        engine.prepare()
        try engine.start()
        tell(["listening": true])
        while readLine() != nil {}
        engine.stop()
        engine.inputNode.removeTap(onBus: 0)
    }
    var best = (text: "", sure: -1.0)
    for ear in ears {
        let next = try await ear.finish()
        if !next.text.isEmpty, next.sure > best.sure { best = next }
    }
    tell(["text": best.text])
}

@main struct Listen {
    static func main() async {
        do { try await listen() } catch { fail(error.localizedDescription) }
    }
}
