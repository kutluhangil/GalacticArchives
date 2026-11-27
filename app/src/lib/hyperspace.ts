// Hyperspace travel calculator and route planner between Star Wars worlds.

import { parsecsBetween } from './galaxy-grid'
import { hyperlaneNetwork, planCourse, routes } from './routes'
import type { CelestialBody } from '../types/lore'

export interface Hyperlane {
  id: string
  name: { en: string; tr: string }
  class: 'major' | 'minor'
  waypoints: string[]
}

export const hyperlanes: Hyperlane[] = [
  {
    id: 'corellian-run',
    name: { en: 'Corellian Run', tr: 'Corellian Yolu' },
    class: 'major',
    waypoints: ['coruscant', 'corellia', 'tatooine', 'ryloth'],
  },
  {
    id: 'hydian-way',
    name: { en: 'Hydian Way', tr: 'Hydian Yolu' },
    class: 'major',
    waypoints: ['coruscant', 'alderaan', 'mandalore', 'taris'],
  },
  {
    id: 'perlemian-trade-route',
    name: { en: 'Perlemian Trade Route', tr: 'Perlemian Ticaret Rotası' },
    class: 'major',
    waypoints: ['coruscant', 'chandrila', 'felucia', 'kashyyyk'],
  },
  {
    id: 'rimma-trade-spine',
    name: { en: 'Rimma Trade Spine', tr: 'Rimma Ticaret Omurgası' },
    class: 'minor',
    waypoints: ['corellia', 'yavin', 'sullust', 'mustafar'],
  },
]

export interface TravelEstimate {
  hyperlane: Hyperlane
  distanceParsecs: number
  class1TravelHours: number // Standard Class 1.0 Hyperdrive (e.g. Millennium Falcon is Class 0.5)
  sameWorld?: boolean
  viaCourse?: boolean
  directGridEstimate?: boolean
  jumps?: number
}

function nodeForBody(bodyId: string) {
  const { nodes } = hyperlaneNetwork()
  for (const node of nodes.values()) {
    if (node.bodyId === bodyId) return node
  }
  return null
}

export function calculateHyperspaceRoute(
  originId: string,
  destId: string,
  bodiesById?: Map<string, CelestialBody>,
): TravelEstimate {
  const matched =
    hyperlanes.find((h) => h.waypoints.includes(originId) && h.waypoints.includes(destId)) ??
    hyperlanes[0]

  if (originId === destId) {
    return {
      hyperlane: matched,
      distanceParsecs: 0,
      class1TravelHours: 0,
      sameWorld: true,
    }
  }

  const originNode = nodeForBody(originId)
  const destNode = nodeForBody(destId)
  const course = originNode && destNode ? planCourse(originNode.article, destNode.article) : null
  if (course && course.legs.length > 0) {
    const distanceParsecs = Math.max(15, Math.round(course.parsecs))
    const primaryRoute = routes.find((r) => r.id === course.legs[0].routeId)
    const lane: Hyperlane = primaryRoute
      ? {
          id: primaryRoute.id,
          name: primaryRoute.names,
          class:
            hyperlanes.find((h) => h.id === primaryRoute.id)?.class ??
            (primaryRoute.stops.length >= 6 ? 'major' : 'minor'),
          waypoints: course.legs.map((l) => l.to.bodyId ?? l.to.article),
        }
      : matched
    return {
      hyperlane: lane,
      distanceParsecs,
      class1TravelHours: Math.max(1, Math.round(distanceParsecs / 45)),
      viaCourse: true,
      jumps: course.jumps,
    }
  }

  const originCoords = bodiesById?.get(originId)?.coordinates ?? originNode?.coordinates
  const destCoords = bodiesById?.get(destId)?.coordinates ?? destNode?.coordinates
  if (originCoords && destCoords) {
    const distanceParsecs = Math.max(15, Math.round(parsecsBetween(originCoords, destCoords)))
    return {
      hyperlane: matched,
      distanceParsecs,
      class1TravelHours: Math.max(1, Math.round(distanceParsecs / 45)),
      directGridEstimate: true,
    }
  }

  // Fallback for worlds lacking verified canon coordinates (e.g. Wild Space / Unknown Regions)
  const fallbackParsecs = 180
  return {
    hyperlane: matched,
    distanceParsecs: fallbackParsecs,
    class1TravelHours: Math.max(1, Math.round(fallbackParsecs / 45)),
    directGridEstimate: true,
  }
}
