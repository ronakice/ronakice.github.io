// The brick prism: a triangle of studded bricks, a white beam in, a rainbow out.
// All positions are in studs. A brick is ROW_H studs tall.

export const ROW_H = 1.2
export const PRISM_ROWS = 13
/** Column of the prism's apex. */
export const APEX = PRISM_ROWS
/** Row where the beam meets the prism's left face. */
export const BEAM_ROW = 6

const FIRST_RAY_ROW = 3
// Databricks red, amber, green and blue, with orange and violet to complete the spectrum.
export const RAINBOW = ["#ff3621", "#ff7a1a", "#ffab00", "#00a972", "#2272b4", "#7b4fc4"]

export type Part = "beam" | "prism" | "ray"

export interface Brick {
  part: Part
  col: number
  row: number
  studs: number
  /** Index into RAINBOW, for rays. */
  ray: number
}

export function sceneBricks(minCol: number, maxCol: number): Brick[] {
  const out: Brick[] = []

  for (let row = 0; row < PRISM_ROWS; row++)
    for (let i = 0; i <= row; i++) out.push({ part: "prism", col: APEX - row - 1 + i * 2, row, studs: 2, ray: -1 })

  // The beam climbs one row every eight studs on its way in.
  const face = APEX - BEAM_ROW - 1
  for (let col = face - 2, i = 0; col > minCol - 2; col -= 2, i++)
    out.push({ part: "beam", col, row: BEAM_ROW + Math.floor((i + 2) / 4), studs: 2, ray: -1 })

  // One wall of bricks, coloured by band. Bands start a row tall at the prism and
  // grow as they travel, so the rainbow opens up without leaving holes.
  const spreadFrom = APEX + FIRST_RAY_ROW + RAINBOW.length
  const edge = (band: number, col: number) =>
    Math.round(FIRST_RAY_ROW + band + Math.max(0, col - spreadFrom) * (0.04 + 0.04 * band))
  const lastRow = edge(RAINBOW.length, maxCol)
  for (let row = FIRST_RAY_ROW; row <= lastRow; row++)
    for (let col = APEX + row + 1; col < maxCol; col += 2) {
      const ray = RAINBOW.findIndex((_, band) => row >= edge(band, col + 1) && row < edge(band + 1, col + 1))
      if (ray >= 0) out.push({ part: "ray", col, row, studs: 2, ray })
    }
  return out
}
