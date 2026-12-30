// Hears one sentence in several languages at once, with Apple's Speech library on this Mac, and
// keeps the text of the language it is surest of. It listens until its input ends.
//
//     listen en_US de_CH            the microphone
//     listen --file a.wav en_US     a sound file, for tests
//
// Each line it prints is JSON: {"listening":true}, {"live":"…"}, then {"text":"…","guesses":["…"]} or
// {"error":"…"}. The guesses are other readings of what was said, best first.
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

/// What one recogniser understood: its guesses for each part of the sentence, best first.
struct Understood {
    var parts: [[String]] = []
    var sure: [Double] = []
    var text: String { parts.compactMap(\.first).joined().trimmingCharacters(in: .whitespaces) }
    var sureness: Double { sure.isEmpty ? 0 : sure.reduce(0, +) / Double(sure.count) }

    mutating func add(_ text: AttributedString, _ alternatives: [AttributedString]) {
        var seen: [String] = []
        for guess in [text] + alternatives {
            let guess = String(guess.characters)
            if !seen.contains(guess) { seen.append(guess) }
        }
        parts.append(seen)
    }

    /// Whole sentences from the guesses, each with how far it is from the best one.
    func sentences() -> [(text: String, rank: Double)] {
        var all: [(text: String, rank: Double)] = [("", 0)]
        for part in parts {
            all = all.flatMap { before in part.enumerated().map { (before.text + $1, before.rank + Double($0)) } }
            all = Array(all.sorted { $0.rank < $1.rank }.prefix(40))
        }
        return all
    }
}

struct Ear {
    let analyzer: SpeechAnalyzer
    let input: AsyncStream<AnalyzerInput>.Continuation
    let result: Task<Understood, Error>

    init(_ module: any SpeechModule, _ format: AVAudioFormat, _ result: Task<Understood, Error>) async throws {
        analyzer = SpeechAnalyzer(modules: [module])
        let (stream, continuation) = AsyncStream.makeStream(of: AnalyzerInput.self)
        input = continuation
        self.result = result
        try await analyzer.prepareToAnalyze(in: format)
        try await analyzer.start(inputSequence: stream)
    }

    /// The recogniser of macOS's dictation, which knows most languages.
    static func dictation(_ index: Int, _ locale: Locale, _ format: AVAudioFormat, _ heard: Heard) async throws -> Ear {
        let preset = DictationTranscriber.Preset.progressiveShortDictation
        let module = DictationTranscriber(
            locale: locale, contentHints: preset.contentHints, transcriptionOptions: preset.transcriptionOptions,
            reportingOptions: preset.reportingOptions.union([.alternativeTranscriptions]), attributeOptions: preset.attributeOptions.union([.transcriptionConfidence]))
        return try await Ear(module, format, Task {
            var all = Understood()
            for try await part in module.results {
                await heard.set(index, all.text + String(part.text.characters))
                guard part.isFinal else { continue }
                all.add(part.text, part.alternatives)
                all.sure += part.text.runs.compactMap(\.transcriptionConfidence)
            }
            return all
        })
    }

    /// The newer one, which knows fewer. It is better at whole sentences.
    static func speech(_ locale: Locale, _ format: AVAudioFormat) async throws -> Ear {
        let module = SpeechTranscriber(locale: locale, preset: .transcriptionWithAlternatives)
        return try await Ear(module, format, Task {
            var all = Understood()
            for try await part in module.results where part.isFinal { all.add(part.text, part.alternatives) }
            return all
        })
    }

    func finish() async throws -> Understood {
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
    let newer = await SpeechTranscriber.installedLocales.map(\.identifier)
    let probes: [any SpeechModule] = languages.flatMap { language -> [any SpeechModule] in
        let locale = Locale(identifier: language)
        let dictation = DictationTranscriber(locale: locale, preset: .progressiveShortDictation)
        return newer.contains(language) ? [dictation, SpeechTranscriber(locale: locale, preset: .transcription)] : [dictation]
    }
    guard !probes.isEmpty, let format = await SpeechAnalyzer.bestAvailableAudioFormat(compatibleWith: probes) else { fail("No language to listen for") }
    let heard = Heard()
    var both: [(dictation: Ear, speech: Ear?)] = []
    for (index, language) in languages.enumerated() {
        let locale = Locale(identifier: language)
        both.append((try await .dictation(index, locale, format, heard), newer.contains(language) ? try await .speech(locale, format) : nil))
    }
    let ears = both.flatMap { [$0.dictation, $0.speech].compactMap { $0 } }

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
    // The language whose dictation is surest, and what both recognisers understood in it.
    var best: (dictation: Understood, speech: Understood?)?
    for (dictation, speech) in both {
        let next = (try await dictation.finish(), try await speech?.finish())
        if best == nil || next.0.sureness > best!.dictation.sureness { best = next }
    }
    let speech = best?.speech
    let sentences = (best?.dictation.sentences() ?? []) + (speech?.sentences() ?? []).map { ($0.text, $0.rank + 0.5) }
    var guesses: [String] = []
    for (text, _) in sentences.sorted(by: { $0.rank < $1.rank }) {
        let text = text.trimmingCharacters(in: .whitespaces)
        if !text.isEmpty, !guesses.contains(text) { guesses.append(text) }
    }
    let text = [speech?.text, best?.dictation.text].compactMap { $0 }.first { !$0.isEmpty } ?? ""
    tell(["text": text, "guesses": Array(guesses.prefix(30))])
}

@main struct Listen {
    static func main() async {
        do { try await listen() } catch { fail(error.localizedDescription) }
    }
}
