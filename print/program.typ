// Crunchtime — bifold zine program.
//
// Reads content/program.json, plus each song's .cho and each speech's .md for
// titles and credits, so it stays in step with the website.
//
//   bun run program:pdf                      # -> print/program.pdf (imposed: 2 landscape letter sheets)
//   bun run program:pdf -- --input layout=reading   # 4 half-letter pages in reading order
//
// Printing the imposed PDF: letter, landscape, double-sided, flip on SHORT edge,
// "actual size" (not fit-to-page). Fold in half: sheet 1 is the outside
// (back | front), sheet 2 the inside.

#import "@preview/cades:0.3.1": qr-code

// ---------------------------------------------------------------- data ----

#let prog = json("/content/program.json")
#let site = "https://quinn-dougherty.github.io/crunchtime/"

// `{key: value}` directive from a ChordPro file
#let cho-field(src, key) = {
  let m = src.match(regex("\{" + key + ":\s*([^}]*)\}"))
  if m == none { none } else {
    let v = m.captures.at(0).trim()
    if v == "" { none } else { v }
  }
}

#let song-info(slug) = {
  let src = read("/content/songs/" + slug + ".cho")
  let credits = ()
  let artist = cho-field(src, "artist")
  if artist != none { credits.push(artist) }
  for (key, label) in (("composer", "Music"), ("lyricist", "Lyrics"), ("arranger", "Arranged by")) {
    let v = cho-field(src, key)
    if v != none { credits.push(label + " " + v) }
  }
  (title: cho-field(src, "title"), credits: credits)
}

// YAML-ish frontmatter (title, author) and the Markdown body of a speech
#let speech-info(slug) = {
  let src = read("/content/speeches/" + slug + ".md")
  let parts = src.split(regex("(?m)^---\s*$"))
  let front = if parts.len() >= 3 { parts.at(1) } else { "" }
  let body = if parts.len() >= 3 { parts.slice(2).join("---") } else { src }
  let fm(key) = {
    let m = front.match(regex("(?m)^" + key + ":[ \t]*(.*)$"))
    if m == none { none } else {
      let v = m.captures.at(0).trim().trim("\"").trim("'").trim()
      if v == "" { none } else { v }
    }
  }
  (title: fm("title"), author: fm("author"), body: body)
}

// The song's players: program defaults, then the song's own (an empty name drops one)
#let song-band(item) = {
  let merged = prog.at("band", default: (:))
  for (inst, name) in item.at("band", default: (:)) { merged.insert(inst, name) }
  merged.pairs().filter(((_, name)) => name.trim() != "")
}

#let first-paragraph(md) = {
  let paras = md.split(regex("\n\s*\n")).map(p => p.trim()).filter(p => p != "" and not p.starts-with("#"))
  if paras.len() == 0 { none } else { paras.first().replace(regex("[*_]"), "") }
}

// `"print": false` keeps an item on the website but out of the printed program
#let items = prog.items.filter(it => it.at("print", default: true)).enumerate().map(((i, item)) => {
  let base = (n: i + 1, kind: item.type, tentative: item.at("tentative", default: false),
              note: item.at("note", default: none))
  if item.type == "song" {
    let s = song-info(item.slug)
    let leader = item.at("leader", default: "")
    base + (title: s.title, credits: s.credits,
            leader: if leader == "" { none } else { leader },
            band: song-band(item))
  } else {
    let s = speech-info(item.slug)
    let reader = item.at("reader", default: "")
    let title = if s.title == none or s.title == "TODO" { none } else { s.title }
    base + (title: title, author: s.author, reader: if reader == "" { none } else { reader })
  }
})

// Everyone who plays or leads, with what they do, in order of first appearance
#let musicians = {
  let roles = (:)
  for item in prog.items.filter(it => it.type == "song") {
    for (inst, name) in song-band(item) {
      let have = roles.at(name, default: ())
      if inst not in have { have.push(inst) }
      roles.insert(name, have)
    }
    let leader = item.at("leader", default: "")
    if leader != "" {
      let have = roles.at(leader, default: ())
      if "voice" not in have { have.push("voice") }
      roles.insert(leader, have)
    }
  }
  roles
}

// ------------------------------------------------------------- palette ----

#let night = rgb("#15110c")
#let earth = rgb("#231a10")
#let bone = rgb("#efe4cc")
#let glow = rgb("#fff3d2")
#let gold = rgb("#e3b252")
#let ochre = rgb("#c4802a")
#let red-ochre = rgb("#a33f27")
#let charcoal = rgb("#1e1812")
#let paper = white

#let serif = "Cormorant Garamond"
#let mono = "IBM Plex Mono"

#let W = 5.5in
#let H = 8.5in
#let safe = 0.24in  // home printers won't print to the edge

// ------------------------------------------------------- hand-drawing ----

// deterministic pseudo-random in [0, 1)
#let rnd(seed) = {
  let x = calc.rem(calc.abs(seed) * 1103515245 + 12345, 2147483648)
  let x = calc.rem(x * 1103515245 + 12345, 2147483648)
  x / 2147483648.0
}

#let pen(paint, w) = (paint: paint, thickness: w, cap: "round", join: "round")

// A polyline with a slight tremble, like a line scratched by hand.
#let scratch(pts, seed: 1, amp: 0.7pt, steps: 5, stroke: pen(bone, 1pt), fill: none, closed: false) = {
  let out = ()
  let n = pts.len()
  let segs = if closed { n } else { n - 1 }
  for i in range(segs) {
    let (x0, y0) = pts.at(i)
    let (x1, y1) = pts.at(calc.rem(i + 1, n))
    for k in range(steps) {
      let t = k / steps
      let jx = if k == 0 { 0pt } else { (rnd(seed * 977 + i * 31 + k) - 0.5) * 2 * amp }
      let jy = if k == 0 { 0pt } else { (rnd(seed * 613 + i * 47 + k * 3) - 0.5) * 2 * amp }
      out.push((x0 + (x1 - x0) * t + jx, y0 + (y1 - y0) * t + jy))
    }
  }
  if not closed { out.push(pts.last()) }
  let comps = (curve.move(out.first()),) + out.slice(1).map(p => curve.line(p))
  if closed { comps.push(curve.close()) }
  place(curve(stroke: stroke, fill: fill, ..comps))
}

#let dot(x, y, r, fill) = place(dx: x - r, dy: y - r, circle(radius: r, fill: fill, stroke: none))
#let ring(x, y, r, stroke) = place(dx: x - r, dy: y - r, circle(radius: r, fill: none, stroke: stroke))

// A cave-painting person: round head, wedge torso, stick limbs.
// (x, y) is between the feet; h the height. pose: "stand" | "greet" | "reach"
#let person(x, y, h, color, pose: "stand", seed: 1) = {
  let w = h * 0.055
  let shoulder = y - h * 0.76
  let hip = y - h * 0.42
  dot(x, y - h * 0.9, h * 0.085, color)
  // torso: broad shoulders tapering to the hips
  scratch(((x - h * 0.13, shoulder), (x + h * 0.13, shoulder), (x + h * 0.035, hip), (x - h * 0.035, hip)),
          seed: seed, amp: h * 0.008, closed: true, fill: color, stroke: pen(color, w * 0.6))
  // legs
  scratch(((x - h * 0.02, hip), (x - h * 0.09, y - h * 0.2), (x - h * 0.11, y)), seed: seed + 1, amp: h * 0.006, stroke: pen(color, w))
  scratch(((x + h * 0.02, hip), (x + h * 0.07, y - h * 0.2), (x + h * 0.1, y)), seed: seed + 2, amp: h * 0.006, stroke: pen(color, w))
  // arms
  let left = ((x - h * 0.12, shoulder), (x - h * 0.2, y - h * 0.56), (x - h * 0.22, y - h * 0.4))
  let right = if pose == "greet" {
    // the Pioneer plaque wave
    ((x + h * 0.12, shoulder), (x + h * 0.25, y - h * 0.82), (x + h * 0.27, y - h * 1.02))
  } else if pose == "reach" {
    ((x + h * 0.12, shoulder), (x + h * 0.3, y - h * 0.78), (x + h * 0.44, y - h * 0.86))
  } else {
    ((x + h * 0.12, shoulder), (x + h * 0.2, y - h * 0.56), (x + h * 0.21, y - h * 0.4))
  }
  scratch(left, seed: seed + 3, amp: h * 0.006, stroke: pen(color, w * 0.85))
  scratch(right, seed: seed + 4, amp: h * 0.006, stroke: pen(color, w * 0.85))
}

// A light stand like the ones in the photo: tripod, pole, and a lit diffusion frame.
#let light-stand(x, ground, seed: 1) = {
  let hub = ground - 0.55in
  let top = ground - 2.35in
  for (i, (fx, fy)) in ((-0.42in, 0in), (0.36in, 0in), (0.04in, 0.14in)).enumerate() {
    scratch(((x, hub), (x + fx, ground + fy)), seed: seed + i, stroke: pen(bone.transparentize(25%), 0.9pt))
  }
  scratch(((x, hub), (x, top)), seed: seed + 5, stroke: pen(bone.transparentize(15%), 1.1pt))
  // the frame, lit from behind
  let (fx0, fy0, fx1, fy1) = (x - 0.85in, top - 0.9in, x + 0.7in, top + 0.45in)
  scratch(((fx0, fy0), (fx1, fy0), (fx1, fy1), (fx0, fy1)), seed: seed + 7, amp: 1.1pt, closed: true,
          fill: glow, stroke: pen(ochre, 1.2pt))
}

// The piercing light: stepped halo, lens-flare beams, and pulsar-map rays.
// Each of the rays carries tick marks spelling its program number in binary.
#let piercing-light(cx, cy, n-rays) = {
  // halo in hard steps, the way a child draws a glow
  for (r, a) in ((2.5in, 93%), (1.9in, 89%), (1.4in, 84%), (0.95in, 74%), (0.6in, 55%), (0.34in, 25%)) {
    dot(cx, cy, r, glow.transparentize(a))
  }
  // long flare beams, mostly falling down and to the left like the photo's
  for (ang, len, wid, a) in ((205deg, 4.2in, 0.07in, 55%), (232deg, 3.4in, 0.05in, 62%), (128deg, 3.2in, 0.05in, 65%),
                             (20deg, 2.4in, 0.04in, 70%), (300deg, 2.2in, 0.035in, 72%)) {
    let ex = cx + len * calc.cos(ang)
    let ey = cy + len * calc.sin(ang)
    let px = wid * calc.cos(ang + 90deg)
    let py = wid * calc.sin(ang + 90deg)
    place(polygon(fill: gold.transparentize(a), stroke: none,
      (cx + px, cy + py), (ex, ey), (cx - px, cy - py)))
  }
  // pulsar rays
  for i in range(n-rays) {
    let k = i + 1
    let ang = 360deg * i / n-rays + 9deg + (rnd(k * 71) - 0.5) * 14deg
    let len = 0.9in + rnd(k * 13) * 1.15in
    let (ux, uy) = (calc.cos(ang), calc.sin(ang))
    let (r0, r1) = (0.42in, 0.42in + len)
    scratch(((cx + r0 * ux, cy + r0 * uy), (cx + r1 * ux, cy + r1 * uy)), seed: k, amp: 0.35pt,
            stroke: pen(bone.transparentize(20%), 0.55pt))
    // binary ticks near the outer end, most significant bit first
    for b in range(4) {
      let bit = calc.rem(calc.quo(k, calc.pow(2, 3 - b)), 2)
      let r = r1 - 0.06in - (3 - b) * 0.075in
      let (bx, by) = (cx + r * ux, cy + r * uy)
      if bit == 1 {
        let t = 0.045in
        place(line(start: (bx - t * uy, by + t * ux), end: (bx + t * uy, by - t * ux), stroke: pen(gold, 0.7pt)))
      } else {
        dot(bx, by, 0.6pt, gold)
      }
    }
  }
  dot(cx, cy, 0.2in, glow)
  ring(cx, cy, 0.2in, pen(gold, 0.8pt))
}

// a little scratched sun: ring, dot, uneven rays
#let small-light(cx, cy, seed: 1) = {
  for i in range(11) {
    let ang = 360deg * i / 11 + (rnd(seed * 31 + i) - 0.5) * 18deg
    let (r0, r1) = (0.11in, 0.17in + rnd(seed * 7 + i) * 0.12in)
    scratch(((cx + r0 * calc.cos(ang), cy + r0 * calc.sin(ang)), (cx + r1 * calc.cos(ang), cy + r1 * calc.sin(ang))),
            seed: seed * 13 + i, amp: 0.3pt, stroke: pen(ochre, 0.7pt))
  }
  dot(cx, cy, 0.075in, gold)
  ring(cx, cy, 0.075in, pen(red-ochre, 0.6pt))
}

// a band of little triangles, like a pot rim
#let rim(x0, x1, y, size, color, seed: 1) = {
  let n = calc.floor((x1 - x0) / size)
  for i in range(n) {
    let x = x0 + i * size
    let up = calc.rem(i, 2) == 0
    let (ya, yb) = if up { (y + size * 0.4, y - size * 0.4) } else { (y - size * 0.4, y + size * 0.4) }
    scratch(((x, ya), (x + size / 2, yb), (x + size, ya)), seed: seed + i, amp: 0.3pt, stroke: pen(color, 0.8pt))
  }
}

// ------------------------------------------------------------- panels ----

// A panel is a 5.5 × 8.5in page of the folded zine. `fold` is the side that
// meets the fold ("left" or "right"); dark panels bleed across it but keep
// clear of the outer, unprintable edges.
#let panel(fold: "left", dark: false, body) = box(width: W, height: H, clip: true, {
  if dark {
    let inset = (
      left: if fold == "left" { 0pt } else { safe },
      right: if fold == "right" { 0pt } else { safe },
    )
    // art is clipped to the printed area but keeps panel coordinates
    place(dx: inset.left, dy: safe,
      box(width: W - inset.left - inset.right, height: H - 2 * safe, fill: night, clip: true,
        place(dx: -inset.left, dy: -safe, box(width: W, height: H, body))))
  } else { body }
})

#let ground-y = 6.15in

#let front = panel(fold: "left", dark: true, {
  let (x0, x1) = (0pt, W - safe)
  // stars
  for i in range(70) {
    let x = 0.1in + rnd(i * 37 + 5) * (W - 0.4in)
    let y = safe + 0.05in + rnd(i * 53 + 11) * (ground-y - safe - 0.4in)
    dot(x, y, 0.25pt + rnd(i * 7) * 0.7pt, bone.transparentize(35% + rnd(i * 3) * 50%))
  }
  piercing-light(3.75in, 3.45in, items.len())
  // the ground
  let horizon = range(12).map(i => (x0 + (x1 - x0) * i / 11, ground-y + (rnd(i * 19) - 0.5) * 0.08in))
  place(curve(fill: earth, stroke: none,
    curve.move((x0, H - safe)), ..horizon.map(p => curve.line(p)), curve.line((x1, H - safe)), curve.close()))
  scratch(horizon, seed: 3, amp: 0.6pt, stroke: pen(ochre.transparentize(30%), 0.9pt))
  for i in range(90) {
    let x = 0.1in + rnd(i * 29 + 7) * (W - 0.45in)
    let y = ground-y + 0.12in + rnd(i * 41 + 3) * 1.85in
    let l = 0.035in + rnd(i * 17) * 0.05in
    scratch(((x, y), (x + l * 0.3, y - l)), seed: i, amp: 0.2pt, stroke: pen(ochre.transparentize(55% + rnd(i) * 30%), 0.6pt))
  }
  light-stand(1.35in, ground-y + 0.05in, seed: 40)
  // people facing the light; long shadows thrown away from it
  let crowd = ((2.15in, 0.95in, "stand", red-ochre), (2.55in, 0.82in, "greet", red-ochre),
               (2.95in, 0.9in, "stand", ochre), (3.35in, 0.6in, "reach", red-ochre))
  for (i, (px, ph, pose, col)) in crowd.enumerate() {
    let fy = ground-y + 0.08in + i * 0.03in
    place(polygon(fill: black.transparentize(45%), stroke: none,
      (px - 0.06in, fy), (px + 0.06in, fy), (px - ph * 1.35, fy + 0.34in), (px - ph * 1.5, fy + 0.3in)))
    person(px, fy, ph, col, pose: pose, seed: 100 + i * 10)
  }
  // title
  place(dx: 0.5in, dy: 0.55in, block(width: 4.5in, {
    stack(spacing: 7pt,
      text(font: serif, size: 44pt, weight: 600, fill: bone, tracking: 0.06em, top-edge: "cap-height", bottom-edge: "baseline")[CRUNCHTIME],
      pad(left: 2pt, text(font: mono, size: 8pt, weight: 500, fill: gold, tracking: 0.32em)[#upper(prog.subtitle)]))
  }))
  // date and the night it falls on
  place(dx: 0.5in, dy: 7.35in, block(width: 4.5in, {
    text(font: serif, size: 15pt, style: "italic", fill: bone)[December 18, 2026]
    linebreak()
    text(font: mono, size: 6.5pt, fill: ochre, tracking: 0.25em)[THREE NIGHTS BEFORE THE LONGEST NIGHT]
    let location = prog.at("location", default: none)
    if location != none {
      v(1pt)
      text(font: serif, size: 13pt, fill: bone, location)
    }
  }))
  if prog.at("draft", default: false) {
    place(dx: 3.95in, dy: 7.3in, rotate(-8deg, box(stroke: pen(red-ochre, 1.4pt), inset: (x: 7pt, y: 4pt),
      text(font: mono, size: 9pt, weight: 600, fill: red-ochre, tracking: 0.25em)[DRAFT])))
  }
})

// one line of the program
#let entry(it) = {
  let is-song = it.kind == "song"
  let mark = box(width: 10pt, height: 10pt, {
    if is-song { dot(5pt, 5pt, 3.6pt, ochre); ring(5pt, 5pt, 4.6pt, pen(red-ochre, 0.5pt)) }
    else { ring(5pt, 5pt, 3.4pt, pen(charcoal, 0.9pt)) }
  })
  grid(columns: (0.42in, 1fr), column-gutter: 4pt,
    align(right, {
      text(font: mono, size: 8pt, weight: 600, fill: red-ochre)[#if it.n < 10 [0]#it.n]
      v(-1pt)
      mark
    }),
    {
      set par(leading: 0.42em, spacing: 0.3em)
      text(font: mono, size: 6pt, fill: ochre, tracking: 0.2em)[#if is-song [SONG] else [READING]]
      if it.tentative { text(font: mono, size: 6pt, fill: red-ochre, tracking: 0.12em)[ · MAYBE] }
      linebreak()
      let title = if it.title == none { emph[a reading] } else { it.title }
      text(font: serif, size: 14.5pt, weight: 600, fill: charcoal, title)
      let lines = ()
      if is-song {
        if it.credits.len() > 0 { lines.push(emph(it.credits.join(" · "))) }
        let who = ()
        if it.leader != none { who.push[Led by #it.leader] }
        if it.band.len() > 0 { who.push(it.band.map(((inst, name)) => [#name (#inst)]).join(", ")) }
        if who.len() > 0 { lines.push(who.join(" · ")) }
      } else {
        if it.author != none { lines.push(emph[by #it.author]) }
        if it.reader != none { lines.push[Read by #it.reader] }
      }
      for l in lines { linebreak(); text(font: serif, size: 10pt, fill: charcoal.transparentize(12%), l) }
      if it.note != none {
        linebreak()
        text(font: serif, size: 9.5pt, style: "italic", fill: red-ochre, it.note)
      }
    })
}

#let inside(fold: "right", heading: none, entries: (), footer: none) = panel(fold: fold, {
  rim(0.55in, W - 0.5in, 0.55in, 0.16in, ochre, seed: if fold == "right" { 1 } else { 50 })
  place(dx: 0.5in, dy: 0.8in, block(width: W - 1in, height: H - 1.4in, {
    box(height: 30pt, width: 100%, {
      if heading != none { text(font: serif, size: 24pt, weight: 600, fill: charcoal, heading) }
      place(right + horizon, dx: -2pt, dy: 4pt, box(width: 0.6in, height: 0.6in, small-light(0.3in, 0.3in, seed: if heading == none { 7 } else { 3 })))
    })
    v(8pt)
    for (i, it) in entries.enumerate() {
      entry(it)
      v(11pt)
    }
    if footer != none { place(bottom, footer) }
  }))
})

// the right page also holds the dancers, so the left takes the extra item
#let half = calc.ceil((items.len() + 1) / 2)

#let inside-left = inside(fold: "right", heading: [The evening], entries: items.slice(0, half))
#let inside-right = inside(fold: "left", entries: items.slice(half), footer: {
  // a little procession to close the night
  box(width: W - 1in, height: 0.75in, {
    scratch(((0in, 0.72in), (W - 1in, 0.72in)), seed: 9, amp: 0.5pt, stroke: pen(ochre, 0.8pt))
    for i in range(9) {
      let h = 0.5in + rnd(i * 23) * 0.15in
      person(0.25in + i * 0.47in, 0.7in, h, if calc.rem(i, 3) == 1 { ochre } else { red-ochre },
             pose: if i == 4 { "greet" } else { "stand" }, seed: 300 + i * 7)
    }
  })
})

// The evening drawn like the Pioneer plaque's solar system: a sun, then each
// item as a body in a row, songs filled, readings hollow; a dashed path carries
// on past the last one toward a rising sun.
#let orbit-diagram(width) = box(width: width, height: 0.95in, {
  let y = 0.42in
  let x0 = 0.35in
  let x1 = width - 0.45in
  dot(0.12in, y, 0.12in, gold)
  ring(0.12in, y, 0.17in, pen(gold.transparentize(40%), 0.6pt))
  scratch(((x0 - 0.1in, y), (x1, y)), seed: 77, amp: 0.3pt, stroke: (paint: bone.transparentize(65%), thickness: 0.5pt, dash: "dotted"))
  let n = items.len()
  let step = (x1 - x0) / (n - 1)
  for it in items {
    let x = x0 + (it.n - 1) * step
    if it.kind == "song" { dot(x, y, 3.6pt, ochre) } else { ring(x, y, 2.6pt, pen(bone, 0.8pt)) }
    place(dx: x - 6pt, dy: y + 7pt, box(width: 12pt, align(center,
      text(font: mono, size: 5pt, fill: bone.transparentize(30%))[#it.n])))
  }
  // the path out of the longest night: arcs over the row, then dives onto the dawn
  let tip = (x1 + 0.33in, y - 0.035in)            // just above the dawn's dome
  let ctrl = (x1 + 0.08in, y - 0.6in)
  let (ux, uy) = ((tip.at(0) - ctrl.at(0)) / 1in, (tip.at(1) - ctrl.at(1)) / 1in)
  let norm = calc.sqrt(ux * ux + uy * uy)
  let (ux, uy) = (ux / norm, uy / norm)             // direction the arrow travels at the end
  let head = 0.1in
  let base = (tip.at(0) - head * ux, tip.at(1) - head * uy)
  place(curve(stroke: (paint: gold, thickness: 0.7pt, dash: "dashed"),
    curve.move((x0 + 0.4 * step, y - 0.08in)),
    curve.quad(ctrl, base)))
  place(polygon(fill: gold, stroke: none, tip,
    (base.at(0) - 0.045in * uy, base.at(1) + 0.045in * ux),
    (base.at(0) + 0.045in * uy, base.at(1) - 0.045in * ux)))
  // dawn: half a sun on the line
  place(dx: x1 + 0.18in, dy: y - 0.02in, box(width: 0.3in, height: 0.15in, clip: true,
    circle(radius: 0.15in, fill: gold.transparentize(20%), stroke: none)))
})

#let back = panel(fold: "right", dark: true, {
  set text(font: serif, fill: bone)
  for i in range(40) {
    dot(safe + 0.1in + rnd(i * 61 + 2) * (W - safe - 0.3in), safe + 0.1in + rnd(i * 43 + 9) * 1.6in,
        0.3pt + rnd(i * 5) * 0.6pt, bone.transparentize(40% + rnd(i * 11) * 45%))
  }
  place(dx: 0.55in, dy: 0.75in, block(width: W - 1.15in, {
    set par(leading: 0.5em, justify: false)
    text(size: 19pt, style: "italic")[All we have to decide is what to do with the time that is given us.]
    v(30pt)
    let welcome = first-paragraph(speech-info("welcome").body)
    if welcome != none {
      set par(leading: 0.55em, justify: true)
      text(size: 11pt, fill: bone.transparentize(8%), welcome)
    }
    v(22pt)
    text(font: mono, size: 6.5pt, fill: gold, tracking: 0.22em)[THE EVENING, IN ORDER]
    v(2pt)
    orbit-diagram(W - 1.15in)
    v(-6pt)
    {
      set text(font: mono, size: 6pt, fill: bone.transparentize(25%), tracking: 0.12em)
      box(width: 9pt, height: 7pt, dot(3.5pt, 3.5pt, 3pt, ochre)); [SONG]
      h(12pt)
      box(width: 9pt, height: 7pt, ring(3.5pt, 3.5pt, 2.4pt, pen(bone, 0.7pt))); [READING]
    }
    v(22pt)
    text(font: mono, size: 6.5pt, fill: gold, tracking: 0.22em)[MUSICIANS]
    v(4pt)
    {
      set par(leading: 0.5em)
      text(size: 11.5pt, musicians.pairs().map(((name, roles)) => [#name #text(style: "italic", fill: bone.transparentize(30%))[#roles.join(", ")]]).join([ #h(3pt)·#h(3pt) ]))
    }
  }))
  // lyrics online
  place(dx: 0.55in, dy: H - safe - 1.35in, grid(columns: (0.95in, 1fr), column-gutter: 12pt, align: horizon,
    box(fill: bone, inset: 4pt, qr-code(site, width: 0.87in, color: night, background: bone)),
    {
      set par(leading: 0.45em)
      text(size: 13pt, style: "italic")[Lyrics, chords, and this program]
      linebreak()
      text(font: mono, size: 7pt, fill: gold, tracking: 0.04em, site.trim("https://", at: start))
    }))
})

// -------------------------------------------------------------- output ----

#set text(font: serif, lang: "en")

#if sys.inputs.at("layout", default: "imposed") == "reading" {
  set page(width: W, height: H, margin: 0pt, fill: paper)
  front
  pagebreak()
  inside-left
  pagebreak()
  inside-right
  pagebreak()
  back
} else {
  set page(width: 2 * W, height: H, margin: 0pt, fill: paper)
  // outside of the sheet: back cover on the left, front cover on the right
  grid(columns: 2, back, front)
  pagebreak()
  // inside
  grid(columns: 2, inside-left, inside-right)
}
