import type { Layer, Transform } from "./model";

type Matrix = [number, number, number, number, number, number];
const identity: Matrix = [1, 0, 0, 1, 0, 0];
function product(a: Matrix, b: Matrix): Matrix {
  return [
    a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1],
    a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3],
    a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5],
  ];
}

export function matrixOf(layer: Transform): Matrix {
  const rotation = layer.rotation * Math.PI / 180;
  const c = Math.cos(rotation), s = Math.sin(rotation);
  return product([c, s, -s, c, layer.x, layer.y], [layer.scaleX, layer.skewY * layer.scaleX, layer.skewX * layer.scaleY, layer.scaleY, 0, 0]);
}

export function transformPoint(matrix: Matrix, x: number, y: number) {
  return { x: matrix[0] * x + matrix[2] * y + matrix[4], y: matrix[1] * x + matrix[3] * y + matrix[5] };
}

export function combineTransforms(parent: Transform, layer: Transform): Transform {
  const [a, b, c, d, x, y] = product(matrixOf(parent), matrixOf(layer));
  const scaleX = Math.hypot(a, b);
  const scaleY = (a * d - c * b) / scaleX;
  return {
    ...layer, x, y, scaleX, scaleY,
    rotation: Math.atan2(b, a) * 180 / Math.PI,
    skewX: (a * c + b * d) / (scaleX * scaleY), skewY: 0,
  };
}

export function bounds(layer: Transform, parent = identity) {
  const matrix = product(parent, matrixOf(layer));
  const points = [[0, 0], [layer.width, 0], [0, layer.height], [layer.width, layer.height]].map(([x, y]) => transformPoint(matrix, x, y));
  return {
    left: Math.min(...points.map(({ x }) => x)), right: Math.max(...points.map(({ x }) => x)),
    top: Math.min(...points.map(({ y }) => y)), bottom: Math.max(...points.map(({ y }) => y)),
  };
}

export function enclosing(layers: Layer[]) {
  const boxes = layers.map((entry) => bounds(entry));
  const left = Math.min(...boxes.map((entry) => entry.left));
  const top = Math.min(...boxes.map((entry) => entry.top));
  return { x: left, y: top, width: Math.ceil(Math.max(...boxes.map((entry) => entry.right)) - left), height: Math.ceil(Math.max(...boxes.map((entry) => entry.bottom)) - top) };
}

export function snap(value: number, targets: number[], tolerance: number) {
  const closest = targets.reduce<number | undefined>((best, target) =>
    Math.abs(target - value) <= tolerance && (best === undefined || Math.abs(target - value) < Math.abs(best - value)) ? target : best, undefined);
  return closest ?? value;
}
