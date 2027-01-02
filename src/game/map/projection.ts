import type {V3} from '../world';
import type {GraphicsQuality} from '../adaptiveQuality';

// Both maps use the same north-up square in logical units. The extra margin
// keeps edge markers inside the map without stretching either world axis.
export const SIZE = 400;
export const HOME = {zoom: 1, x: 0, y: 0};
export type View = typeof HOME;
export interface Point {x: number; y: number}
export interface Bounds {minX: number; maxX: number; minZ: number; maxZ: number}
export const sampleMs: Record<GraphicsQuality, number> = {low: 125, medium: 100, high: 80, ultra: 66};

export function projection(bounds: Bounds, view = HOME) {
  const scale = (SIZE - 52) * view.zoom / Math.max(bounds.maxX - bounds.minX, bounds.maxZ - bounds.minZ);
  const originX = SIZE / 2 + view.x - (bounds.minX + bounds.maxX) * scale / 2;
  const originY = SIZE / 2 + view.y - (bounds.minZ + bounds.maxZ) * scale / 2;
  return {
    scale,
    x: (x: number) => originX + x * scale,
    y: (z: number) => originY + z * scale,
    at: (p: V3): Point => ({x: originX + p[0] * scale, y: originY + p[2] * scale}),
  };
}

export function pan(view: View, dx: number, dy: number): View {
  if (view.zoom === 1) return HOME;
  const limit = (view.zoom - 1) * SIZE / 2;
  const clamp = (v: number) => Math.min(limit, Math.max(-limit, v));
  return {zoom: view.zoom, x: clamp(view.x + dx), y: clamp(view.y + dy)};
}

export function zoomAt(view: View, factor: number, anchor: Point = {x: SIZE / 2, y: SIZE / 2}): View {
  if (!Number.isFinite(factor) || factor <= 0) return view;
  const zoom = Math.max(1, Math.min(5, view.zoom * factor));
  const ratio = zoom / view.zoom;
  const offset = (value: number, focus: number) => value * ratio + (focus - SIZE / 2) * (1 - ratio);
  return pan({zoom, x: offset(view.x, anchor.x), y: offset(view.y, anchor.y)}, 0, 0);
}

// Intersection of the relative bearing with the inset viewport boundary.
export function edge(bearing: number) {
  const angle = bearing * Math.PI / 180;
  const x = Math.sin(angle), y = -Math.cos(angle), length = Math.max(Math.abs(x), Math.abs(y));
  return {x: x / length, y: y / length};
}

// Only the numbered callout moves. The anchor and its leader stay on the POI.
export function callouts(points: Point[], radius: number, player?: Point): Point[] {
  const labels: Point[] = [];
  for (const point of points) {
    let best = point;
    if (point.x >= 0 && point.x <= SIZE && point.y >= 0 && point.y <= SIZE) {
      search: for (let ring = 0; ring <= 4; ring++) {
        for (let j = 0; j < (ring ? 12 : 1); j++) {
          const x = point.x + Math.cos(j * Math.PI / 6) * ring * radius * 1.5;
          const y = point.y + Math.sin(j * Math.PI / 6) * ring * radius * 1.5;
          if (Math.min(x, y, SIZE - x, SIZE - y) < radius) continue;
          if (player && Math.hypot(x - player.x, y - player.y) < radius * 2) continue;
          if (labels.every(p => Math.hypot(x - p.x, y - p.y) >= radius * 2.1)) {
            best = {x, y};
            break search;
          }
        }
      }
    }
    labels.push(best);
  }
  return labels;
}
