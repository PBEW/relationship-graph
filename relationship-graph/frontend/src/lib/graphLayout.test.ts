import { describe, expect, it } from 'vitest';

import {
  computeForceLayout,
  computeRadialLayout,
  computeRingLabels,
  edgeLabelT,
  ringFitFloor,
  ringLabelPoint,
  mostConnectedPersonId,
} from '@/lib/graphLayout';
import type { GraphData } from '@/types';

function makeGraph(nodeCount: number, edges: [number, number][]): GraphData {
  return {
    nodes: Array.from({ length: nodeCount }, (_, i) => ({
      id: `person-${i}`,
      display_name: `Person ${i}`,
      nickname: null,
      avatar: null,
    })),
    edges: edges.map(([a, b], i) => ({
      id: `edge-${i}`,
      source: `person-${a}`,
      target: `person-${b}`,
      status: 'active' as const,
      start_date: null,
      end_date: null,
      note: null,
      relationship_type: {
        id: 'type-1',
        name: 'Friend',
        color: '#06B6D4',
        icon: 'users',
        description: null,
      },
    })),
  };
}

describe('computeForceLayout', () => {
  it('returns a position for every node', () => {
    const data = makeGraph(5, [[0, 1], [1, 2]]);
    const positions = computeForceLayout(data);

    expect(positions.size).toBe(5);
    for (const node of data.nodes) {
      expect(positions.has(node.id)).toBe(true);
    }
  });

  it('produces finite, non-NaN coordinates', () => {
    const data = makeGraph(10, [[0, 1], [2, 3], [4, 5], [1, 6]]);
    const positions = computeForceLayout(data);

    for (const pos of positions.values()) {
      expect(Number.isFinite(pos.x)).toBe(true);
      expect(Number.isFinite(pos.y)).toBe(true);
    }
  });

  it('handles a graph with no edges', () => {
    const data = makeGraph(3, []);
    const positions = computeForceLayout(data);
    expect(positions.size).toBe(3);
  });

  it('handles an empty graph', () => {
    const data = makeGraph(0, []);
    const positions = computeForceLayout(data);
    expect(positions.size).toBe(0);
  });
});

describe('computeRadialLayout', () => {
  it('puts the focused person at the origin', () => {
    const positions = computeRadialLayout('center', ['a', 'b', 'c']);
    expect(positions.get('center')).toEqual({ id: 'center', x: 0, y: 0 });
  });

  it('positions every neighbour, all at the same distance from the centre', () => {
    const neighbors = ['a', 'b', 'c', 'd', 'e'];
    const positions = computeRadialLayout('center', neighbors);

    expect(positions.size).toBe(neighbors.length + 1);
    const radii = neighbors.map((id) => {
      const pos = positions.get(id)!;
      return Math.hypot(pos.x, pos.y);
    });
    for (const radius of radii) {
      expect(radius).toBeCloseTo(radii[0], 6);
    }
  });

  it('grows the ring so crowded neighbourhoods do not overlap', () => {
    const small = computeRadialLayout('center', ['a', 'b']);
    const large = computeRadialLayout('center', Array.from({ length: 40 }, (_, i) => `n${i}`));

    const radiusOf = (positions: ReturnType<typeof computeRadialLayout>, id: string) => {
      const pos = positions.get(id)!;
      return Math.hypot(pos.x, pos.y);
    };
    expect(radiusOf(large, 'n0')).toBeGreaterThan(radiusOf(small, 'a'));
  });

  it('handles a person with no connections', () => {
    const positions = computeRadialLayout('lonely', []);
    expect(positions.size).toBe(1);
    expect(positions.get('lonely')).toEqual({ id: 'lonely', x: 0, y: 0 });
  });
});

describe('edgeLabelT', () => {
  it('moves parallel links apart', () => {
    expect(edgeLabelT(1)).not.toBe(edgeLabelT(0));
    expect(edgeLabelT(2)).not.toBe(edgeLabelT(1));
  });
});

describe('computeRingLabels', () => {
  // The words are 130x32 on screen however far the view zooms out, so in graph
  // units they grow by 1/zoom; the page only shows them at wordsMinZoom or above.
  const LABEL = { width: 130, height: 32 };
  // The zoom a desktop ring's words must survive: its fit zoom, at most 1.1, on a
  // small laptop's canvas with about 550px of height for it (a 1280x800 screen
  // about 618), but no less than 0.5, since a big ring may give its words up to
  // show everyone (see ringFitFloor).
  const desktopFitZoom = (count: number, height = 550) => {
    const radius = Math.hypot(computeRadialLayout('c', Array.from({ length: count }, (_, i) => `n${i}`)).get('n0')!.x, computeRadialLayout('c', Array.from({ length: count }, (_, i) => `n${i}`)).get('n0')!.y);
    return Math.min(1.1, Math.max(0.5, height / (2 * radius + 170)));
  };

  function ring(count: number, linksEach: number, compact: boolean, stretch = 1) {
    const ids = Array.from({ length: count }, (_, i) => `n${i}`);
    const links = new Map(ids.map((id) => [id, linksEach]));
    return { ids, links, labels: computeRingLabels('center', ids, links, compact, stretch) };
  }

  function expectNoOverlap(count: number, linksEach: number, compact: boolean, stretch = 1) {
    const { ids, labels } = ring(count, linksEach, compact, stretch);
    const scale = 1 / labels.wordsMinZoom;
    const boxes = ids.flatMap((id, index) =>
      labels.ts.get(id)!.map((t, parallel) =>
        ringLabelPoint('center', id, index, count, parallel, t, compact, stretch),
      ),
    );
    for (let a = 0; a < boxes.length; a++) {
      for (let b = a + 1; b < boxes.length; b++) {
        const apart =
          Math.abs(boxes[a].x - boxes[b].x) >= LABEL.width * scale ||
          Math.abs(boxes[a].y - boxes[b].y) >= LABEL.height * scale;
        expect(apart).toBe(true);
      }
    }
  }

  it.each(Array.from({ length: 40 }, (_, i) => i + 1))(
    'has room for the words of a %i-person desktop ring at its fit zoom, or at 0.5 if that is lower',
    (count) => {
      expect(ring(count, 1, false).labels.wordsMinZoom).toBeLessThanOrEqual(desktopFitZoom(count));
      expectNoOverlap(count, 1, false);
    },
  );

  it('still shows the words when any one neighbour has two links, on a 1280x800 screen', () => {
    const hidden: string[] = [];
    for (let count = 2; count <= 16; count++) {
      const ids = Array.from({ length: count }, (_, i) => `n${i}`);
      for (const doubled of ids) {
        const links = new Map(ids.map((id) => [id, id === doubled ? 2 : 1]));
        for (const center of ['a', 'z']) {
          const { wordsMinZoom } = computeRingLabels(center, ids, links, false);
          if (wordsMinZoom > desktopFitZoom(count, 618)) hidden.push(`${count} people, ${doubled} doubled`);
        }
      }
    }
    // One of the 270 cases still needs a small zoom in; more than that is a regression.
    expect(hidden.length).toBeLessThanOrEqual(1);
  });

  it.each([1, 3, 6, 10, 16])('keeps two links per neighbour apart too (%i neighbours)', (count) => {
    expectNoOverlap(count, 2, false);
  });

  it('hides the words of a crowded ring on a phone, where the fit zooms far out', () => {
    // A phone canvas is about 330px wide inside its padding.
    const { labels } = ring(13, 1, true);
    const radius = Math.max(200, 13 * 20);
    const phoneFitZoom = 330 / (2 * radius + 112);
    expect(labels.wordsMinZoom).toBeGreaterThan(phoneFitZoom);
    expectNoOverlap(13, 1, true);
  });

  it('keeps the words of a small ring on a phone', () => {
    const { labels } = ring(2, 1, true);
    const phoneFitZoom = 330 / (2 * 200 + 112);
    expect(labels.wordsMinZoom).toBeLessThanOrEqual(phoneFitZoom);
  });

  it('hides crowded neighbours’ names sooner than sparse ones', () => {
    expect(ring(13, 1, true).labels.namesMinZoom).toBeGreaterThan(ring(4, 1, true).labels.namesMinZoom);
  });

  it.each([1, 6, 11, 14])('keeps the words of a stretched ring apart too (%i neighbours)', (count) => {
    expectNoOverlap(count, 1, true, 3.5);
  });

  it.each([
    ['wide', false, 1],
    ['compact', true, 1],
    ['stretched', true, 3.5],
  ])('keeps names off each other and off every face in a %s ring', (_, compact, stretch) => {
    for (let count = 2; count <= 24; count++) {
      const { ids, labels } = ring(count, 1, compact, stretch);
      const zoom = labels.namesMinZoom;
      const everyone = [...computeRadialLayout('center', ids, compact, stretch).values()];
      // On screen a name is at most 112x24, 32 graph units below its avatar's centre; an avatar is 56 across.
      for (const a of everyone) {
        for (const b of everyone) {
          if (a === b) continue;
          const dx = Math.abs(a.x - b.x) * zoom + 0.001;
          const nameToName = Math.abs(a.y - b.y) * zoom + 0.001;
          const nameToFace = Math.abs((a.y + 32 - b.y) * zoom + 12) + 0.001;
          expect(dx >= 112 || nameToName >= 24).toBe(true);
          expect(dx >= 56 + 28 * zoom || nameToFace >= 12 + 28 * zoom).toBe(true);
        }
      }
    }
  });
});

describe('ringFitFloor', () => {
  /** A ring as the page frames it: React Flow's padded fit, at most 1.1, but no lower than the floor. */
  function frame(count: number, width: number, height: number) {
    const ids = Array.from({ length: count }, (_, i) => `n${i}`);
    const positions = [...computeRadialLayout('center', ids).values()];
    const labels = computeRingLabels('center', ids, new Map(ids.map((id) => [id, 1])), false);
    const spanX = Math.max(...positions.map((p) => p.x)) - Math.min(...positions.map((p) => p.x));
    const spanY = Math.max(...positions.map((p) => p.y)) - Math.min(...positions.map((p) => p.y));
    const floor = ringFitFloor(positions, Math.max(labels.wordsMinZoom, labels.namesMinZoom), width, height);
    // A node is 112 wide, and 28 above to 56 below its avatar's centre.
    const padded = Math.min(1.1, (width * 0.88) / (spanX + 112), (height * 0.84) / (spanY + 84));
    const zoom = Math.max(padded, floor);
    return {
      floor,
      padded,
      // The avatars, and names that are 112x24 on screen, all inside the canvas. A
      // pixel of slack: a full-width name's rounded end may touch the edge.
      showsEveryone:
        spanX * zoom + 112 * Math.max(1, zoom) <= width + 1 &&
        (spanY + 84) * zoom + 2 * 24 * (Math.max(1, zoom) - zoom) <= height,
      words: zoom >= labels.wordsMinZoom,
      names: zoom >= labels.namesMinZoom,
    };
  }

  it.each([
    [6, 896, 736],
    [11, 896, 736],
    [14, 896, 736],
    [14, 640, 704],
    [14, 820, 1000],
  ])('frames all %i neighbours on a %ix%i canvas with their words and names', (count, width, height) => {
    expect(frame(count, width, height)).toMatchObject({ showsEveryone: true, words: true, names: true });
  });

  it('gives up padding to keep the words and names, while everyone fits', () => {
    const { floor, padded, ...rest } = frame(18, 896, 736);
    expect(floor).toBeGreaterThan(padded);
    expect(rest).toEqual({ showsEveryone: true, words: true, names: true });
  });

  it('has no floor for a ring too big for its words, so everyone is shown without them', () => {
    expect(frame(24, 896, 736)).toMatchObject({ floor: 0, showsEveryone: true, words: false });
    expect(ringFitFloor([{ x: 0, y: 0 }], Infinity, 896, 736)).toBe(0);
  });
});

describe('mostConnectedPersonId', () => {
  it('picks whoever has the most relationships', () => {
    const data = makeGraph(4, [[0, 1], [1, 2], [1, 3]]);
    expect(mostConnectedPersonId(data)).toBe('person-1');
  });

  it('copes with nobody and with no relationships', () => {
    expect(mostConnectedPersonId(makeGraph(0, []))).toBeNull();
    expect(mostConnectedPersonId(makeGraph(2, []))).toBe('person-0');
  });
});
