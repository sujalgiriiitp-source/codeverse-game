import type {Body, MoveInput} from './physics';

export const WALK_SPEED = 4.2;
export const RUN_SPEED = 7.8;
const DEAD_ZONE = .08;
const BRAKE = 72;
const PIVOT_BRAKE = 104;
const WALK_ACCELERATION = 60;
const RUN_ACCELERATION = 54;

// Only the simulation chooses this mode. It never comes from a network input.
export type MovementMode = 'free' | 'armed' | 'waiting' | 'disabled';

export function angleDelta(from: number, to: number) {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

export function haltMovement(body: Body) {
  body.velocityX = body.velocityZ = body.slideLeft = 0;
  body.moving = body.running = body.sliding = body.aiming = false;
}

/** Integrate the velocity ramp, including the constant-speed remainder of a long frame.
 * Limit the whole vector so diagonal inputs get the same acceleration as straight ones. */
function approach(body: Body, x: number, z: number, dt: number, acceleration: number) {
  const vx = body.velocityX ?? 0, vz = body.velocityZ ?? 0;
  const diffX = x - vx, diffZ = z - vz;
  const duration = Math.hypot(diffX, diffZ) / acceleration;
  const ramp = Math.min(dt, duration);
  const fraction = duration > 0 ? ramp / duration : 1;
  body.velocityX = fraction === 1 ? x : vx + diffX * fraction;
  body.velocityZ = fraction === 1 ? z : vz + diffZ * fraction;
  const lag = ramp * (1 - fraction / 2);
  return {dx: x * dt - diffX * lag, dz: z * dt - diffZ * lag};
}

/** Update the private copy made by stepBody. Collision resolution can cancel either axis. */
export function advanceMovement(body: Body, input: MoveInput, dt: number, mode: MovementMode) {
  const length = Math.hypot(input.x, input.z);
  const active = length > DEAD_ZONE;
  const sin = Math.sin(input.yaw), cos = Math.cos(input.yaw);
  const x = input.x * cos + input.z * sin, z = -input.x * sin + input.z * cos;
  const wasSliding = body.sliding;
  body.slideCooldown = Math.max(0, (body.slideCooldown ?? 0) - dt);
  body.slideLeft = Math.max(0, (body.slideLeft ?? 0) - dt);
  if (mode === 'waiting') {
    if (wasSliding && !body.slideLeft) body.sliding = body.crouched = false;
    return {dx: 0, dz: 0};
  }
  if (mode === 'disabled') {
    haltMovement(body);
    body.crouched = false;
    return {dx: 0, dz: 0};
  }
  if (input.slide && input.run && length > .1 && body.grounded && !body.slideCooldown) {
    body.slideLeft = .65;
    body.slideCooldown = 1.8;
    body.slideX = x / length;
    body.slideZ = z / length;
  }
  if (!active) body.slideLeft = 0;
  body.sliding = body.slideLeft > 0;
  body.aiming = !!input.aim;
  body.crouched = !!input.crouch || body.sliding;
  const boost = input.boost ? 1.45 : 1;
  const sprint = input.run && !body.crouched;
  if (mode === 'armed' || input.aim) {
    body.heading = input.yaw + Math.PI;
  } else if (active) {
    const target = body.sliding ? Math.atan2(body.slideX ?? x, body.slideZ ?? z) : Math.atan2(x, z);
    body.heading += angleDelta(body.heading, target) * (1 - Math.exp(-22 * dt));
  }
  if (body.sliding) {
    const speed = (6 + 4 * body.slideLeft / .65) * boost;
    body.velocityX = (body.slideX ?? 0) * speed;
    body.velocityZ = (body.slideZ ?? 0) * speed;
    return {dx: body.velocityX * dt, dz: body.velocityZ * dt};
  }
  // Releasing a slide is an explicit cancel, not a sprint-speed coast.
  if (wasSliding && !active) body.velocityX = body.velocityZ = 0;
  const speed = body.crouched ? 2.2 : sprint ? RUN_SPEED : WALK_SPEED;
  if (!active) return approach(body, 0, 0, dt, BRAKE * boost);
  const scale = speed * boost / Math.max(1, length);
  const tx = x * scale, tz = z * scale;
  const acceleration = (sprint ? RUN_ACCELERATION : WALK_ACCELERATION) * boost;
  const vx = body.velocityX ?? 0, vz = body.velocityZ ?? 0;
  const dot = tx * vx + tz * vz;
  if (dot >= 0) return approach(body, tx, tz, dt, acceleration);

  // Brake harder only until the old velocity stops opposing the new direction.
  // Split at the exact crossing so low frame rates do not get a faster reversal.
  const brake = PIVOT_BRAKE * boost;
  const crossing = Math.hypot(tx - vx, tz - vz) / brake * (-dot / (tx * tx + tz * tz - dot));
  const first = approach(body, tx, tz, Math.min(crossing, dt), brake);
  if (dt <= crossing) return first;
  const rest = approach(body, tx, tz, dt - crossing, acceleration);
  return {dx: first.dx + rest.dx, dz: first.dz + rest.dz};
}

/** Project actual travel onto the avatar's axes (+Z forward, -X right).
 * A legacy snapshot without horizontal velocity can still play the forward clip. */
export function gait(body?: Body, out={forward:0,right:0,speed:0,run:0}) {
  if (!body?.moving || !body.grounded || body.sliding) {
    out.forward=out.right=out.speed=out.run=0;
    return out;
  }
  const sin = Math.sin(body.heading), cos = Math.cos(body.heading);
  const legacy = body.running ? RUN_SPEED : WALK_SPEED;
  const vx = body.velocityX ?? legacy * sin, vz = body.velocityZ ?? legacy * cos;
  const speed = Math.hypot(vx, vz);
  const forward = vx * sin + vz * cos, right = -vx * cos + vz * sin;
  const total = Math.max(.001, Math.abs(forward) + Math.abs(right));
  const run = Math.min(1, Math.max(0, (speed - WALK_SPEED) / (RUN_SPEED - WALK_SPEED)));
  out.forward=forward/total; out.right=right/total; out.speed=speed; out.run=run;
  return out;
}
