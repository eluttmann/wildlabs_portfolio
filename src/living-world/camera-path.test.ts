import { test } from "node:test";
import assert from "node:assert/strict";
import {
  type AtlasCamera,
  buildCameraPath,
  DEFAULT_EYE_HEIGHT,
  EVAL_FRACTIONS,
  evalFrameIndices,
  forwardOf,
  FPS,
  frameCount,
  groundFrameOf,
  type Intrinsics,
  pathLength,
  quaternionFromYawPitch,
  toWorld,
  yawPitchOf,
} from "./camera-path.ts";

const INTRINSICS: Intrinsics = { width: 1280, height: 720, fx: 762.31, fy: 762.31, cx: 640, cy: 360 };
const DEG = Math.PI / 180;
const close = (a: number, b: number, tol = 1e-4) => assert.ok(Math.abs(a - b) <= tol, `${a} is not within ${tol} of ${b}`);

function step(a: AtlasCamera, b: AtlasCamera): number {
  const [ax, ay, az] = a.extrinsics.position;
  const [bx, by, bz] = b.extrinsics.position;
  return Math.hypot(bx - ax, by - ay, bz - az);
}

test("a camera with no rotation looks down -Z, and turning right is a negative rotation about +Y (Atlas rub)", () => {
  assert.deepEqual(quaternionFromYawPitch(0, 0), [0, 0, 0, 1]);
  const right30 = quaternionFromYawPitch(-30 * DEG, 0);
  [0, -0.2588, 0, 0.9659].forEach((value, i) => close(right30[i], value));
  const forward = forwardOf(right30);
  assert.ok(forward[0] > 0 && forward[2] < 0, "a right turn heads toward +X");
});

test("yaw and pitch survive a round trip through the quaternion, including the posed camera's downward tilt", () => {
  for (const [yaw, pitch] of [[0.4, -0.12], [-2.5, 0.05], [Math.PI / 2, -0.3]]) {
    const back = yawPitchOf(quaternionFromYawPitch(yaw, pitch));
    close(back.yaw, yaw, 1e-9);
    close(back.pitch, pitch, 1e-9);
  }
  // The skill's example pose: about 7 degrees down, facing straight ahead.
  const posed = yawPitchOf([-0.05953, 0.00027, 0.00452, 0.99822]);
  close(posed.pitch / DEG, -6.83, 0.05);
  close(posed.yaw, 0, 0.01);
});

test("waypoints are written as [right, forward] from the posed camera and land in Atlas world x/z", () => {
  const ground = groundFrameOf({ position: [2, 0.97, -1], quaternion: quaternionFromYawPitch(0, -0.1) });
  assert.deepEqual(toWorld(ground, [0, 10]), [2, -11]);
  assert.deepEqual(toWorld(ground, [3, 0]), [5, -1]);
  const turned = groundFrameOf({ position: [0, 1, 0], quaternion: quaternionFromYawPitch(-90 * DEG, 0) });
  const [x, z] = toWorld(turned, [0, 5]);
  close(x, 5);
  close(z, 0);
});

test("one camera per frame at 24 fps: a 9-second clip is 216 cameras", () => {
  assert.equal(FPS, 24);
  assert.equal(frameCount(9), 216);
  const cameras = buildCameraPath({ waypoints: [[0, 0], [0, -40]], speed: 2, seconds: 9, intrinsics: INTRINSICS });
  assert.equal(cameras.length, 216);
});

test("constant speed: every step between frames is speed / fps, on a straight path and round a bend", () => {
  const speed = 2.5;
  const bend: [number, number][] = [[0, 0], [0, -10], [-4, -18], [-10, -24]];
  for (const waypoints of [[[0, 0], [0, -30]] as [number, number][], bend]) {
    const cameras = buildCameraPath({ waypoints, speed, seconds: 9, intrinsics: INTRINSICS });
    for (let i = 1; i < cameras.length; i += 1) close(step(cameras[i - 1], cameras[i]), speed / FPS, 0.002);
  }
});

test("eye height is constant, 1.5 by default and configurable", () => {
  assert.equal(DEFAULT_EYE_HEIGHT, 1.5);
  const base = { waypoints: [[0, 0], [0, -30]] as [number, number][], speed: 2, seconds: 8, intrinsics: INTRINSICS };
  assert.ok(buildCameraPath(base).every((c) => c.extrinsics.position[1] === 1.5));
  assert.ok(buildCameraPath({ ...base, eyeHeight: 1.2 }).every((c) => c.extrinsics.position[1] === 1.2));
});

test("eye height is measured from the local ground, which needn't be Atlas's y = 0 floor", () => {
  const cameras = buildCameraPath({
    waypoints: [[0, 0], [0, -30]],
    speed: 2,
    seconds: 8,
    groundY: 10.5,
    intrinsics: INTRINSICS,
  });
  assert.ok(cameras.every((c) => c.extrinsics.position[1] === 12));
});

test("the path opens on the first waypoint, with Atlas's camera shape, intrinsics and rub coordinates", () => {
  const cameras = buildCameraPath({ waypoints: [[1, 2], [1, -30]], speed: 2, seconds: 8, intrinsics: INTRINSICS });
  const first = cameras[0];
  assert.deepEqual(first.extrinsics.position, [1, 1.5, 2]);
  assert.equal(first.extrinsics.coordinateSystem, "rub");
  assert.deepEqual(first.intrinsics, INTRINSICS);
  close(first.extrinsics.quaternion.reduce((s, v) => s + v * v, 0), 1, 1e-9);
});

test("pitch is held: the camera keeps the posed tilt the whole way", () => {
  const cameras = buildCameraPath({
    waypoints: [[0, 0], [0, -10], [-6, -20]],
    speed: 2,
    seconds: 8,
    pitch: -0.1,
    intrinsics: INTRINSICS,
  });
  cameras.forEach((c) => close(yawPitchOf(c.extrinsics.quaternion).pitch, -0.1, 1e-9));
});

test("gentle look-ahead: the heading starts turning before the bend and never jumps more than 1.5 degrees a frame", () => {
  const waypoints: [number, number][] = [[0, 0], [0, -12], [-12, -12]];
  const cameras = buildCameraPath({ waypoints, speed: 2, seconds: 10, lookAhead: 4, intrinsics: INTRINSICS });
  const yaws = cameras.map((c) => yawPitchOf(c.extrinsics.quaternion).yaw);
  close(yaws[0], 0, 0.02);
  // The bend is at 12 m, frame 144 at 2 m/s; look-ahead turns the head a couple of metres early.
  const turnStarts = yaws.findIndex((yaw) => yaw > 2 * DEG);
  assert.ok(turnStarts > 0 && turnStarts < 144, `turn starts at frame ${turnStarts}`);
  for (let i = 1; i < yaws.length; i += 1) assert.ok(Math.abs(yaws[i] - yaws[i - 1]) < 1.5 * DEG, `jump at frame ${i}`);
  assert.ok(yaws.at(-1)! > 60 * DEG, "it ends facing the new direction (left, +yaw)");
});

test("the camera faces along the path: forward points the way the next frame moves", () => {
  const cameras = buildCameraPath({ waypoints: [[0, 0], [5, -30]], speed: 2, seconds: 8, intrinsics: INTRINSICS });
  const [fx, , fz] = forwardOf(cameras[50].extrinsics.quaternion);
  const [ax, , az] = cameras[50].extrinsics.position;
  const [bx, , bz] = cameras[51].extrinsics.position;
  const move = Math.hypot(bx - ax, bz - az);
  close((fx * (bx - ax) + fz * (bz - az)) / (Math.hypot(fx, fz) * move), 1, 1e-3);
});

test("pathLength measures the smoothed route", () => {
  close(pathLength([[0, 0], [0, -10]]), 10, 1e-9);
  close(pathLength([[0, 0], [3, -4], [3, -10]]), 11, 0.5);
});

test("negative: a route shorter than the clip, a stopped camera or a single waypoint is refused", () => {
  const base = { speed: 2, seconds: 9, intrinsics: INTRINSICS };
  assert.throws(() => buildCameraPath({ ...base, waypoints: [[0, 0], [0, -5]] }), /shorter than/);
  assert.throws(() => buildCameraPath({ ...base, speed: 0, waypoints: [[0, 0], [0, -30]] }), /speed/);
  assert.throws(() => buildCameraPath({ ...base, waypoints: [[0, 0]] }), /two waypoints/);
});

test("the 5 fixed eval frames sit at 10, 30, 50, 70 and 90% of the clip", () => {
  assert.deepEqual(EVAL_FRACTIONS, [0.1, 0.3, 0.5, 0.7, 0.9]);
  for (const count of [192, 216, 240]) {
    const indices = evalFrameIndices(count);
    assert.equal(indices.length, 5);
    indices.forEach((index, i) => {
      assert.ok(Number.isInteger(index) && index >= 0 && index < count);
      assert.ok(Math.abs(index / (count - 1) - EVAL_FRACTIONS[i]) <= 0.5 / (count - 1) + 1e-12);
      if (i > 0) assert.ok(index > indices[i - 1]);
    });
  }
  assert.deepEqual(evalFrameIndices(216), [22, 65, 108, 151, 194]);
});
