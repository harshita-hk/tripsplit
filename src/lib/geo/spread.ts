/**
 * Screen-pixel offsets that stop round map pins of `size` from hiding each other. Pins are placed
 * in order; one that would overlap an earlier pin moves to the nearest free spot around its true
 * position.
 */
export function spreadOffsets(points: [number, number][], size: number): [number, number][] {
  const gap = size - 2 // a slight touch is still readable
  const placed: [number, number][] = []
  return points.map(([x, y]) => {
    const free = (dx: number, dy: number) => placed.every(([px, py]) => Math.hypot(x + dx - px, y + dy - py) >= gap)
    let offset: [number, number] = [0, 0]
    for (let ring = 1; !free(...offset) && ring <= 4; ring++) {
      for (let step = 0; step < 8 * ring; step++) {
        // start to the right, then go clockwise
        const angle = (step / (8 * ring)) * 2 * Math.PI
        const next: [number, number] = [Math.round(Math.cos(angle) * gap * ring), Math.round(Math.sin(angle) * gap * ring)]
        if (free(...next)) {
          offset = next
          break
        }
      }
    }
    placed.push([x + offset[0], y + offset[1]])
    return offset
  })
}
