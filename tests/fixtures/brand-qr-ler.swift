import Vision
import AppKit
for p in CommandLine.arguments.dropFirst() {
  guard let img = NSImage(contentsOfFile: p), let cg = img.cgImage(forProposedRect: nil, context: nil, hints: nil) else { print("\(p)\tERRO"); continue }
  let req = VNDetectBarcodesRequest(); req.symbologies = [.qr]
  try? VNImageRequestHandler(cgImage: cg).perform([req])
  let v = (req.results ?? []).compactMap { $0.payloadStringValue }.first ?? "NAO LIDO"
  print("\((p as NSString).lastPathComponent)\t\(v)")
}
