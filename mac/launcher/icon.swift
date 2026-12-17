// Draws the Rage Prompt app icon on Apple's grid: a Graphite squircle with the pink >_< face, tilted as on the site.
// swift icon.swift <out folder>  writes icon_16x16.png ... icon_512x512@2x.png for iconutil, plus icon-1024.png.
import AppKit
import CoreGraphics

let FACE: [(CGFloat, CGFloat)] = [(96.0,50.0), (95.9,59.8), (95.8,64.4), (95.4,68.0), (95.0,71.0), (94.4,73.7), (93.8,76.1), (92.9,78.2), (92.0,80.2), (90.9,82.0), (89.7,83.6), (88.3,85.1), (86.8,86.5), (85.1,87.7), (83.3,88.8), (81.3,89.7), (79.1,90.5), (76.7,91.2), (74.0,91.8), (70.9,92.3), (67.4,92.6), (63.1,92.9), (57.1,93.0), (42.9,93.0), (36.9,92.9), (32.6,92.6), (29.1,92.3), (26.0,91.8), (23.3,91.2), (20.9,90.5), (18.7,89.7), (16.7,88.8), (14.9,87.7), (13.2,86.5), (11.7,85.1), (10.3,83.6), (9.1,82.0), (8.0,80.2), (7.1,78.2), (6.2,76.1), (5.6,73.7), (5.0,71.0), (4.6,68.0), (4.2,64.4), (4.1,59.8), (4.0,50.0), (4.1,40.2), (4.2,35.6), (4.6,32.0), (5.0,29.0), (5.6,26.3), (6.2,23.9), (7.1,21.8), (8.0,19.8), (9.1,18.0), (10.3,16.4), (11.7,14.9), (13.2,13.5), (14.9,12.3), (16.7,11.2), (18.7,10.3), (20.9,9.5), (23.3,8.8), (26.0,8.2), (29.1,7.7), (32.6,7.4), (36.9,7.1), (42.9,7.0), (57.1,7.0), (63.1,7.1), (67.4,7.4), (70.9,7.7), (74.0,8.2), (76.7,8.8), (79.1,9.5), (81.3,10.3), (83.3,11.2), (85.1,12.3), (86.8,13.5), (88.3,14.9), (89.7,16.4), (90.9,18.0), (92.0,19.8), (92.9,21.8), (93.8,23.9), (94.4,26.3), (95.0,29.0), (95.4,32.0), (95.8,35.6), (95.9,40.2)]

func squircle(_ r: CGRect) -> CGPath {
  // Apple-style continuous corners: a superellipse, n = 5
  let p = CGMutablePath(), n: CGFloat = 5, steps = 720
  for i in 0..<steps {
    let t = CGFloat(i) / CGFloat(steps) * 2 * .pi, c = cos(t), s = sin(t)
    let x = r.midX + r.width / 2 * (c < 0 ? -1 : 1) * pow(abs(c), 2 / n)
    let y = r.midY + r.height / 2 * (s < 0 ? -1 : 1) * pow(abs(s), 2 / n)
    i == 0 ? p.move(to: CGPoint(x: x, y: y)) : p.addLine(to: CGPoint(x: x, y: y))
  }
  p.closeSubpath(); return p
}
func rgb(_ h: UInt32, _ a: CGFloat = 1) -> CGColor { CGColor(srgbRed: CGFloat(h >> 16 & 255) / 255, green: CGFloat(h >> 8 & 255) / 255, blue: CGFloat(h & 255) / 255, alpha: a) }

func draw(_ px: Int) -> Data {
  let cs = CGColorSpace(name: CGColorSpace.sRGB)!
  let ctx = CGContext(data: nil, width: px, height: px, bitsPerComponent: 8, bytesPerRow: 0, space: cs, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
  let k = CGFloat(px) / 1024
  ctx.translateBy(x: 0, y: CGFloat(px)); ctx.scaleBy(x: k, y: -k) // 1024 units, y down
  ctx.interpolationQuality = .high; ctx.setShouldAntialias(true)
  let small = px <= 64
  // Body on the grid: 824 square, centred, slightly high so the shadow sits under it.
  let body = CGRect(x: 100, y: 96, width: 824, height: 824), shape = squircle(body)
  ctx.saveGState()
  ctx.setShadow(offset: CGSize(width: 0, height: -12 * k), blur: 24 * k, color: rgb(0x000000, 0.38)) // shadow is in pixels, so it scales with the size
  ctx.addPath(shape); ctx.setFillColor(rgb(0x1c1d1f)); ctx.fillPath(); ctx.restoreGState()
  // Graphite depth: a gentle light from the top.
  ctx.saveGState(); ctx.addPath(shape); ctx.clip()
  let g = CGGradient(colorsSpace: cs, colors: [rgb(0x3a3c3f), rgb(0x26282a), rgb(0x1a1b1d)] as CFArray, locations: [0, 0.55, 1])!
  ctx.drawLinearGradient(g, start: CGPoint(x: 512, y: body.minY), end: CGPoint(x: 512, y: body.maxY), options: [])
  let glow = CGGradient(colorsSpace: cs, colors: [rgb(0xffffff, 0.07), rgb(0xffffff, 0)] as CFArray, locations: [0, 1])!
  ctx.drawRadialGradient(glow, startCenter: CGPoint(x: 512, y: body.minY + 40), startRadius: 0, endCenter: CGPoint(x: 512, y: body.minY + 40), endRadius: 620, options: [])
  ctx.restoreGState()
  // Fine inner edge: brighter at the top, fading down.
  if !small {
    ctx.saveGState(); ctx.addPath(shape); ctx.clip()
    ctx.addPath(squircle(body.insetBy(dx: 2, dy: 2))); ctx.setLineWidth(3); ctx.replacePathWithStrokedPath(); ctx.clip()
    let edge = CGGradient(colorsSpace: cs, colors: [rgb(0xffffff, 0.22), rgb(0xffffff, 0.05), rgb(0xffffff, 0.02)] as CFArray, locations: [0, 0.5, 1])!
    ctx.drawLinearGradient(edge, start: CGPoint(x: 512, y: body.minY), end: CGPoint(x: 512, y: body.maxY), options: []); ctx.restoreGState()
  }
  // The face: the site's polygon, tilted -10 degrees, with >_< knocked out.
  let size: CGFloat = small ? 630 : 595 // a touch bigger when tiny, so it reads
  ctx.saveGState()
  ctx.translateBy(x: 512, y: 512); ctx.rotate(by: -10 * .pi / 180); ctx.scaleBy(x: size / 92, y: size / 92); ctx.translateBy(x: -50, y: -50)
  let face = CGMutablePath(); for (i, p) in FACE.enumerated() { i == 0 ? face.move(to: CGPoint(x: p.0, y: p.1)) : face.addLine(to: CGPoint(x: p.0, y: p.1)) }; face.closeSubpath()
  ctx.beginTransparencyLayer(auxiliaryInfo: nil)
  ctx.saveGState(); ctx.setShadow(offset: CGSize(width: 0, height: -6 * k), blur: small ? 0 : 18 * k, color: rgb(0x000000, 0.35))
  ctx.addPath(face); ctx.setFillColor(rgb(0xf2b5c7)); ctx.fillPath(); ctx.restoreGState()
  ctx.saveGState(); ctx.addPath(face); ctx.clip()
  let pink = CGGradient(colorsSpace: cs, colors: [rgb(0xf7c6d4), rgb(0xf2b5c7), rgb(0xe9a3b8)] as CFArray, locations: [0, 0.5, 1])!
  ctx.drawLinearGradient(pink, start: CGPoint(x: 50, y: 7), end: CGPoint(x: 50, y: 93), options: []); ctx.restoreGState()
  // Knock out the eyes and mouth.
  ctx.setBlendMode(.clear); ctx.setLineCap(.round)
  let eye = small ? 13.0 : 11.0, mouth = small ? 11.0 : 9.5
  let eyes = CGMutablePath()
  for m in [CGFloat(1), -1] {
    let x = { (v: CGFloat) in m == 1 ? v : 100 - v }
    eyes.move(to: CGPoint(x: x(42), y: 49.5)); eyes.addLine(to: CGPoint(x: x(19), y: 33))
    eyes.move(to: CGPoint(x: x(42), y: 49.5)); eyes.addLine(to: CGPoint(x: x(23), y: 63))
  }
  ctx.setLineWidth(eye); ctx.setLineJoin(.round); ctx.addPath(eyes); ctx.strokePath()
  ctx.setLineWidth(mouth); ctx.move(to: CGPoint(x: 41, y: 77)); ctx.addLine(to: CGPoint(x: 59, y: 77)); ctx.strokePath()
  ctx.endTransparencyLayer(); ctx.restoreGState()
  return NSBitmapImageRep(cgImage: ctx.makeImage()!).representation(using: .png, properties: [:])!
}

let out = URL(fileURLWithPath: CommandLine.arguments[1]); try? FileManager.default.createDirectory(at: out, withIntermediateDirectories: true)
for s in [16, 32, 128, 256, 512] {
  try! draw(s).write(to: out.appendingPathComponent("icon_\(s)x\(s).png"))
  try! draw(s * 2).write(to: out.appendingPathComponent("icon_\(s)x\(s)@2x.png"))
}
try! draw(1024).write(to: out.deletingLastPathComponent().appendingPathComponent("icon-1024.png"))
