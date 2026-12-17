// Rage Prompt's ears. Turns speech into words on this computer only: nothing is sent anywhere.
// Prints one JSON line per event: {"ready"}, {"level"}, {"text","final"}, {"error"}. Stops when it reads "stop" or its input closes.
import Foundation
import AVFoundation
import Speech

setvbuf(stdout, nil, _IOLBF, 0)
func say(_ d: [String: Any]) {
  if let j = try? JSONSerialization.data(withJSONObject: d), let s = String(data: j, encoding: .utf8) { print(s); fflush(stdout) }
}
func quit(_ code: Int32, _ why: String? = nil) { if let w = why { say(["error": w]) }; exit(code) }

let args = CommandLine.arguments
let lang = args.count > 1 ? args[1] : Locale.current.identifier
let engine = AVAudioEngine()
let request = SFSpeechAudioBufferRecognitionRequest()
var task: SFSpeechRecognitionTask?
var stopping = false

func start() {
  guard let rec = SFSpeechRecognizer(locale: Locale(identifier: lang)) ?? SFSpeechRecognizer() else { return quit(3, "language") }
  guard rec.supportsOnDeviceRecognition else { return quit(3, "on-device") }
  request.requiresOnDeviceRecognition = true
  request.shouldReportPartialResults = true
  request.addsPunctuation = true
  let input = engine.inputNode, format = input.outputFormat(forBus: 0)
  if format.sampleRate == 0 || format.channelCount == 0 { return quit(4, "no-mic") }
  var last = Date.distantPast
  input.installTap(onBus: 0, bufferSize: 1024, format: format) { buffer, _ in
    request.append(buffer)
    guard let ch = buffer.floatChannelData?[0], Date().timeIntervalSince(last) > 0.05 else { return }
    last = Date(); let n = Int(buffer.frameLength); var sum: Float = 0
    for i in 0..<n { sum += ch[i] * ch[i] }
    say(["level": Double(sqrt(sum / Float(max(n, 1))))])
  }
  do { engine.prepare(); try engine.start() } catch { return quit(4, "no-mic") }
  task = rec.recognitionTask(with: request) { result, error in
    if let r = result {
      say(["text": r.bestTranscription.formattedString, "final": r.isFinal])
      if r.isFinal { quit(0) }
    }
    if let e = error as NSError? { quit(stopping ? 0 : 5, stopping ? nil : "stopped: \(e.domain) \(e.code) \(e.localizedDescription)") }
  }
  say(["ready": true, "mic": AVCaptureDevice.authorizationStatus(for: .audio).rawValue, "speech": SFSpeechRecognizer.authorizationStatus().rawValue, "device": AVCaptureDevice.default(for: .audio)?.localizedName ?? "none"])
  DispatchQueue.global().async {
    while let l = readLine() { if l.trimmingCharacters(in: .whitespaces) == "stop" { break } }
    DispatchQueue.main.async {
      stopping = true; engine.stop(); engine.inputNode.removeTap(onBus: 0); request.endAudio()
      DispatchQueue.main.asyncAfter(deadline: .now() + 5) { quit(0) }
    }
  }
}

SFSpeechRecognizer.requestAuthorization { status in
  DispatchQueue.main.async {
    guard status == .authorized else { return quit(2, "speech-blocked") }
    switch AVCaptureDevice.authorizationStatus(for: .audio) {
    case .authorized: start()
    case .notDetermined: AVCaptureDevice.requestAccess(for: .audio) { ok in DispatchQueue.main.async { ok ? start() : quit(2, "mic-blocked") } }
    default: quit(2, "mic-blocked")
    }
  }
}
DispatchQueue.main.asyncAfter(deadline: .now() + 600) { quit(0) } // never listen for more than ten minutes
dispatchMain()
