import {MathUtils,type Vector3} from 'three';

/** Closed-form two-link solve. Keep a small bend at full extension so the
 * joint stays on the hinted side of the limb even at the reach limit. */
export function solveTwoLink(base: Vector3, target: Vector3, forward: Vector3,
  upper: number, lower: number, bend: Vector3, axis: Vector3) {
  axis.subVectors(target, base);
  const length = axis.length();
  if (length < 1e-6) axis.set(0, -1, 0);
  else axis.divideScalar(length);
  const d = MathUtils.clamp(length, Math.abs(upper - lower) + .01, upper + lower - .002);
  target.copy(base).addScaledVector(axis, d);
  const along = (upper * upper - lower * lower + d * d) / (2 * d);
  const height = Math.sqrt(Math.max(0, upper * upper - along * along));
  bend.copy(forward).addScaledVector(axis, -forward.dot(axis));
  if (bend.lengthSq() < 1e-6) {
    if (Math.abs(axis.y)<.9) bend.set(0,1,0).addScaledVector(axis,-axis.y);
    else bend.set(1,0,0).addScaledVector(axis,-axis.x);
  }
  bend.normalize().multiplyScalar(height).addScaledVector(axis, along).add(base);
}
