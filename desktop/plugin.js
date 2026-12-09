/**
 * Snowfall — gentle falling snow over the Hermes desktop window, a layer of
 * snow lying along the top of the chat box, a little snowman standing in it,
 * and beside him a Christmas tree with twinkling lights and a gold star.
 *
 * Turn it off or on:  command palette (⌘K or Ctrl+K) → "Snow: turn on or off"
 *                     (or Capabilities → Plugins → Snowfall)
 * Snowman only:       command palette → "Snow: Christmas tree on or off"
 *
 * How it works: one see-through layer is laid over the window. It never takes
 * clicks (pointer-events: none) and sits under menus and dialogs, so nothing in
 * the app is blocked. The plugin contributes an invisible marker to the
 * `composer.top` slot and, from that marker, reads where the chat box is on
 * screen so the snow can sit on it. It only reads positions: it never restyles,
 * hides, clicks or rewrites any part of the app.
 *
 * Plain ESM, loaded uncompiled. Only these imports resolve:
 * @hermes/plugin-sdk, react, react/jsx-runtime.
 */

import { COMPOSER_AREAS, PALETTE_AREA } from '@hermes/plugin-sdk'
import { useEffect, useRef } from 'react'
import { jsx } from 'react/jsx-runtime'

const ID = 'snowfall'

// Over the chat, under menus and popovers (50) and dialogs (120+).
const LAYER_Z = 45
const MAN_W = 52
const MAN_H = 65
// The Christmas tree stands beside the snowman.
const TREE_W = 68
const TREE_H = 98
// The snowman stands in the snow layer, this far above the box's top edge.
const MAN_LIFT = 3
// The layer of snow lying along the top of the chat box:
const CAP_RISE = 11 // how high it piles above the top edge
const CAP_DROOP = 5 // how far it hangs down over the edge
const CAP_OVERHANG = 3 // how far it sticks out past each side
// Snow is slow; 30 frames a second looks the same and costs half as much.
const FRAME_MS = 1000 / 30

/** One invisible marker per chat box on screen (split layouts have several). */
const anchors = new Set()

/** Mounted by the app inside each chat box. Draws nothing itself: it only tells
 *  the snow layer where that chat box is. */
function SnowmanAnchor() {
  const ref = useRef(null)

  useEffect(() => {
    const el = ref.current

    if (!el) {
      return undefined
    }

    anchors.add(el)

    return () => {
      anchors.delete(el)
    }
  }, [])

  return jsx('div', {
    ref,
    'aria-hidden': true,
    'data-snowfall-anchor': '',
    // Out of flow, so the chat box's own layout and spacing are untouched.
    style: { position: 'absolute', inset: 0, pointerEvents: 'none', visibility: 'hidden' }
  })
}

// Snow is white and a carrot is orange in every theme, so these few colours are
// fixed on purpose. The pale outline keeps him visible on a light background.
const SNOWMAN_SVG = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 80" width="${MAN_W}" height="${MAN_H}" class="snowfall-man">
  <ellipse cx="32" cy="76.5" rx="27" ry="3.5" fill="#ffffff" stroke="#b9c9dc" stroke-width=".8"/>
  <g stroke="#9a6b3d" stroke-width="1.6" stroke-linecap="round" fill="none">
    <path d="M21.5 42 L8 33 M12.5 36 L9.5 30.5 M12.5 36 L6.5 37"/>
    <path d="M42.5 42 L56 33 M51.5 36 L54.5 30.5 M51.5 36 L57.5 37"/>
  </g>
  <g fill="#ffffff" stroke="#b9c9dc" stroke-width=".9">
    <circle cx="32" cy="61" r="15.5"/>
    <circle cx="32" cy="42.5" r="12"/>
    <circle cx="32" cy="26" r="9.5"/>
  </g>
  <rect x="23" y="32.6" width="18" height="4.6" rx="2.3" fill="#d64541"/>
  <rect x="35.5" y="34.5" width="4.6" height="10.5" rx="2" fill="#c0392b"/>
  <g fill="#2b2f36">
    <circle cx="28.6" cy="24" r="1.25"/>
    <circle cx="35.4" cy="24" r="1.25"/>
    <circle cx="28.2" cy="29.2" r=".7"/>
    <circle cx="30.2" cy="30.4" r=".7"/>
    <circle cx="32.4" cy="30.8" r=".7"/>
    <circle cx="34.6" cy="30.3" r=".7"/>
    <circle cx="31" cy="41.5" r="1.3"/>
    <circle cx="31" cy="47.5" r="1.3"/>
    <circle cx="32" cy="57.5" r="1.4"/>
    <circle cx="32" cy="64.5" r="1.4"/>
  </g>
  <path d="M32 25.6 L41 27.6 L32 28.9 Z" fill="#f08a24"/>
  <g fill="#2b2f36" stroke="#8a94a3" stroke-width=".7">
    <rect x="24.5" y="5" width="15" height="12" rx="1.6"/>
    <rect x="19.5" y="15.6" width="25" height="3" rx="1.5"/>
  </g>
  <rect x="24.9" y="12" width="14.2" height="3.3" fill="#d64541"/>
</svg>`

/** Same bumps every time, so the snow doesn't reshuffle when the box resizes. */
function seeded(seed) {
  let a = seed

  return () => {
    a = (a + 0x6d2b79f5) | 0

    let t = Math.imul(a ^ (a >>> 15), 1 | a)

    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t

    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** A drift of snow `w` wide for a box whose corners are rounded by `radius`:
 *  soft mounds on top, a wavy lip hanging over the edge, draped at both ends. */
function capSvg(w, radius, shadeId) {
  const edge = CAP_RISE
  const drape = Math.max(3, Math.min(10, radius * 0.6))
  const inset = Math.max(8, Math.min(16, radius * 0.7))
  const h = Math.ceil(edge + Math.max(drape, CAP_DROOP + 2) + 3)
  const up = seeded(11)
  const down = seeded(29)
  const points = [[0.8, edge + drape]]

  // Along the top, left to right: mounds of uneven height.
  points.push([3, edge - 3])

  for (let x = inset; x < w - inset; x += 18 + up() * 26) {
    points.push([x, 1.2 + up() * 4.6])
  }

  points.push([w - 3, edge - 3], [w - 0.8, edge + drape])

  // Back along the underside, right to left: a lip that dips and lifts.
  const lip = []

  for (let x = inset; x < w - inset; x += 13 + down() * 22) {
    lip.push([x, edge + 1.2 + down() * (CAP_DROOP + 0.6)])
  }

  points.push(...lip.reverse())

  // Round every corner: curve through the midpoints between neighbours.
  const n = points.length
  const mid = (p, q) => `${((p[0] + q[0]) / 2).toFixed(1)} ${((p[1] + q[1]) / 2).toFixed(1)}`
  let d = `M${mid(points[n - 1], points[0])}`

  for (let i = 0; i < n; i++) {
    d += `Q${points[i][0].toFixed(1)} ${points[i][1].toFixed(1)} ${mid(points[i], points[(i + 1) % n])}`
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" class="snowfall-cap">
  <defs><linearGradient id="${shadeId}" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0.45" stop-color="#ffffff"/><stop offset="1" stop-color="#dde8f5"/>
  </linearGradient></defs>
  <path d="${d}Z" fill="url(#${shadeId})" stroke="#b9c9dc" stroke-width=".9" stroke-linejoin="round"/>
</svg>`
}

const BULB_COLORS = ['#ff4d4d', '#ffd23f', '#4db8ff', '#ff7ad9', '#9dff6b', '#ff9f43']

/** A Christmas tree with snow on its branches, three strings of coloured
 *  lights and a gold star on top. */
function treeSvg() {
  // Each string of lights is a gentle curve across one tier of branches:
  // [where it starts, where it bends, where it ends, how many bulbs]
  const strings = [
    [[27, 30], [34, 35.5], [42.5, 32], 3],
    [[22.5, 49], [34, 57.5], [47, 52.6], 5],
    [[18.5, 70.5], [34, 81], [51.5, 73.8], 6]
  ]

  let wires = ''
  let bulbs = ''
  let k = 0

  for (const [a, b, c, count] of strings) {
    wires += `<path d="M${a[0]} ${a[1]} Q${b[0]} ${b[1]} ${c[0]} ${c[1]}"/>`

    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count
      const x = (1 - t) * (1 - t) * a[0] + 2 * (1 - t) * t * b[0] + t * t * c[0]
      const y = (1 - t) * (1 - t) * a[1] + 2 * (1 - t) * t * b[1] + t * t * c[1]
      const color = BULB_COLORS[k % BULB_COLORS.length]
      // Uneven timing, so the lights twinkle instead of blinking together.
      const seconds = (1.5 + ((k * 7) % 5) * 0.28).toFixed(2)
      const offset = (-((k * 0.53) % 2)).toFixed(2)

      bulbs += `<g class="snowfall-bulb" style="animation-duration:${seconds}s;animation-delay:${offset}s">
      <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4.4" fill="${color}" opacity=".3"/>
      <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.1" fill="${color}" stroke="#14351f" stroke-width=".4"/>
      <circle cx="${(x - 0.6).toFixed(1)}" cy="${(y - 0.7).toFixed(1)}" r=".6" fill="#ffffff" opacity=".8"/>
    </g>`
      k += 1
    }
  }

  // Five-pointed star centred above the tip of the tree.
  let star = ''

  for (let i = 0; i < 10; i++) {
    const angle = ((-90 + i * 36) * Math.PI) / 180
    const reach = i % 2 === 0 ? 8.6 : 3.7

    star += `${(34 + Math.cos(angle) * reach).toFixed(1)},${(11 + Math.sin(angle) * reach).toFixed(1)} `
  }

  return `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${TREE_W} ${TREE_H}" width="${TREE_W}" height="${TREE_H}" class="snowfall-tree">
  <ellipse cx="34" cy="94.5" rx="25" ry="3.5" fill="#ffffff" stroke="#b9c9dc" stroke-width=".8"/>
  <rect x="30" y="80" width="8" height="13.5" rx="1" fill="#7a4a21" stroke="#5a3415" stroke-width=".6"/>
  <g stroke="#14532d" stroke-width=".8" stroke-linejoin="round">
    <path d="M34 44 L58.5 82 Q34 89 9.5 82 Z" fill="#1f7a3f"/>
    <path d="M34 28 L52.5 59 Q34 65 15.5 59 Z" fill="#25894a"/>
    <path d="M34 15 L47 39 Q34 44 21 39 Z" fill="#2c9a55"/>
  </g>
  <g fill="#ffffff" opacity=".95">
    <path d="M21 39 Q24 35.5 27.5 38.6 Q24.5 40.6 21 39Z"/>
    <path d="M47 39 Q44 35.5 40.5 38.6 Q43.5 40.6 47 39Z"/>
    <path d="M15.5 59 Q19 54.8 23.5 58.8 Q19.5 61.2 15.5 59Z"/>
    <path d="M52.5 59 Q49 54.8 44.5 58.8 Q48.5 61.2 52.5 59Z"/>
    <path d="M9.5 82 Q13.5 77.2 19 81.9 Q14 84.6 9.5 82Z"/>
    <path d="M58.5 82 Q54.5 77.2 49 81.9 Q54 84.6 58.5 82Z"/>
  </g>
  <g fill="none" stroke="#0f3d22" stroke-width=".7" stroke-linecap="round">${wires}</g>
  ${bulbs}
  <g class="snowfall-star">
    <circle class="snowfall-star-glow" cx="34" cy="11" r="13" fill="#ffd23f" opacity=".2"/>
    <circle class="snowfall-star-glow" cx="34" cy="11" r="8.5" fill="#ffe27a" opacity=".3"/>
    <polygon class="snowfall-star-body" points="${star.trim()}" fill="#ffd23f" stroke="#d99a00" stroke-width=".8" stroke-linejoin="round"/>
    <path class="snowfall-star-glint" d="M34 -1 L35.1 9.9 L46 11 L35.1 12.1 L34 23 L32.9 12.1 L22 11 L32.9 9.9 Z" fill="#fffbe6"/>
  </g>
</svg>`
}

const TREE_SVG = treeSvg()

const LAYER_CSS = `
@keyframes snowfall-bulb { 0%, 100% { opacity: 1 } 50% { opacity: 0.28 } }
@keyframes snowfall-star { 0%, 100% { transform: scale(0.9) rotate(-5deg) } 50% { transform: scale(1.14) rotate(5deg) } }
@keyframes snowfall-glint { 0%, 100% { transform: scale(0.3); opacity: 0 } 45% { transform: scale(1.15); opacity: 0.95 } }
[data-plugin="${ID}"] .snowfall-tree {
  display: block;
  overflow: visible;
}
[data-plugin="${ID}"] .snowfall-bulb { animation: snowfall-bulb 1.8s ease-in-out infinite }
[data-plugin="${ID}"] .snowfall-star-body,
[data-plugin="${ID}"] .snowfall-star-glint,
[data-plugin="${ID}"] .snowfall-star-glow { transform-box: fill-box; transform-origin: center }
[data-plugin="${ID}"] .snowfall-star-body { animation: snowfall-star 1.5s ease-in-out infinite }
[data-plugin="${ID}"] .snowfall-star-glint { animation: snowfall-glint 2.3s ease-in-out infinite }
[data-plugin="${ID}"] .snowfall-star-glow { animation: snowfall-bulb 1.5s ease-in-out infinite }
[data-plugin="${ID}"] .snowfall-cap {
  display: block;
  overflow: visible;
  filter: drop-shadow(0 1px 1.5px rgba(20, 40, 70, 0.4));
}
@keyframes snowfall-sway { 0%, 100% { transform: rotate(-2.5deg) } 50% { transform: rotate(2.5deg) } }
[data-plugin="${ID}"] .snowfall-man {
  display: block;
  overflow: visible;
  transform-origin: 50% 96%;
  animation: snowfall-sway 5s ease-in-out infinite;
  filter: drop-shadow(0 1px 2px rgba(20, 40, 70, 0.45));
}
@media (prefers-reduced-motion: reduce) {
  [data-plugin="${ID}"] .snowfall-man,
  [data-plugin="${ID}"] .snowfall-bulb,
  [data-plugin="${ID}"] .snowfall-star-body,
  [data-plugin="${ID}"] .snowfall-star-glow { animation: none }
  [data-plugin="${ID}"] .snowfall-star-glint { animation: none; opacity: 0.5 }
}`

const rand = (min, max) => min + Math.random() * (max - min)

/** Light text means a dark theme. Falls back to the app's `dark` class. */
function isDarkTheme() {
  const root = document.documentElement

  if (root.classList.contains('dark')) {
    return true
  }

  const rgb = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/.exec(getComputedStyle(document.body).color || '')

  if (!rgb) {
    return false
  }

  return 0.2126 * Number(rgb[1]) + 0.7152 * Number(rgb[2]) + 0.0722 * Number(rgb[3]) > 150
}

function startSnow(ctx) {
  const layer = document.createElement('div')

  layer.setAttribute('aria-hidden', 'true')
  layer.dataset.plugin = ID
  layer.style.cssText = `position:fixed;inset:0;z-index:${LAYER_Z};pointer-events:none;overflow:hidden;`

  const style = document.createElement('style')

  style.textContent = LAYER_CSS

  const canvas = document.createElement('canvas')

  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;'
  layer.append(style, canvas)
  document.body.appendChild(layer)

  const g = canvas.getContext('2d')
  const stillOnly = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null

  let width = 0
  let height = 0
  let dpr = 1
  let flakes = []
  let dark = isDarkTheme()

  function makeFlake(anywhere) {
    const r = rand(0.9, 3.1)

    return {
      x: rand(0, width),
      y: anywhere ? rand(0, height) : -r - rand(0, 40),
      r,
      // Bigger flakes read as closer, so they fall a little faster.
      vy: 16 + r * 13 + rand(0, 10),
      sway: rand(8, 26),
      phase: rand(0, Math.PI * 2),
      freq: rand(0.25, 0.7),
      alpha: rand(0.4, 0.92)
    }
  }

  function resize() {
    width = window.innerWidth
    height = window.innerHeight
    dpr = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = Math.max(1, Math.round(width * dpr))
    canvas.height = Math.max(1, Math.round(height * dpr))

    const want = Math.round(Math.min(170, Math.max(45, (width * height) / 13000)))

    while (flakes.length < want) {
      flakes.push(makeFlake(true))
    }

    flakes.length = want

    for (const flake of flakes) {
      if (flake.x > width) {
        flake.x = rand(0, width)
      }
    }
  }

  function drawSnow(dt) {
    g.setTransform(dpr, 0, 0, dpr, 0, 0)
    g.clearRect(0, 0, width, height)
    g.fillStyle = dark ? '#ffffff' : '#8fa9c9'

    for (let i = 0; i < flakes.length; i++) {
      let flake = flakes[i]

      flake.y += flake.vy * dt
      flake.phase += flake.freq * dt

      if (flake.y - flake.r > height) {
        flake = flakes[i] = makeFlake(false)
      }

      g.globalAlpha = flake.alpha
      g.beginPath()
      g.arc(flake.x + Math.sin(flake.phase) * flake.sway, flake.y, flake.r, 0, Math.PI * 2)
      g.fill()
    }

    g.globalAlpha = 1
  }

  /** anchor element → the snow layer and snowman drawn for that chat box */
  const scenes = new Map()
  /** anchor element → true while something (a dialog, another page) covers that chat box */
  const covered = new Map()
  let sceneCount = 0

  function makeNode(kind, zIndex) {
    const node = document.createElement('div')

    node.dataset.snowfall = kind
    node.style.cssText = `position:absolute;left:0;top:0;z-index:${zIndex};display:none;will-change:transform;`
    layer.appendChild(node)

    return node
  }

  function cornerRadius(el) {
    const own = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0

    if (own || !el.firstElementChild) {
      return own
    }

    return parseFloat(getComputedStyle(el.firstElementChild).borderTopLeftRadius) || 0
  }

  function placeScenes(recheck) {
    for (const [anchor, scene] of scenes) {
      if (!anchors.has(anchor)) {
        scene.cap.remove()
        scene.man.remove()
        scene.tree.remove()
        scenes.delete(anchor)
        covered.delete(anchor)
      }
    }

    for (const anchor of anchors) {
      let scene = scenes.get(anchor)

      if (!scene) {
        // The snowman is drawn in front of the snow he stands in.
        // Each snow layer gets its own shading name, so a hidden one in a
        // split layout can never blank out another.
        scene = {
          cap: makeNode('cap', 1),
          man: makeNode('man', 2),
          tree: makeNode('tree', 2),
          capKey: '',
          ledge: null,
          radius: 0,
          shadeId: `snowfall-shade-${(sceneCount += 1)}`
        }
        scene.man.style.width = `${MAN_W}px`
        scene.man.style.height = `${MAN_H}px`
        scene.man.innerHTML = SNOWMAN_SVG
        scene.tree.style.width = `${TREE_W}px`
        scene.tree.style.height = `${TREE_H}px`
        scene.tree.innerHTML = TREE_SVG
        scenes.set(anchor, scene)
      }

      // The chat box itself. The marker fills the box, so its parent is a safe
      // stand-in if the app ever renames the box.
      const box = anchor.closest('[data-slot="composer-surface"]') || anchor.parentElement || anchor
      const rect = box.getBoundingClientRect()

      // What the snow lies on: the chat box, or a to-do or queue tray stacked on it.
      let ledge = box
      let ledgeRect = rect
      const dock = anchor.closest('[data-slot="composer-dock"]')
      const tray = dock ? dock.querySelector('[data-slot="composer-status-stack"]') : null

      if (tray) {
        const trayRect = tray.getBoundingClientRect()

        if (trayRect.height > 4 && trayRect.top < rect.top) {
          ledge = tray
          ledgeRect = trayRect
        }
      }

      const top = ledgeRect.top
      let show = rect.width >= 120 && rect.height > 8

      if (show && (recheck || !covered.has(anchor))) {
        // Is the chat box really what's on screen there? A dialog, the
        // settings page or a hidden tab means no.
        const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2)

        covered.set(anchor, !(hit && box.contains(hit)))
      }

      if (covered.get(anchor)) {
        show = false
      }

      if (show && top - CAP_RISE >= 0) {
        if (recheck || scene.ledge !== ledge) {
          scene.ledge = ledge
          scene.radius = cornerRadius(ledge)
        }

        const w = Math.round(ledgeRect.width) + CAP_OVERHANG * 2
        const key = `${w}:${scene.radius}`

        // Redrawn only when the box changes width or shape.
        if (key !== scene.capKey) {
          scene.capKey = key
          scene.cap.innerHTML = capSvg(w, scene.radius, scene.shadeId)
        }

        scene.cap.style.display = 'block'
        scene.cap.style.transform = `translate(${Math.round(ledgeRect.left) - CAP_OVERHANG}px, ${Math.round(top) - CAP_RISE}px)`
      } else {
        scene.cap.style.display = 'none'
      }

      // Near the right end of the top edge, clear of the box's left-side controls.
      const manX = Math.round(Math.max(ledgeRect.left + 10, ledgeRect.right - MAN_W - 22))

      if (show && top - MAN_LIFT - MAN_H >= 0) {
        scene.man.style.display = 'block'
        scene.man.style.transform = `translate(${manX}px, ${Math.round(top - MAN_LIFT - MAN_H)}px)`
      } else {
        scene.man.style.display = 'none'
      }

      // The tree stands in the snow just to the snowman's left, when there's room.
      const treeX = manX - TREE_W - 2

      if (show && tree && treeX >= ledgeRect.left + 6 && top - MAN_LIFT - TREE_H >= 0) {
        scene.tree.style.display = 'block'
        scene.tree.style.transform = `translate(${treeX}px, ${Math.round(top - MAN_LIFT - TREE_H)}px)`
      } else {
        scene.tree.style.display = 'none'
      }
    }
  }

  let on = true
  // Whether the Christmas tree is part of the scene.
  let tree = true
  let stopped = false
  let raf = 0
  let last = 0
  let lastLook = 0
  let lastCheck = 0

  function tick(now) {
    if (stopped || !on) {
      return
    }

    raf = requestAnimationFrame(tick)

    if (now - last < FRAME_MS - 2) {
      return
    }

    const dt = Math.min(0.05, (now - last) / 1000)

    last = now

    // Once a second: follow theme switches and window or screen changes.
    if (now - lastLook >= 1000 || now < lastLook) {
      lastLook = now
      dark = isDarkTheme()

      if (window.innerWidth !== width || window.innerHeight !== height) {
        resize()
      }
    }

    // Four times a second: has a dialog or another page covered the chat box?
    const recheck = now - lastCheck >= 250 || now < lastCheck

    if (recheck) {
      lastCheck = now
    }

    drawSnow(stillOnly && stillOnly.matches ? 0 : dt)
    placeScenes(recheck)
  }

  function setOn(next) {
    on = Boolean(next)
    layer.style.display = on ? 'block' : 'none'
    cancelAnimationFrame(raf)

    if (on && !stopped) {
      last = 0
      raf = requestAnimationFrame(tick)
    }
  }

  resize()
  ctx.addEventListener(window, 'resize', resize)

  return {
    isOn: () => on,
    setOn,
    hasTree: () => tree,
    setTree(next) {
      tree = Boolean(next)
    },
    destroy() {
      stopped = true
      cancelAnimationFrame(raf)
      scenes.clear()
      covered.clear()
      layer.remove()
    }
  }
}

export default {
  id: ID, // must match the folder name
  name: 'Snowfall',
  register(ctx) {
    const snow = startSnow(ctx)

    // Everything this plugin adds to the page leaves with it.
    ctx.onDispose(() => snow.destroy())

    try {
      snow.setOn(ctx.storage.get('on', true) !== false)
      snow.setTree(ctx.storage.get('tree', true) !== false)

      ctx.register({
        id: 'tree-toggle',
        area: PALETTE_AREA,
        data: {
          id: `${ID}.tree`,
          label: 'Snow: Christmas tree on or off',
          keywords: ['snow', 'christmas', 'tree', 'lights', 'star', 'snowman', 'holiday', 'winter'],
          detail: () => (snow.hasTree() ? 'on' : 'off'),
          detailVariant: 'state',
          run: () => {
            const next = !snow.hasTree()

            snow.setTree(next)
            ctx.storage.set('tree', next)
          }
        }
      })

      ctx.register({
        id: 'snowman',
        area: COMPOSER_AREAS.top,
        render: () => jsx(SnowmanAnchor, {})
      })

      ctx.register({
        id: 'toggle',
        area: PALETTE_AREA,
        data: {
          id: `${ID}.toggle`,
          label: 'Snow: turn on or off',
          keywords: ['snow', 'snowing', 'snowman', 'snowfall', 'winter', 'christmas', 'holiday'],
          detail: () => (snow.isOn() ? 'on' : 'off'),
          detailVariant: 'state',
          run: () => {
            const next = !snow.isOn()

            snow.setOn(next)
            ctx.storage.set('on', next)
          }
        }
      })
    } catch (error) {
      snow.destroy()
      throw error
    }
  }
}
