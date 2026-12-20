/* 进度几何单源：M3E 官方源码逐行照抄的密集版（github.com/matraic/m3e packages/web/src/progress-indicator）。
 * WavyAmplitude 形变追踪 / cubicEasing 二分反解 / 线形波形路径 / 圆环弧几何 /
 * 圆角星 morph（createCircularWavyGeometry）/ 不定态运动（CircularWavyMotion）。 */

interface Point {
  x: number;
  y: number;
}
type Curve = [Point, Point, Point, Point];
interface Circle {
  cx: number;
  cy: number;
  r: number;
  padding: number;
}
export interface WavePath {
  path: string;
  viewBox: string;
  height: number;
}
interface ArcResult {
  path: string;
  viewBox: string;
}
interface WavyGeometry {
  star: Curve[];
  circle: Curve[];
  maxDeformation: number;
}

export const wavyProgress = (value: number, max: number) =>
  max > 0 ? Math.max(0, Math.min(value / max, 1)) : 0;
export const wavyAmplitudeTarget = (
  progress: number,
  amplitude: number,
  indeterminate: boolean,
) =>
  indeterminate || (progress > 0.1 && progress < 0.95)
    ? Math.max(0, amplitude)
    : 0;

/* cubicEasing 逐行：二分反解曲线 x，再求 y（时间不是曲线参数）。 */
export function cubicEasing(
  progress: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): number {
  if (progress <= 0 || progress >= 1) return progress;
  let low = 0,
    high = 1;
  for (let i = 0; i < 20; i++) {
    const t = (low + high) / 2;
    const x =
      3 * (1 - t) * (1 - t) * t * x1 + 3 * (1 - t) * t * t * x2 + t * t * t;
    if (x < progress) low = t;
    else high = t;
  }
  const t = (low + high) / 2;
  return 3 * (1 - t) * (1 - t) * t * y1 + 3 * (1 - t) * t * t * y2 + t * t * t;
}

/* WavyAmplitude 类逐行：retarget 从当前采样值重启（官方 500ms 形变）。 */
export class WavyAmplitude {
  value: number | undefined;
  private _target = 0;
  private _from = 0;
  private _start: number | undefined;

  get animating() {
    return this._start !== undefined;
  }

  setTarget(target: number, time: number) {
    if (this.value === undefined) this.value = this._target = target;
    else if (target !== this._target) {
      this.sample(time);
      this._from = this.value;
      this._target = target;
      this._start = time;
    }
  }

  sample(time: number): boolean {
    if (this._start === undefined) return false;
    const previous = this.value;
    const progress = Math.max(0, Math.min(1, (time - this._start) / 0.5));
    const eased =
      this._target > this._from
        ? cubicEasing(progress, 0.2, 0, 0, 1)
        : cubicEasing(progress, 0.3, 0, 0.8, 0.15);
    this.value = this._from + (this._target - this._from) * eased;
    if (progress === 1) {
      this.value = this._target;
      this._start = undefined;
    }
    return this.value !== previous;
  }

  reset() {
    this.value = undefined;
    this._start = undefined;
  }
}

/* LinearWavyGeometry.ts 逐行：半波长 Q 二次贝塞尔，控制点跨中线。 */
export function linearWavyPath({
  width,
  strokeWidth,
  configuredAmplitude,
  amplitude,
  wavelength,
  phase = 0,
}: {
  width: number;
  strokeWidth: number;
  configuredAmplitude: number;
  amplitude: number;
  wavelength: number;
  phase?: number;
}): WavePath {
  const extent = Math.max(configuredAmplitude, amplitude);
  const y = extent + strokeWidth / 2;
  const path = [`M 0,${y}`];
  const step = wavelength / 2;
  let x = 0;
  if (amplitude === 0) path.push(`H ${width}`);
  else
    while (x <= width) {
      const endX = x + step;
      path.push(
        `Q ${x + step / 2},${y + amplitude * Math.sin((2 * Math.PI * (x + step / 2)) / wavelength + phase)} ${endX},${y + amplitude * Math.sin((2 * Math.PI * endX) / wavelength + phase)}`,
      );
      x += step;
    }
  const height = strokeWidth + extent * 2;
  return { path: path.join(" "), viewBox: `0 0 ${width} ${height}`, height };
}

/* CircularProgressGeometry.ts 逐行。 */
export function createCircularProgressCircle(
  diameter: number,
  strokeWidth: number,
  variant: string,
  padding: number,
): Circle {
  if (variant === "wavy")
    return {
      cx: diameter / 2,
      cy: diameter / 2,
      r: Math.max(0, (diameter - strokeWidth) / 2),
      padding: 0,
    };
  padding += strokeWidth / 2;
  return {
    cx: diameter / 2 + padding,
    cy: diameter / 2 + padding,
    r: diameter / 2,
    padding,
  };
}

export const circularProgressSizeToDegrees = (size: number, radius: number) =>
  radius > 0 ? size * (360 / (2 * Math.PI * radius)) : 0;

export function circularProgressArc(
  diameter: number,
  strokeWidth: number,
  variant: string,
  {
    startAngle = 0,
    endAngle = 360,
    gap = 0,
    padding = 0,
  }: { startAngle?: number; endAngle?: number; gap?: number; padding?: number },
): ArcResult {
  if (diameter === 0 || strokeWidth === 0)
    return { path: "", viewBox: "0 0 0 0" };
  const circle = createCircularProgressCircle(
    diameter,
    strokeWidth,
    variant,
    padding,
  );
  if (gap > 0) {
    startAngle += circularProgressSizeToDegrees(gap, circle.r);
    endAngle -= circularProgressSizeToDegrees(gap, circle.r);
  }
  if (variant === "wavy" && endAngle <= startAngle)
    return { path: "", viewBox: `0 0 ${diameter} ${diameter}` };
  if (endAngle - startAngle >= 360) endAngle = startAngle + 359.999;
  const pt = (deg: number) => {
    const rad = ((deg - 90) * Math.PI) / 180;
    return {
      x: circle.cx + circle.r * Math.cos(rad),
      y: circle.cy + circle.r * Math.sin(rad),
    };
  };
  const start = pt(endAngle),
    end = pt(startAngle);
  const path = `M ${start.x} ${start.y} A ${circle.r} ${circle.r} 0 ${endAngle - startAngle <= 180 ? "0" : "1"} 0 ${end.x} ${end.y}`;
  return {
    path,
    viewBox: `0 0 ${diameter + circle.padding * 2} ${diameter + circle.padding * 2}`,
  };
}

/* CircularWavyGeometry.ts 逐行：圆与圆角星同构三次贝塞尔对，控制点插值 morph。 */
const interpolatePoint = (a: Point, b: Point, fraction: number): Point => ({
  x: a.x + (b.x - a.x) * fraction,
  y: a.y + (b.y - a.y) * fraction,
});
const cross = (a: Point, b: Point) => a.x * b.y - a.y * b.x;

function arcCubic(
  center: Point,
  radius: number,
  start: number,
  sweep: number,
): Curve {
  const end = start + sweep;
  const handle = (4 / 3) * Math.tan(sweep / 4) * radius;
  const a = {
    x: center.x + radius * Math.cos(start),
    y: center.y + radius * Math.sin(start),
  };
  const b = {
    x: center.x + radius * Math.cos(end),
    y: center.y + radius * Math.sin(end),
  };
  return [
    a,
    { x: a.x - handle * Math.sin(start), y: a.y + handle * Math.cos(start) },
    { x: b.x + handle * Math.sin(end), y: b.y - handle * Math.cos(end) },
    b,
  ];
}

export const circularWavyWaveCount = (
  diameter: number,
  strokeWidth: number,
  wavelength: number,
) => {
  const circumference = Math.PI * Math.max(0, diameter - strokeWidth);
  return wavelength > 0
    ? Math.min(256, Math.max(5, Math.round(circumference / wavelength)))
    : 5;
};

export function createCircularWavyGeometry(waves: number): WavyGeometry {
  const vertices: Point[] = Array.from({ length: waves * 2 }, (_, i) => {
    const angle = -Math.PI / 2 + (i * Math.PI) / waves;
    const radius = i % 2 === 0 ? 1 : 0.75;
    return { x: radius * Math.cos(angle), y: radius * Math.sin(angle) };
  });
  const corners = vertices.map((vertex, i) => {
    const previous = vertices[(i + vertices.length - 1) % vertices.length];
    const next = vertices[(i + 1) % vertices.length];
    const length = Math.hypot(previous.x - vertex.x, previous.y - vertex.y);
    const u = {
      x: (previous.x - vertex.x) / length,
      y: (previous.y - vertex.y) / length,
    };
    const v = {
      x: (next.x - vertex.x) / length,
      y: (next.y - vertex.y) / length,
    };
    const halfAngle =
      Math.acos(Math.max(-1, Math.min(1, u.x * v.x + u.y * v.y))) / 2;
    return {
      vertex,
      u,
      v,
      length,
      halfAngle,
      cut: (i % 2 === 0 ? 0.35 : 0.5) / Math.tan(halfAngle),
      extra: 0,
    };
  });
  const fit = Math.min(
    1,
    ...corners.map(
      (c, i) => c.length / (c.cut + corners[(i + 1) % corners.length].cut),
    ),
  );
  corners.forEach((c, i) => {
    c.cut *= fit;
    c.extra = i % 2 === 0 ? c.cut * 0.4 : 0;
  });
  const smoothingFit = Math.min(
    1,
    ...corners.map((c, i) => {
      const next = corners[(i + 1) % corners.length];
      return c.extra + next.extra > 0
        ? Math.max(0, c.length - c.cut - next.cut) / (c.extra + next.extra)
        : 1;
    }),
  );
  corners.forEach((c) => (c.extra *= smoothingFit));

  const curves: Curve[] = [];
  let firstPeak = 0;
  corners.forEach(({ vertex, u, v, cut, extra, halfAngle }, i) => {
    const radius = cut * Math.tan(halfAngle);
    const centerDistance = cut / (1 + u.x * v.x + u.y * v.y);
    const center = {
      x: vertex.x + (u.x + v.x) * centerDistance,
      y: vertex.y + (u.y + v.y) * centerDistance,
    };
    const start = { x: vertex.x + u.x * cut, y: vertex.y + u.y * cut };
    const direction = Math.sign(v.x * u.y - v.y * u.x);
    const turn = direction * (Math.PI - halfAngle * 2);
    const angle = Math.atan2(start.y - center.y, start.x - center.x);
    const inset = (turn * extra) / (2 * (cut + extra));
    const segments =
      2 * Math.max(1, Math.ceil(Math.abs(turn - 2 * inset) / (Math.PI / 2)));
    const rounded = Array.from({ length: segments }, (_, j) =>
      arcCubic(
        center,
        radius,
        angle + inset + ((turn - 2 * inset) * j) / segments,
        (turn - 2 * inset) / segments,
      ),
    );
    const entry = {
      x: vertex.x + u.x * (cut + extra),
      y: vertex.y + u.y * (cut + extra),
    };
    const exit = {
      x: vertex.x + v.x * (cut + extra),
      y: vertex.y + v.y * (cut + extra),
    };
    if (curves.length > 0) {
      const previous = curves[curves.length - 1][3];
      if (Math.hypot(entry.x - previous.x, entry.y - previous.y) > 1e-9)
        curves.push([
          previous,
          interpolatePoint(previous, entry, 1 / 3),
          interpolatePoint(previous, entry, 2 / 3),
          entry,
        ]);
    }
    if (extra > 1e-9) {
      const end = rounded[0][0];
      const tangentAngle = angle + inset;
      const handle = Math.hypot(end.x - entry.x, end.y - entry.y) / 3;
      curves.push([
        entry,
        { x: entry.x - u.x * handle, y: entry.y - u.y * handle },
        {
          x: end.x + direction * Math.sin(tangentAngle) * handle,
          y: end.y - direction * Math.cos(tangentAngle) * handle,
        },
        end,
      ]);
    }
    if (i === 0) firstPeak = curves.length + segments / 2;
    curves.push(...rounded);
    if (extra > 1e-9) {
      const start2 = rounded[rounded.length - 1][3];
      const tangentAngle = angle + turn - inset;
      const handle = Math.hypot(exit.x - start2.x, exit.y - start2.y) / 3;
      curves.push([
        start2,
        {
          x: start2.x - direction * Math.sin(tangentAngle) * handle,
          y: start2.y + direction * Math.cos(tangentAngle) * handle,
        },
        { x: exit.x - v.x * handle, y: exit.y - v.y * handle },
        exit,
      ]);
    }
  });
  const end = curves[curves.length - 1][3],
    start = curves[0][0];
  if (Math.hypot(end.x - start.x, end.y - start.y) > 1e-9)
    curves.push([
      end,
      interpolatePoint(end, start, 1 / 3),
      interpolatePoint(end, start, 2 / 3),
      start,
    ]);

  const ordered = [...curves.slice(firstPeak), ...curves.slice(0, firstPeak)];
  const outerRadius = Math.hypot(ordered[0][0].x, ordered[0][0].y);
  const star: Curve[] = ordered.map(
    (curve) =>
      curve.map((p) => ({
        x: p.x / outerRadius,
        y: p.y / outerRadius,
      })) as Curve,
  );
  const circle = star.map((curve) => {
    const startAngle = Math.atan2(curve[0].y, curve[0].x);
    return arcCubic(
      { x: 0, y: 0 },
      1,
      startAngle,
      (Math.atan2(curve[3].y, curve[3].x) - startAngle + 2 * Math.PI) %
        (2 * Math.PI),
    );
  });
  const innerRadius = Math.min(
    ...star.flatMap((c) => [
      Math.hypot(c[0].x, c[0].y),
      Math.hypot(c[3].x, c[3].y),
    ]),
  );
  let maxDeformation = 1 / (1 - innerRadius);
  star.forEach((curve, i) => {
    for (let j = 0; j < 3; j++) {
      const p = circle[i][j],
        q = circle[i][j + 1];
      const dp = { x: curve[j].x - p.x, y: curve[j].y - p.y };
      const dq = { x: curve[j + 1].x - q.x, y: curve[j + 1].y - q.y };
      const a = cross(dp, dq),
        b = cross(dp, q) + cross(p, dq),
        c = cross(p, q);
      const disc = b * b - 4 * a * c;
      const roots =
        Math.abs(a) < 1e-12
          ? b < 0
            ? [-c / b]
            : []
          : disc >= 0
            ? [
                (-b - Math.sqrt(disc)) / (2 * a),
                (-b + Math.sqrt(disc)) / (2 * a),
              ]
            : [];
      for (const root of roots)
        if (root > 1) maxDeformation = Math.min(maxDeformation, root);
    }
  });
  return { star, circle, maxDeformation };
}

export function circularWavyPath(
  geometry: WavyGeometry,
  radius: number,
  center: number,
  deformation: number,
): string {
  const fraction = Math.max(0, Math.min(deformation, geometry.maxDeformation));
  const curves = geometry.star.map((curve, i) =>
    curve.map((p, j) => {
      const point = interpolatePoint(geometry.circle[i][j], p, fraction);
      return { x: center + point.x * radius, y: center + point.y * radius };
    }),
  );
  return (
    `M ${curves[0][0].x},${curves[0][0].y} ` +
    curves
      .map(
        (c) => `C ${c[1].x},${c[1].y} ${c[2].x},${c[2].y} ${c[3].x},${c[3].y}`,
      )
      .join(" ") +
    " Z"
  );
}

/* CircularWavyMotion.ts 逐行：6s 不定态周期——sweep 36°↔313.2° 涨落，
 * rotation 每 1.5s 突进 90°，waveRotation/dashOffset 同相补偿。 */
export function circularWavyMotion(elapsed: number, waveCount: number) {
  const cycle = elapsed % 6;
  const sweep =
    cycle < 3
      ? 36 + 277.2 * (cycle / 3)
      : 313.2 - 277.2 * cubicEasing((cycle - 3) / 3, 0.2, 0, 0, 1);
  const quarter = Math.floor(cycle / 1.5);
  const rotation =
    (cycle / 6) * 1080 + (quarter + Math.min((cycle % 1.5) / 0.3, 1)) * 90;
  const waveOffset = (elapsed / waveCount) % 1;
  const progress = sweep / 3.6;
  return {
    sweep,
    rotation,
    waveRotation: -waveOffset * 360,
    dashOffset: -waveOffset * 100,
    dashArray: `${progress} ${100 - progress}`,
  };
}
