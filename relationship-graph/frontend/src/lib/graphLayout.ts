import {
  forceCenter,
  forceCollide,
  forceLink,
  forceManyBody,
  forceSimulation,
} from "d3-force";

import type { GraphData } from "@/types";

export interface PositionedNode {
  id: string;
  x: number;
  y: number;
}

/**
 * Runs a force-directed simulation synchronously (fixed tick count, no live
 * animation) to produce initial node positions - mimics a social-network
 * graph layout. Nodes stay draggable afterward; this only seeds positions.
 */
export function computeForceLayout(
  data: GraphData,
  width = 1400,
  height = 1000,
): Map<string, PositionedNode> {
  interface SimNode {
    id: string;
    x?: number;
    y?: number;
  }

  const simNodes: SimNode[] = data.nodes.map((n) => ({ id: n.id }));
  const simLinks = data.edges.map((e) => ({ source: e.source, target: e.target }));

  // More link distance / repulsion / collision radius than a naive default -
  // dense graphs (100+ nodes) need real breathing room or every edge overlaps.
  const simulation = forceSimulation(simNodes)
    .force(
      "link",
      forceLink(simLinks)
        .id((d) => (d as SimNode).id)
        .distance(220),
    )
    .force("charge", forceManyBody().strength(-450))
    .force("center", forceCenter(width / 2, height / 2))
    .force("collide", forceCollide(95))
    .stop();

  simulation.tick(400);

  const positions = new Map<string, PositionedNode>();
  for (const node of simNodes) {
    positions.set(node.id, { id: node.id, x: node.x ?? 0, y: node.y ?? 0 });
  }
  return positions;
}

const MIN_RING_RADIUS = 340;
/** Enough that a ring's words show at its desktop fit zoom, even on a small laptop (see the tests). */
const RING_RADIUS_PER_NEIGHBOR = 62;
// Phones fit the ring to a narrow width, so it is drawn tighter there to keep
// avatars big enough to tap; the words give way instead (see computeRingLabels).
const COMPACT_MIN_RING_RADIUS = 200;
const COMPACT_RING_RADIUS_PER_NEIGHBOR = 20;

function ringRadius(count: number, compact: boolean): number {
  return compact
    ? Math.max(COMPACT_MIN_RING_RADIUS, count * COMPACT_RING_RADIUS_PER_NEIGHBOR)
    : Math.max(MIN_RING_RADIUS, count * RING_RADIUS_PER_NEIGHBOR);
}

/**
 * A neighbour's place around the centre. The first one is at the top so that it
 * isn't hidden behind the focused person's name label.
 */
function ringPoint(index: number, count: number, compact: boolean, stretch: number): { x: number; y: number } {
  const radius = ringRadius(count, compact);
  const angle = (index / count) * 2 * Math.PI - Math.PI / 2;
  return { x: Math.cos(angle) * radius * stretch, y: Math.sin(angle) * radius };
}

/**
 * Lays one person out at the centre with their direct connections evenly
 * spaced on a ring around them - used by the graph's focus mode.
 *
 * Reusing the whole-graph force positions there would leave the neighbours
 * scattered across the canvas (they're placed relative to *everyone*), which
 * defeats the point of focusing. A ring is deterministic and stays readable.
 *
 * @param compact the tighter ring for phones
 * @param stretch how many times wider than tall the ring is, for a phone on its side
 */
export function computeRadialLayout(
  centerId: string,
  neighborIds: string[],
  compact = false,
  stretch = 1,
): Map<string, PositionedNode> {
  const positions = new Map<string, PositionedNode>();
  positions.set(centerId, { id: centerId, x: 0, y: 0 });

  neighborIds.forEach((id, index) => {
    positions.set(id, { id, ...ringPoint(index, neighborIds.length, compact, stretch) });
  });

  return positions;
}

/** Lines stop this far from a node's centre: just outside the avatar, instead of running under the face. */
export const EDGE_TRIM = 34;
/** Perpendicular offset per extra link between the same two people: the bend leaves room for both links' words. */
export const PARALLEL_SPREAD = 160;

/** Side and size of the bend for the nth link between a pair: 0, +1, -1, +2, -2 … */
export function parallelBendStep(parallelIndex: number): number {
  return Math.ceil(parallelIndex / 2) * (parallelIndex % 2 === 0 ? -1 : 1);
}

/** The words printed on a line, in px on screen (the type's icon and a long name such as "เคยเป็นแฟนกัน"). */
const LABEL_SIZE = { width: 130, height: 32 };
/** Half an avatar, in graph units. */
const AVATAR_RADIUS = 28;
/** A node's name: its top edge below the avatar's centre, and its largest size, in px on screen. */
const NAME_BOX = { top: 32, width: 112, height: 24 };
/** How far the words may be counter-scaled while still fitting, tried largest first. */
const LABEL_SCALES = [5, 4, 3.5, 3.25, 3, 2.75, 2.6, 2.5, 2.25, 2, 1.9, 1.75, 1.6, 1.5, 1.4, 1.25, 1];
/** Preferred first; well clear of both avatars' names at each end. */
const LABEL_T_CANDIDATES = [
  0.46, 0.66, 0.34, 0.56, 0.76, 0.26, 0.82, 0.4, 0.6, 0.7, 0.3, 0.5, 0.72, 0.22, 0.86, 0.63, 0.37, 0.43, 0.53, 0.79,
  0.18, 0.9,
];

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

function overlaps(a: Box, b: Box): boolean {
  return Math.abs(a.x - b.x) < (a.width + b.width) / 2 && Math.abs(a.y - b.y) < (a.height + b.height) / 2;
}

/**
 * Where the words of one link in a ring sit, relative to the centre: `t` along
 * the line from the centre, following the same bend RelationshipEdge draws.
 */
export function ringLabelPoint(
  centerId: string,
  neighborId: string,
  index: number,
  count: number,
  parallelIndex: number,
  t: number,
  compact: boolean,
  stretch = 1,
): { x: number; y: number } {
  const { x, y } = ringPoint(index, count, compact, stretch);
  const length = Math.hypot(x, y);
  const ux = x / length;
  const uy = y / length;
  const along = EDGE_TRIM + t * (length - 2 * EDGE_TRIM);
  // RelationshipEdge bends towards the side given by the lower id's direction.
  const side = centerId < neighborId ? 1 : -1;
  const across = 2 * t * (1 - t) * parallelBendStep(parallelIndex) * PARALLEL_SPREAD * side;
  return { x: ux * along - uy * across, y: uy * along + ux * across };
}

export interface RingLabels {
  /** Per neighbour, per link with the centre: where along it (0 to 1, from the centre) its words sit. */
  ts: Map<string, number[]>;
  /** Below this zoom the words would overlap, so the page hides them and the lines speak by colour. */
  wordsMinZoom: number;
  /** Below this zoom the names would run into each other or into a face. */
  namesMinZoom: number;
}

/**
 * Places the words on every line of a ring so that none overlap each other or
 * anyone's name, at the largest counter-scale for which that is possible. The
 * words stay 14px on screen, so the scale they survive sets the lowest zoom at
 * which they can show. Placing them one at a time also copes with odd rings and
 * with several links to the same neighbour.
 *
 * @param linkCounts how many links each neighbour has with the centre
 */
export function computeRingLabels(
  centerId: string,
  neighborIds: string[],
  linkCounts: Map<string, number>,
  compact: boolean,
  stretch = 1,
): RingLabels {
  const count = neighborIds.length;
  const points = neighborIds.map((_, index) => ringPoint(index, count, compact, stretch));
  const everyone = [{ x: 0, y: 0 }, ...points];
  const namesMinZoom = Math.max(
    0,
    ...everyone.flatMap((a, i) =>
      everyone.slice(i + 1).map((b) => {
        const dx = Math.abs(a.x - b.x);
        const dy = Math.abs(a.y - b.y);
        // Clear of the other's name, and of the other's face.
        return Math.max(
          Math.min(NAME_BOX.width / dx, NAME_BOX.height / dy),
          Math.min(
            NAME_BOX.width / 2 / Math.max(0, dx - AVATAR_RADIUS),
            NAME_BOX.height / Math.max(0, dy - AVATAR_RADIUS - NAME_BOX.top),
          ),
        );
      }),
    ),
  );

  // Neighbours with several links are the hardest to fit, so they choose first.
  const placingOrder = [...neighborIds.entries()].sort(
    ([, a], [, b]) => (linkCounts.get(b) ?? 1) - (linkCounts.get(a) ?? 1),
  );

  const attempt = (scale: number): Map<string, number[]> | null => {
    const nameAt = (x: number, y: number): Box => ({
      x,
      y: y + NAME_BOX.top + (NAME_BOX.height * scale) / 2,
      width: NAME_BOX.width * scale,
      height: NAME_BOX.height * scale,
    });
    const placed: Box[] = [
      nameAt(0, 0),
      ...points.map(({ x, y }) => nameAt(x, y)),
    ];
    const ts = new Map<string, number[]>();

    for (const [index, neighborId] of placingOrder) {
      const neighborTs: number[] = [];
      for (let parallelIndex = 0; parallelIndex < (linkCounts.get(neighborId) ?? 1); parallelIndex++) {
        const box = LABEL_T_CANDIDATES.map((t) => ({
          t,
          box: {
            ...ringLabelPoint(centerId, neighborId, index, count, parallelIndex, t, compact, stretch),
            width: LABEL_SIZE.width * scale,
            height: LABEL_SIZE.height * scale,
          },
        })).find(({ box }) => !placed.some((other) => overlaps(other, box)));
        if (!box) return null;
        placed.push(box.box);
        neighborTs.push(box.t);
      }
      ts.set(neighborId, neighborTs);
    }
    return ts;
  };

  for (const scale of LABEL_SCALES) {
    const ts = attempt(scale);
    if (ts) return { ts, wordsMinZoom: 1 / scale, namesMinZoom };
  }
  // Too crowded even at full size: keep sensible positions but never show the words.
  const fallback = new Map(neighborIds.map((id) => [id, Array<number>(linkCounts.get(id) ?? 1).fill(0.5)]));
  return { ts: fallback, wordsMinZoom: Infinity, namesMinZoom };
}

/**
 * The zoom a view's fit should not go below, or 0 when there is none. While
 * everyone still fits the canvas edge to edge at `readableZoom`, reading wins
 * over the fit's padding. Once they don't, showing everyone wins and the text
 * gives way.
 *
 * @param positions everyone in the view
 * @param readableZoom the lowest zoom at which the words and names show
 * @param width the canvas, in px at zoom 1
 */
export function ringFitFloor(
  positions: { x: number; y: number }[],
  readableZoom: number,
  width: number,
  height: number,
): number {
  const xs = positions.map((p) => p.x);
  const ys = positions.map((p) => p.y);
  const spanX = (Math.max(...xs) - Math.min(...xs)) * readableZoom;
  const spanY = (Math.max(...ys) - Math.min(...ys)) * readableZoom;
  // Names keep their size on screen, so zoomed out they stick out below their
  // node, and the fit centres the nodes: that much must be free above as well.
  const nameScale = Math.max(1, readableZoom);
  const nodeHeight =
    (AVATAR_RADIUS + NAME_BOX.top) * readableZoom + NAME_BOX.height * (2 * nameScale - readableZoom);
  return spanX + NAME_BOX.width * nameScale <= width && spanY + nodeHeight <= height ? readableZoom : 0;
}

/**
 * Where along a line (0 to 1 from source to target) its words sit outside a
 * ring. Extra links between the same pair shift along the line so theirs don't stack.
 */
export function edgeLabelT(parallelIndex: number): number {
  return Math.min(0.85, Math.max(0.15, 0.5 + parallelBendStep(parallelIndex) * 0.12));
}

/** The person with the most relationships; the first of them on a tie, or null with nobody. */
export function mostConnectedPersonId(data: GraphData): string | null {
  const counts = new Map<string, number>();
  for (const edge of data.edges) {
    counts.set(edge.source, (counts.get(edge.source) ?? 0) + 1);
    counts.set(edge.target, (counts.get(edge.target) ?? 0) + 1);
  }
  let best: string | null = null;
  let bestCount = -1;
  for (const node of data.nodes) {
    const count = counts.get(node.id) ?? 0;
    if (count > bestCount) {
      best = node.id;
      bestCount = count;
    }
  }
  return best;
}
