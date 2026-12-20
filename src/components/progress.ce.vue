<!-- 进度指示器：线形四模式、圆环、M3 加载指示器一个组件（main 的 progress + loading-indicator 合并）。
     mode 区分形态：determinate/indeterminate/buffer/query = 官方线形四模式；circular = 圆环；
     loading = M3 LoadingIndicator 七形旋转件（吞并 main 的 loading-indicator）。
     variant 跟 mode 走：线形/圆环是 flat/wavy；loading 模式是 contained/uncontained（默认 uncontained）。
     值语义：value/max 管确定进度；pullProgress（loading 模式）管下拉刷新逆转。
     M3E Progress Indicator 全源码照抄（github.com/matraic/m3e packages/web/src/progress-indicator）
     + LoadingIndicatorElement 全源码照抄（packages/web/src/loading-indicator）。
     来源逐文件：LinearProgressIndicatorElement.ts（645 行）/ CircularProgressIndicatorElement.ts（699 行）/
     CircularProgressGeometry.ts（119 行）/ LinearWavyGeometry.ts（70 行）/ CircularWavyGeometry.ts（267 行）/
     CircularWavyMotion.ts（57 行）/ WavyAmplitude.ts（113 行）/ ProgressElementIndicatorBase.ts（78 行）/
     LoadingIndicatorElement.ts（299 行）/ ShapePolygon.ts（七形 polygon，离线预计算进 src/utils/loading-shapes.ts）。

     官方结构：一个包、两个元素（m3e-linear-progress-indicator + m3e-circular-progress-indicator）
     加独立的 loading-indicator，共享基类（value/max/variant/role=progressbar/forced-colors）。
     KIMA 合并为一个入口：mode 属性区分五种形态；官方 linear 的四模式
     （determinate/indeterminate/buffer/query）作为 mode 值保留；
     circular 官方的 indeterminate 布尔照抄为 indeterminate 属性（loading 模式恒为不定态，布尔不参与）。

     KIMA API 适配（对官方机制的包装，不改行为）：
       mode：'determinate'（默认）| 'indeterminate' | 'buffer' | 'query' | 'circular' | 'loading'
         前四个 = 官方 linear mode 透传；'circular' = 官方 m3e-circular-progress-indicator；
        circular 自动厚度：thickness token 没显式设时按直径比例缩放（ratio token 默认 0.15、保底 1.5px）；
        circular 自动宽高：默认填满容器宽（方形由 svg 宽高撑），size 属性给显式直径；
         'loading' = 官方 m3e-loading-indicator。
       indeterminate：circular 官方布尔；linear 的 indeterminate 由 mode 表达
         （写了 indeterminate 布尔不写 mode 时按官方 indeterminate 模式渲染，显式 mode 永远优先）。
       variant：linear/circular 是 flat|wavy；loading 模式是 contained|uncontained，非法值回落各自默认。
       label → aria-label（组件不画可见标签，同文本框约定）。
       默认插槽收成一个 .content 入口：circular 是圆心数值文本（官方语义照抄），
       linear 叠在条上当数值标签（KIMA 扩展，官方 linear 无插槽）。
       showValue：circular 圆心数值开关，默认关（同 slider 的 showValue 约定）；
         开了才渲染圆心文本，字号 = 环内径的一半，跟直径自动缩放。
       值过渡：官方 updated() 把 --_value/% 一帧写完，KIMA 给 determinate 的活段与
         buffer 的两段加 inline-size 过渡（260ms 标准曲线），宿主只改 value 即平滑。
         初值不播（无旧值可插值）；连点从当前帧接上（补间不重启动画）；
         reduced-motion 由组件内的媒体查询压成 0s；indeterminate/query 类名互斥，碰不到。
         不走 scaleX：会把 4px 圆角和 wavy 的圆帽/波形一起拉扁。
       loading 动效（官方运行值）：rotate-outer 4666ms linear（外环匀速）；
         rotate-inner 4666ms cubic-bezier(0.34,0.88,0.34,1) + 七形 clip-path 关键帧
         （0/14/29/43/57/71/83/100%）；clip-path 过渡 300ms spring 采样串（官网实测运行值）。
       pull-progress 生命周期（官方逐行）：null=动画，数值=停止并逆时针旋转 -360×progress 度，
         负值钳 0，NaN/Infinity 视为停住不转；断连清 animate/pull 类。
       aria：官方 loading 把 role/valuemin/max 写在宿主（connectedCallback）；KIMA 合并组件的
         role=progressbar + aria-valuemin/max + label 统一写根 div（circular/loading 不定态不发 valuenow，
         loading 的 valuemin/max 默认 0/100 恰好就是 safeMax 默认值）。

     翻译规则（唯一允许的改写）：
       Lit css`...` → SCSS：每行样式照抄；${DesignToken.*} → KIMA token；
       :host → .kima-progress（根元素）；:state(--x) → kima-progress--x 修饰类；
       官方 --m3e-* cssprop → --kima-progress-* token（_tokens.scss progress 块）；
       官方隐藏量测探针（.stroke / .amplitude-and-wavelength / .diameter-and-stroke）
       是架构决策——JS 只能通过 DOM 探针读到 cssprop 的像素值，照抄。
       ResizeController → ResizeObserver；AnimationLoopController → rAF 自调度（静止即停）。

     官方算法（逐行照抄，非近似）：
       圆环几何（CircularProgressGeometry.ts）：
         polarToCartesian：(deg-90)° 的余弦/正弦极坐标
         circularProgressArc：gap 像素 → 度（sizeToDegrees），≥360° 收到 359.999°，
           单段 A 弧 large-arc-flag = (end-start<=180 ? 0 : 1)，sweep 0
         flat viewBox padding = amplitude 探针 + strokeWidth/2（实测 1.59375+2 → 47.1875）
         wavy 圆心半径 r=(d-sw)/2（stroke 内缩，无 padding）
         最小可见角 minDegrees = sizeToDegrees(sw*2, r)：track 段 < min 则不画
       线形 indeterminate（官方 keyframes 逐帧值，实测 2.1s 周期吻合）：
         primary: left -145.167%→-113.333%→56.333%→100%，width 8%→48%→78%→8%（0/20/60/100%）
         secondary: 同曲线相位平移（left -54.888%→-20%→60%→160%），delay 1.15s fill backwards
         wavy 变体用 transform translateX 同值（.primary 不参与 flex 排布）
       圆环 flat indeterminate 三层旋转（实测 1333ms 弧/5333ms 周）：
         .progress 线性自旋 1333×360/306 ms；.spinner 每半周期递增 135°（easing 0.4,0,0.2,1）；
         左右两个半圆 .circle 各自 expand-arc 265°↔130°（rotate 135deg/100deg 基座，右半 delay -666.5ms）
       圆环 wavy indeterminate（CircularWavyMotion.ts 逐行，6s 周期）：
         sweep 36°→313.2°线性涨，后半 313.2°→36° cubic(0.2,0,0,1) 收；
         rotation = (cycle/6)*1080 + quarter 突进 90°（1.5s 一节，0.3s 完成）；
         waveRotation/dashOffset = -(elapsed/waveCount % 1)*360/100 同相补偿
       wavy 波幅（WavyAmplitude.ts 逐行）：
         progress 0.1~0.95 之间或 indeterminate → 波幅全开，两端归零，500ms 形变
         （涨 cubic(0.2,0,0,1)；平 cubic(0.3,0,0.8,0.15)——中断从当前值重启）
         linear 波形（LinearWavyGeometry.ts）：半波长 Q 二次贝塞尔，控制点跨中线
         circular 波形（CircularWavyGeometry.ts）：圆与圆角星同构三次贝塞尔对，
           waveCount = round(π(d-sw)/λ) 夹 5..256，控制点插值 morph，maxDeformation 反折限幅
       线形 buffer：径向渐变 mask 打点，250ms 平移一个点距（thickness*2）
       loading 七形（ShapePolygon.ts 离线预计算）：clip-path polygon 串写进根元素
         --kima-loading-shape-* 变量，SCSS 只引用变量名（30KB 串不进模板/样式）。

     实测记录（官网 matraic.github.io/m3e，Edge 139，2026-11-27）：
       线形 determinate 25%：host 4px 高；primary = 25% 宽 4px 圆角（radius=厚度/2），
         轨道色 secondaryContainer，primary 色 primary，gap flex-basis 4px，stop 方块 aspect 1:1
       线形 indeterminate 逐帧（1240px 宽，176 帧 ×12ms）：
         t=0 primary left=-145.167% w=8% → t=420(20%) w=48% → t=1260(60%) left=56.333% w=78%
         → t=2100 w=8% 循环；secondary delay 1.15s 后同曲线（2.1s 周期实测吻合 keyframes）
       线形 indeterminate 定格采样（550px，currentTime 直接定位；2026-11-30 复测，两库逐位一致）：
         primary  left%  -145.16 → -129.25 → -113.33 → -70.91 → -28.50 → 13.91 → 56.33 → 67.25 → 78.16 → 89.08
                  width%   8.00 →   28.00 →   48.00 →  55.50 →  63.00 →  70.50 → 78.00 → 60.50 → 43.00 → 25.50
         secondary（delay 1.15s，前 57% 时间停在首帧边界值）left% -54.89 → … → -45.75 → -28.30 → -9.52 → 10.48
                  width%   8.00 → … →  18.47 →  38.47 →  51.93 →  59.43
         wavy 同曲线换成 mask rect 的 translateX，值一致（-145.17 → 100 / -54.89 → 160）
       线形 wavy indeterminate 尺寸（550px，Edge 实测）：host 10px = thickness 4 + 2×amplitude 3；
         wave 宽 = host 宽，viewBox `0 0 550 10`；坡长 λ = 24px（半波 12px，Q 控制点跨中线 y=2/8）；
         活动段 = 两个 mask rect 的并集，交集以外是 track 描边（inverse mask 反转）
       圆环 flat 25%：viewBox 0 0 47.1875 47.1875（d40+padding 2×3.59375），
         active d 与 polarToCartesian(r=20, gap 4px→11.4592°) 逐位一致
       圆环 flat indeterminate：progress 1.5686s/圈 linear；spinner 5.332s ease(0.4,0,0,0.2,1)；
         左半 rotate 135deg 基座 + expand-arc 265↔130°；右半 rotate 100deg delay -0.6665s
       圆环 wavy indeterminate 逐帧（70 帧）：dash 13.1→35.4（sweep 36°→313°再收回），
         svg rotation 半周 +180°（3s）吻合 quarter 突进模型；waveRotation -4.86°→-39.5° 线性
       波幅探针实测：circular amplitude 1.59375px（默认 1.6px used value）wavelength 15px；
         linear amplitude 3px wavelength 40px（indeterminate 24px）
       官方 flat 主题色映射：primary=rgb(205,192,236)、track=rgb(62,56,76)（secondaryContainer）
       loading 七形与官网运行时 clip-path 逐字节一致（2026-11 实测 soft-burst 首坐标 59.28% 10.04%）。

     调用示例：
       <kima-progress :value="downloaded" label="下载进度"></kima-progress>
       <kima-progress indeterminate label="正在连接"></kima-progress>
       <kima-progress mode="buffer" :value="10" :buffer-value="25" label="缓冲"></kima-progress>
       <kima-progress mode="circular" :value="25" label="完成度" show-value>25</kima-progress>
       <kima-progress mode="circular" indeterminate label="加载中"></kima-progress>
       <kima-progress mode="loading" label="加载中"></kima-progress>
       <kima-progress mode="loading" variant="contained" label="刷新中"></kima-progress>
       <kima-progress mode="loading" :pull-progress="turns" label="下拉刷新"></kima-progress>
 效果：
 {
   "确定": { "value": 40, "label": "下载进度" },
   "不定": { "mode": "indeterminate", "label": "正在连接" },
   "缓冲": { "mode": "buffer", "value": 10, "bufferValue": 25, "label": "缓冲" },
   "查询": { "mode": "query", "label": "正在查询" },
   "波浪": { "value": 60, "variant": "wavy", "label": "波浪进度" },
   "圆环确定": { "mode": "circular", "value": 25, "label": "完成度", "size": 40, "showValue": true, "slots": { "default": "25" } },
   "圆环小环自动厚度": { "mode": "circular", "value": 60, "label": "顶栏上下文", "size": 16, "showValue": true, "slots": { "default": "60" } },
   "圆环大环": { "mode": "circular", "value": 75, "label": "完成度", "size": 92, "showValue": true, "slots": { "default": "75" } },
   "圆环不定": { "mode": "circular", "indeterminate": true, "label": "加载中" },
   "圆环波浪": { "mode": "circular", "variant": "wavy", "indeterminate": true, "label": "加载中" },
   "加载": { "mode": "loading", "label": "加载中" },
   "加载带容器": { "mode": "loading", "variant": "contained", "label": "刷新中" }
 }
-->
<script lang="ts">
/* ============ WavyAmplitude.ts 逐行照抄（500ms 形变追踪） ============ */
interface Point { x: number; y: number; }
type Curve = [Point, Point, Point, Point];
interface Circle { cx: number; cy: number; r: number; padding: number; }
interface WavePath { path: string; viewBox: string; height: number; }
interface ArcResult { path: string; viewBox: string; }
interface WavyGeometry { star: Curve[]; circle: Curve[]; maxDeformation: number; }

function wavyProgress(value: number, max: number): number {
  return max > 0 ? Math.max(0, Math.min(value / max, 1)) : 0;
}

function wavyAmplitudeTarget(progress: number, amplitude: number, indeterminate: boolean): number {
  return indeterminate || (progress > 0.1 && progress < 0.95) ? Math.max(0, amplitude) : 0;
}

/* cubicEasing 逐行：二分反解曲线 x，再求 y（时间不是曲线参数）。 */
function cubicEasing(progress: number, x1: number, y1: number, x2: number, y2: number): number {
  if (progress <= 0 || progress >= 1) return progress;

  let low = 0;
  let high = 1;

  for (let i = 0; i < 20; i++) {
    const t = (low + high) / 2;
    const x = 3 * (1 - t) * (1 - t) * t * x1 + 3 * (1 - t) * t * t * x2 + t * t * t;

    if (x < progress) {
      low = t;
    } else {
      high = t;
    }
  }

  const t = (low + high) / 2;
  return 3 * (1 - t) * (1 - t) * t * y1 + 3 * (1 - t) * t * t * y2 + t * t * t;
}

/* WavyAmplitude 类逐行：retarget 从当前采样值重启。 */
class WavyAmplitude {
  value: number | undefined;
  _target: number;
  _from: number;
  _start: number | undefined;

  constructor() {
    this.value = undefined;
    this._target = 0;
    this._from = 0;
    this._start = undefined;
  }

  get animating(): boolean {
    return this._start !== undefined;
  }

  setTarget(target: number, time: number): void {
    if (this.value === undefined) {
      this.value = this._target = target;
    } else if (target !== this._target) {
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
      this._target > this._from ? cubicEasing(progress, 0.2, 0, 0, 1) : cubicEasing(progress, 0.3, 0, 0.8, 0.15);

    this.value = this._from + (this._target - this._from) * eased;

    if (progress === 1) {
      this.value = this._target;
      this._start = undefined;
    }

    return this.value !== previous;
  }

  reset(): void {
    this.value = undefined;
    this._start = undefined;
  }
}

/* ============ LinearWavyGeometry.ts 逐行照抄 ============ */
function linearWavyPath({ width, strokeWidth, configuredAmplitude, amplitude, wavelength, phase = 0 }: {
  width: number;
  strokeWidth: number;
  configuredAmplitude: number;
  amplitude: number;
  wavelength: number;
  phase?: number;
}): WavePath {
  const extent = Math.max(configuredAmplitude, amplitude);
  const y = extent + strokeWidth / 2;

  const path = [];
  const step = wavelength / 2;
  let x = 0;

  path.push(`M ${x},${y}`);

  if (amplitude === 0) {
    path.push(`H ${width}`);
  } else {
    while (x <= width) {
      const endX = x + step;
      const endY = y + amplitude * Math.sin((2 * Math.PI * endX) / wavelength + phase);
      const cpX = x + step / 2;
      const cpY = y + amplitude * Math.sin((2 * Math.PI * (x + step / 2)) / wavelength + phase);

      path.push(`Q ${cpX},${cpY} ${endX},${endY}`);
      x += step;
    }
  }

  const height = strokeWidth + extent * 2;
  const viewBox = `0 0 ${width} ${height}`;

  return { path: path.join(" "), viewBox, height };
}

/* ============ CircularProgressGeometry.ts 逐行照抄 ============ */
function createCircularProgressCircle(diameter: number, strokeWidth: number, variant: string, padding: number): Circle {
  if (variant === "wavy") {
    const r = Math.max(0, (diameter - strokeWidth) / 2);
    return { cx: diameter / 2, cy: diameter / 2, r, padding: 0 };
  }

  padding = padding + strokeWidth / 2;
  const r = diameter / 2;
  const cx = r + padding;
  const cy = r + padding;

  return { cx, cy, r, padding };
}

function circularProgressSizeToDegrees(size: number, radius: number): number {
  return radius > 0 ? size * (360 / (2 * Math.PI * radius)) : 0;
}

function polarToCartesian(circle: Circle, degrees: number): Point {
  const rad = (degrees - 90) * (Math.PI / 180);

  return {
    x: circle.cx + circle.r * Math.cos(rad),
    y: circle.cy + circle.r * Math.sin(rad),
  };
}

function circularProgressArc(diameter: number, strokeWidth: number, variant: string, { startAngle = 0, endAngle = 360, gap = 0, padding = 0 }: { startAngle?: number; endAngle?: number; gap?: number; padding?: number }): ArcResult {
  if (diameter === 0 || strokeWidth === 0) return { path: "", viewBox: "0 0 0 0" };

  const circle = createCircularProgressCircle(diameter, strokeWidth, variant, padding);

  if (gap > 0) {
    startAngle += circularProgressSizeToDegrees(gap, circle.r);
    endAngle -= circularProgressSizeToDegrees(gap, circle.r);
  }

  if (variant === "wavy" && endAngle <= startAngle) {
    return { path: "", viewBox: `0 0 ${diameter} ${diameter}` };
  }

  if (endAngle - startAngle >= 360) {
    endAngle = startAngle + 359.999;
  }

  const start = polarToCartesian(circle, endAngle);
  const end = polarToCartesian(circle, startAngle);
  const path = `M ${start.x} ${start.y} A ${circle.r} ${circle.r} 0 ${endAngle - startAngle <= 180 ? "0" : "1"} 0 ${end.x} ${end.y}`;
  const viewBox = `0 0 ${diameter + circle.padding * 2} ${diameter + circle.padding * 2}`;

  return { path, viewBox };
}

/* ============ CircularWavyGeometry.ts 逐行照抄（圆角星 morph 几何） ============ */
function interpolatePoint(a: Point, b: Point, fraction: number): Point {
  return { x: a.x + (b.x - a.x) * fraction, y: a.y + (b.y - a.y) * fraction };
}

function cross(a: Point, b: Point): number {
  return a.x * b.y - a.y * b.x;
}

function arcCubic(center: Point, radius: number, start: number, sweep: number): Curve {
  const end = start + sweep;
  const handle = (4 / 3) * Math.tan(sweep / 4) * radius;
  const a = { x: center.x + radius * Math.cos(start), y: center.y + radius * Math.sin(start) };
  const b = { x: center.x + radius * Math.cos(end), y: center.y + radius * Math.sin(end) };

  return [
    a,
    { x: a.x - handle * Math.sin(start), y: a.y + handle * Math.cos(start) },
    { x: b.x + handle * Math.sin(end), y: b.y - handle * Math.cos(end) },
    b,
  ];
}

function circularWavyWaveCount(diameter: number, strokeWidth: number, wavelength: number): number {
  const circumference = Math.PI * Math.max(0, diameter - strokeWidth);

  return wavelength > 0 ? Math.min(256, Math.max(5, Math.round(circumference / wavelength))) : 5;
}

function createCircularWavyGeometry(waves: number): WavyGeometry {
  const vertices: Point[] = Array.from({ length: waves * 2 }, (_, i) => {
    const angle = -Math.PI / 2 + (i * Math.PI) / waves;
    const radius = i % 2 === 0 ? 1 : 0.75;

    return { x: radius * Math.cos(angle), y: radius * Math.sin(angle) };
  });

  const corners = vertices.map((vertex, i) => {
    const previous = vertices[(i + vertices.length - 1) % vertices.length];
    const next = vertices[(i + 1) % vertices.length];
    const length = Math.hypot(previous.x - vertex.x, previous.y - vertex.y);
    const u = { x: (previous.x - vertex.x) / length, y: (previous.y - vertex.y) / length };
    const v = { x: (next.x - vertex.x) / length, y: (next.y - vertex.y) / length };
    const halfAngle = Math.acos(Math.max(-1, Math.min(1, u.x * v.x + u.y * v.y))) / 2;
    const cut = (i % 2 === 0 ? 0.35 : 0.5) / Math.tan(halfAngle);

    return { vertex, u, v, length, halfAngle, cut, extra: 0 };
  });

  const fit = Math.min(
    1,
    ...corners.map((corner, i) => corner.length / (corner.cut + corners[(i + 1) % corners.length].cut)),
  );
  corners.forEach((corner, i) => {
    corner.cut *= fit;
    corner.extra = i % 2 === 0 ? corner.cut * 0.4 : 0;
  });

  const smoothingFit = Math.min(
    1,
    ...corners.map((corner, i) => {
      const next = corners[(i + 1) % corners.length];

      return corner.extra + next.extra > 0
        ? Math.max(0, corner.length - corner.cut - next.cut) / (corner.extra + next.extra)
        : 1;
    }),
  );

  corners.forEach((corner) => (corner.extra *= smoothingFit));

  const curves: Curve[] = [];
  let firstPeak = 0;

  corners.forEach((corner, i) => {
    const { vertex, u, v, cut, extra, halfAngle } = corner;
    const radius = cut * Math.tan(halfAngle);
    const centerDistance = cut / (1 + u.x * v.x + u.y * v.y);
    const center = { x: vertex.x + (u.x + v.x) * centerDistance, y: vertex.y + (u.y + v.y) * centerDistance };

    const start = { x: vertex.x + u.x * cut, y: vertex.y + u.y * cut };
    const direction = Math.sign(v.x * u.y - v.y * u.x);
    const turn = direction * (Math.PI - halfAngle * 2);
    const angle = Math.atan2(start.y - center.y, start.x - center.x);
    const inset = (turn * extra) / (2 * (cut + extra));
    const segments = 2 * Math.max(1, Math.ceil(Math.abs(turn - 2 * inset) / (Math.PI / 2)));
    const rounded = Array.from({ length: segments }, (_, j) =>
      arcCubic(center, radius, angle + inset + ((turn - 2 * inset) * j) / segments, (turn - 2 * inset) / segments),
    );

    const entry = { x: vertex.x + u.x * (cut + extra), y: vertex.y + u.y * (cut + extra) };
    const exit = { x: vertex.x + v.x * (cut + extra), y: vertex.y + v.y * (cut + extra) };

    if (curves.length > 0) {
      const previous = curves[curves.length - 1][3];

      if (Math.hypot(entry.x - previous.x, entry.y - previous.y) > 1e-9) {
        curves.push([
          previous,
          interpolatePoint(previous, entry, 1 / 3),
          interpolatePoint(previous, entry, 2 / 3),
          entry,
        ]);
      }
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
        { x: start2.x - direction * Math.sin(tangentAngle) * handle, y: start2.y + direction * Math.cos(tangentAngle) * handle },
        { x: exit.x - v.x * handle, y: exit.y - v.y * handle },
        exit,
      ]);
    }
  });

  const end = curves[curves.length - 1][3];
  const start = curves[0][0];

  if (Math.hypot(end.x - start.x, end.y - start.y) > 1e-9) {
    curves.push([end, interpolatePoint(end, start, 1 / 3), interpolatePoint(end, start, 2 / 3), start]);
  }

  const ordered = [...curves.slice(firstPeak), ...curves.slice(0, firstPeak)];
  const outerRadius = Math.hypot(ordered[0][0].x, ordered[0][0].y);
  const normalize = (p: Point) => ({ x: p.x / outerRadius, y: p.y / outerRadius });
  const star: Curve[] = ordered.map((curve) => [
    normalize(curve[0]),
    normalize(curve[1]),
    normalize(curve[2]),
    normalize(curve[3]),
  ]);

  const circle = star.map((curve) => {
    const startAngle = Math.atan2(curve[0].y, curve[0].x);
    const endAngle = Math.atan2(curve[3].y, curve[3].x);
    const sweep = (endAngle - startAngle + 2 * Math.PI) % (2 * Math.PI);

    return arcCubic({ x: 0, y: 0 }, 1, startAngle, sweep);
  });

  const innerRadius = Math.min(
    ...star.flatMap((curve) => [Math.hypot(curve[0].x, curve[0].y), Math.hypot(curve[3].x, curve[3].y)]),
  );
  let maxDeformation = 1 / (1 - innerRadius);

  star.forEach((curve, i) => {
    for (let j = 0; j < 3; j++) {
      const p = circle[i][j];
      const q = circle[i][j + 1];
      const dp = { x: curve[j].x - p.x, y: curve[j].y - p.y };
      const dq = { x: curve[j + 1].x - q.x, y: curve[j + 1].y - q.y };
      const a = cross(dp, dq);
      const b = cross(dp, q) + cross(p, dq);
      const c = cross(p, q);
      const discriminant = b * b - 4 * a * c;
      let roots: number[] = [];

      if (Math.abs(a) < 1e-12) {
        if (b < 0) roots = [-c / b];
      } else if (discriminant >= 0) {
        roots = [(-b - Math.sqrt(discriminant)) / (2 * a), (-b + Math.sqrt(discriminant)) / (2 * a)];
      }

      for (const root of roots) {
        if (root > 1) maxDeformation = Math.min(maxDeformation, root);
      }
    }
  });

  return { star, circle, maxDeformation };
}

function circularWavyPath(geometry: WavyGeometry, radius: number, center: number, deformation: number): string {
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
      .map((curve) => `C ${curve[1].x},${curve[1].y} ${curve[2].x},${curve[2].y} ${curve[3].x},${curve[3].y}`)
      .join(" ") +
    " Z"
  );
}

/* ============ CircularWavyMotion.ts 逐行照抄（6s 不定态运动） ============ */
const CIRCULAR_WAVY_INDETERMINATE_DURATION = 6;

function circularWavyMotion(elapsed: number, waveCount: number) {
  const cycle = elapsed % CIRCULAR_WAVY_INDETERMINATE_DURATION;

  const minSweep = 0.1 * 360;
  const maxSweep = 0.87 * 360;
  const halfCycle = CIRCULAR_WAVY_INDETERMINATE_DURATION / 2;
  const sweep =
    cycle < halfCycle
      ? minSweep + (maxSweep - minSweep) * (cycle / halfCycle)
      : maxSweep - (maxSweep - minSweep) * cubicEasing((cycle - halfCycle) / halfCycle, 0.2, 0, 0, 1);

  const quarter = Math.floor(cycle / 1.5);
  const quarterProgress = Math.min((cycle % 1.5) / 0.3, 1);
  const rotation = (cycle / CIRCULAR_WAVY_INDETERMINATE_DURATION) * 1080 + (quarter + quarterProgress) * 90;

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
</script>

<script setup lang="ts">
import { computed, getCurrentInstance, nextTick, onBeforeUnmount, onMounted, ref, useAttrs, useId, watch } from "vue";
import { useNormalizedRadius } from "../utils/radius.ts";
import { loadingShapePolygons } from "../utils/loading-shapes.ts";

defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<{
  /** circular 显式直径（像素）；不传默认填满容器宽（方形由 svg 宽高撑）。 */
  size?: number;
  /** 当前值（determinate/buffer/circular 都看它）。 */
  value?: number;
  /** 最大值。 */
  max?: number;
  /** 指示器形态：线形四模式透传官方；circular = 圆环；loading = M3 七形加载件。 */
  mode?: "determinate" | "indeterminate" | "buffer" | "query" | "circular" | "loading";
  /** 圆环不定态布尔（linear 的 indeterminate 由 mode 表达；不写 mode 时此布尔等价 mode="indeterminate"）。 */
  indeterminate?: boolean;
  /** buffer 模式的缓冲值。 */
  bufferValue?: number;
  /** 样式变体：线形/圆环是 flat/wavy；loading 模式是 contained/uncontained。 */
  variant?: "flat" | "wavy" | "contained" | "uncontained";
  /** loading 模式的下拉刷新进度（圈数）：null = 无手势动画，数值 = 停转并逆时针旋转。 */
  pullProgress?: number | null;
  /** 可访问名（组件不画可见标签）。 */
  label?: string;
  /** circular 圆心数值开关：默认关（插槽文字不渲染）；开了才画圆心文本，字号随直径缩放。 */
  showValue?: boolean;
  /** 感知圆角：作用在线形轨道（圆环弧度由 SVG stroke 决定）与 loading 承载容器上；不传时保持原值。 */
  radius?: string | number | null;
}>(), {
  value: 0,
  max: 100,
  mode: undefined,
  indeterminate: false,
  bufferValue: 0,
  variant: "flat",
  pullProgress: null,
  label: "",
  showValue: false,
  radius: null,
});

const attrs = useAttrs();
const isCustomElement = Boolean((getCurrentInstance() as unknown as { ce?: boolean } | null)?.ce);
const forwardedAttrs = computed(() => (isCustomElement ? { ...attrs, id: undefined } : attrs));
const ariaLabel = computed(() => (attrs["aria-label"] as string | undefined) || props.label || undefined);

/* 官方 #maskId：每实例唯一（line wavy 的 SVG mask 引用）。 */
const baseId = `kima-progress-${useId()}`;

/* 官方 variant / mode 状态机：非法值回落官方默认。
 * loading 模式的 variant 域是 contained/uncontained（官方 LoadingIndicatorVariant.ts），
 * 其余模式是 flat/wavy（官方 ProgressIndicatorVariant.ts）——同名属性按 mode 分域，官方如此。 */
const isLoadingVariant = (v: string) => v === "contained" || v === "uncontained";
const isFlatVariant = (v: string) => v === "flat" || v === "wavy";

const isCircular = computed(() => props.mode === "circular");

/* 根 style：归一圆角 + circular 显式直径（size 属性写进直径 token，覆盖填满默认）。 */
const rootStyle = computed(() => ({
  ...radiusStyle.value,
  ...(isCircular.value && props.size
    ? {
        "--kima-progress-circular-flat-diameter": `${props.size}px`,
        "--kima-progress-circular-wavy-diameter": `${props.size}px`,
      }
    : {}),
  /* 圆心数值字号的基准：内径 = 直径 - 2×厚度（厚度自动或宿主定厚都算进来）。
   * measured 是响应式 ref，computed 求值时（渲染期）已有值。 */
  ...(isCircular.value && measured.value.diameter > 0
    ? {
        "--_circular-inner": `${Math.max(0, measured.value.diameter - measured.value.strokeWidth * 2)}px`,
      }
    : {}),
}));
const isLoading = computed(() => props.mode === "loading");
const variant = computed(() =>
  isLoading.value
    ? isLoadingVariant(props.variant) ? props.variant : "uncontained"
    : isFlatVariant(props.variant) ? props.variant : "flat",
);
/* 官方语义（LinearProgressIndicatorElement.ts 只有 mode，indeterminate 布尔是
 * circular 独有属性）：linear 的 indeterminate/query 都是官方 mode 值。
 * KIMA 的 indeterminate 布尔在 linear 下是 mode="indeterminate" 的等价糖；显式 mode 优先。
 * circular/loading 不走 linearMode（模板类名分支另行处理）。 */
const linearMode = computed(() => {
  const mode = props.mode;
  if (mode === "determinate" || mode === "indeterminate" || mode === "buffer" || mode === "query") return mode;
  if (mode === "circular" || mode === "loading") return "determinate";
  /* 未写 mode：官方默认 determinate；KIMA indeterminate 布尔糖 = mode="indeterminate"。 */
  return props.indeterminate ? "indeterminate" : "determinate";
});
/* loading 恒为不定态（pull-progress 只是停转，不是确定进度）。 */
const indeterminate = computed(() =>
  isLoading.value
    ? true
    : isCircular.value
      ? props.indeterminate
      : linearMode.value === "indeterminate" || linearMode.value === "query",
);

const safeMax = computed(() => (Number.isFinite(props.max) && props.max > 0 ? props.max : 100));
const clampedValue = computed(() => Math.max(0, Math.min(props.value, safeMax.value)));
const safeBufferValue = computed(() => Math.max(0, Math.min(props.bufferValue, safeMax.value)));
const wavyProgressValue = computed(() => wavyProgress(clampedValue.value, safeMax.value));

/* ============ 量测缓存（官方私有字段 + ResizeController） ============
 * 官方探针是架构决策：cssprop 只能通过 DOM 布局读像素。 */
const root = ref<HTMLElement | null>(null);
const { radiusAttrs, radiusStyle } = useNormalizedRadius(root, () => props.radius);
/* loading 的承载容器（全圆）单独挂一套归一圆角数据：造型件不同，测量基准也不同。 */
const containerRef = ref<HTMLElement | null>(null);
const { radiusAttrs: loadingRadiusAttrs, radiusStyle: loadingRadiusStyle } = useNormalizedRadius(containerRef, () => props.radius);
const amplitudeProbe = ref<HTMLElement | null>(null);
const strokeProbe = ref<HTMLElement | null>(null);
const diameterProbe = ref<HTMLElement | null>(null);

const measured = ref({ width: 0, strokeWidth: 0, amplitude: 0, wavelength: 0, diameter: 0 });
let resizeObserver: ResizeObserver | null = null;

const wavyAmplitude = new WavyAmplitude();
let spinnerStart: number | undefined;
let rafId = 0;

/* prefers-reduced-motion：rAF 帧机不在 CSS 媒体查询的管辖内，必须自己停。
 * 静止态保留一个 36% 宽的可见段（CSS 侧同步兜底），波形/波幅不消失。 */
const prefersReducedMotion = ref(false);
let motionQuery: MediaQueryList | null = null;

/* ============ 圆环 wavy 不定态：AnimationLoopController 逐行等价 ============ */
const spinnerNodes = {
  svg: null as SVGSVGElement | null,
  active: null as SVGPathElement | null,
  track: null as SVGPathElement | null,
};

/* #syncWavyAnimation 逐行：重绑节点 + 重置相位。 */
function bindSpinnerNodes() {
  spinnerStart = undefined;
  spinnerNodes.svg = null;
  spinnerNodes.active = null;
  spinnerNodes.track = null;

  if (!(isCircular.value && variant.value === "wavy" && indeterminate.value)) return;
  const el = root.value;
  if (!el) return;
  spinnerNodes.svg = el.querySelector<SVGSVGElement>(".progress > svg");
  spinnerNodes.active = el.querySelector<SVGPathElement>(".spinner.active-track");
  spinnerNodes.track = el.querySelector<SVGPathElement>(".spinner.track");
}

/* #updateDiameterAndStroke / #updateAmplitudeAndWavelength / #updateStroke 逐行。
 * 注意官方两套读法：linear 探针用 clientWidth/Height（整数即够）；
 * circular 全部用 getComputedStyle parseFloat（CircularProgressIndicatorElement.ts
 * 555-586 逐行——1.6px 波幅的 used value 1.59375 必须保小数，clientWidth 会取整）。 */
function readProbes() {
  const el = root.value;
  if (!el) return;
  const next = { ...measured.value };

  const stroke = strokeProbe.value;
  if (stroke) {
    next.strokeWidth = stroke.clientHeight;
    next.width = Math.round(stroke.getBoundingClientRect().width);
  }
  const aw = amplitudeProbe.value;
  if (aw) {
    if (isCircular.value) {
      const style = getComputedStyle(aw);
      const amplitude = parseFloat(style.width);
      const wavelength = parseFloat(style.height);

      if (Number.isFinite(amplitude)) next.amplitude = amplitude;
      if (Number.isFinite(wavelength)) next.wavelength = wavelength;
    } else {
      next.amplitude = aw.clientHeight;
      next.wavelength = aw.clientWidth;
    }
  }
  const ds = diameterProbe.value;
  if (ds) {
    if (variant.value === "wavy") {
      const style = getComputedStyle(ds);
      const diameter = parseFloat(style.width);
      const strokeWidth = parseFloat(style.height);

      if (Number.isFinite(diameter)) next.diameter = diameter;
      if (Number.isFinite(strokeWidth)) next.strokeWidth = strokeWidth;
    } else {
      /* flat 官方走 clientWidth/Height（567-570 行的 else 分支）。 */
      next.diameter = ds.clientWidth;
      next.strokeWidth = ds.clientHeight;
    }
  }

  /* 自动厚度（#34）：thickness token 没显式设时按直径比例缩放
   * （--kima-progress-circular-thickness-ratio，默认 0.15，保底 1.5px、封顶半直径）；
   * 显式 thickness token 仍优先。 */
  if (isCircular.value && next.diameter > 0 && root.value) {
    const styles = getComputedStyle(root.value);
    if (!styles.getPropertyValue("--kima-progress-circular-thickness").trim()) {
      const ratio = Number.parseFloat(styles.getPropertyValue("--kima-progress-circular-thickness-ratio")) || 0.15;
      next.strokeWidth = Math.min(Math.max(1.5, next.diameter * ratio), next.diameter / 2);
    }
  }

  measured.value = next;
}

/* #getTargetAmplitude 逐行。 */
function targetAmplitude() {
  return wavyAmplitudeTarget(wavyProgressValue.value, measured.value.amplitude, indeterminate.value);
}

function wavyCircleWaveCount() {
  return circularWavyWaveCount(measured.value.diameter, measured.value.strokeWidth, measured.value.wavelength);
}

/* #updateWavyIndeterminateSpinner 逐行：直接写 SVG 节点，不重渲染。
 * 官方 AnimationLoopController 回调的 t 是秒；rAF 时间戳是毫秒——在 tick 里先换算。 */
function applySpinnerFrame(time: number) {
  if (spinnerStart === undefined) spinnerStart = time;

  const motion = circularWavyMotion(time - spinnerStart, wavyCircleWaveCount());

  if (spinnerNodes.svg) spinnerNodes.svg.style.transform = `rotate(${motion.rotation}deg)`;
  if (spinnerNodes.active) {
    spinnerNodes.active.setAttribute("stroke-dasharray", motion.dashArray);
    spinnerNodes.active.setAttribute("stroke-dashoffset", `${motion.dashOffset}`);
    spinnerNodes.active.style.transform = `rotate(${motion.waveRotation}deg)`;
  }
  if (spinnerNodes.track) {
    spinnerNodes.track.setAttribute(
      "d",
      drawArc({ gap: measured.value.strokeWidth * 2, startAngle: motion.sweep }).path,
    );
  }
}

/* #updateWavyAnimation 逐行：morph 采样 + spinner 帧驱动，静止即停。
 * 单位换算：rAF t 是毫秒，WavyAmplitude / CircularWavyMotion 吃秒。 */
function tick(t: number) {
  if (prefersReducedMotion.value) {
    rafId = 0;
    return;
  }

  const time = t / 1000;
  if (wavyAmplitude.sample(time)) {
    /* 官方在每次 updated() 回写宿主波幅预留；tick 里同步做，否则 morph 期间高度不跟。 */
    reserveWavyHeight();
    measured.value = { ...measured.value };
  }

  if (isCircular.value && variant.value === "wavy" && indeterminate.value) {
    applySpinnerFrame(time);
    rafId = requestAnimationFrame(tick);
  } else if (wavyAmplitude.animating) {
    rafId = requestAnimationFrame(tick);
  } else {
    rafId = 0;
  }
}

/* 降级时 morph 直接落位（官方 500ms 过渡是动效，不是进度语义）。 */
function settleAmplitude() {
  wavyAmplitude.reset();
  wavyAmplitude.setTarget(targetAmplitude(), performance.now() / 1000);
}

/* #syncWavyAmplitude 逐行：官方把「配置波幅与采样波幅的较大者」写回宿主，
 * 免得自定义大波幅在 500ms 收平过程中宿主高度跟着塌。KIMA 宿主是根 div。 */
function reserveWavyHeight() {
  const el = root.value;
  if (!el) return;

  if (variant.value !== "wavy") {
    el.style.removeProperty("--_linear-wavy-amplitude");
    return;
  }

  const configured = measured.value.amplitude;
  const next = `${Math.max(configured, wavyAmplitude.value ?? configured)}px`;

  /* 只在真变了才写：宿主高度联动 ResizeObserver，重复写会自己叫醒自己。 */
  if (el.style.getPropertyValue("--_linear-wavy-amplitude") === next) return;
  el.style.setProperty("--_linear-wavy-amplitude", next);
}

/* #syncWavyAmplitude / #syncWavyAnimation：setTarget + 按需启动循环。 */
function ensureLoop() {
  if (variant.value !== "wavy") {
    wavyAmplitude.reset();
    reserveWavyHeight();
    return;
  }

  if (prefersReducedMotion.value) {
    settleAmplitude();
  } else {
    wavyAmplitude.setTarget(targetAmplitude(), performance.now() / 1000);
  }
  reserveWavyHeight();

  const needsFrames =
    !prefersReducedMotion.value &&
    (wavyAmplitude.animating || (isCircular.value && indeterminate.value));
  if (needsFrames && !rafId) rafId = requestAnimationFrame(tick);
}

/* 媒体偏好切换：停/续帧机，并把当前帧落到静止态。 */
function syncMotionPreference() {
  prefersReducedMotion.value = Boolean(motionQuery?.matches);

  if (prefersReducedMotion.value) {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
    spinnerStart = undefined;
    ensureLoop();
    /* 环形 wavy 的 track/active 由帧机写节点：静止时先落一帧（elapsed=0）。 */
    if (isCircular.value && variant.value === "wavy" && indeterminate.value) {
      applySpinnerFrame(0);
    }
  } else {
    ensureLoop();
  }
}

/* ============ loading（mode="loading"，官方 LoadingIndicatorElement 逐行） ============ */
/* 官方 #applyPullProgress 逐行：
 * pulling = pullProgress !== null && !Number.isNaN(pullProgress)；
 * .pull = pulling、.animate = !pulling；
 * --_kima-pull-rotation = -360 × (isFinite ? max(0, progress) : 0) deg。 */
const pulling = computed(() => props.pullProgress !== null && !Number.isNaN(props.pullProgress));

function applyPullProgress() {
  if (!containerRef.value) return;
  const pull = props.pullProgress;
  if (pull !== null && !Number.isNaN(pull)) {
    const progress = Number.isFinite(pull) ? Math.max(0, pull) : 0;
    containerRef.value.style.setProperty("--_kima-pull-rotation", `${-360 * progress}deg`);
  }
}

/* 官方 disconnectedCallback：断连清 animate/pull；重连由 watch(pullProgress) 恢复。 */
function clearPullState() {
  const el = containerRef.value;
  if (!el) return;
  el.classList.remove("kima-progress__loading--animate", "kima-progress__loading--pull");
  el.style.removeProperty("--_kima-pull-rotation");
}

/* 七形 polygon 注入：官方在 css`` 模板里直接内联，KIMA 用 CSS 变量承载同一份串
 * （30KB 串写在模板/样式里会膨胀每份产物，变量注入让串只在 DOM 上存一份）。 */
function applyShapeVariables() {
  if (!root.value || root.value.dataset.shapesApplied) return;
  for (const [name, polygon] of Object.entries(loadingShapePolygons)) {
    root.value.style.setProperty(`--kima-loading-shape-${name}`, polygon);
  }
  root.value.dataset.shapesApplied = "true";
}

watch(() => props.pullProgress, applyPullProgress);

/* ============ 圆环几何（官方 #drawArc / #drawWavyPath / #sizeToDegrees） ============ */
function computeCircle(padding: number) {
  return createCircularProgressCircle(measured.value.diameter, measured.value.strokeWidth, variant.value, padding);
}

function sizeToDegrees(size: number, padding = measured.value.amplitude) {
  return circularProgressSizeToDegrees(size, computeCircle(padding).r);
}

function drawArc(options: { padding?: number; startAngle?: number; endAngle?: number; gap?: number }) {
  const { padding = measured.value.amplitude, ...rest } = options;
  return circularProgressArc(measured.value.diameter, measured.value.strokeWidth, variant.value, {
    ...rest,
    padding,
  });
}

let geometryCache: ReturnType<typeof createCircularWavyGeometry> | null = null;
let geometryWaveCount = 0;

/* #drawWavyPath 逐行：unit 几何缓存，waveCount 变更才重建。 */
function drawWavyPath() {
  if (measured.value.diameter === 0 || measured.value.strokeWidth === 0) return { path: "", viewBox: "0 0 0 0" };

  const circle = computeCircle(0);
  const waveCount = wavyCircleWaveCount();

  if (!geometryCache || geometryWaveCount !== waveCount) {
    geometryCache = createCircularWavyGeometry(waveCount);
    geometryWaveCount = waveCount;
  }

  const amplitude = wavyAmplitude.value ?? targetAmplitude();

  return {
    path: circularWavyPath(geometryCache, circle.r, circle.cx, amplitude / 1.6),
    viewBox: `0 0 ${measured.value.diameter} ${measured.value.diameter}`,
  };
}

/* ============ 线形渲染（官方 LinearProgressIndicatorElement render 同构） ============ */
const progressVars = computed<Record<string, string>>(() => ({
  "--_translate-x": `-${(clampedValue.value / safeMax.value) * measured.value.width}px`,
  "--_value": `${(clampedValue.value / safeMax.value) * 100}%`,
  "--_buffer-value": `${(safeBufferValue.value / safeMax.value) * 100}%`,
}));

/* render() 变体：官方 waveWidth 三态（indeterminate/query 全宽；determinate 活段+3λ）。
 * KIMA 适配（值过渡）：determinate 也按「满宽 + 3λ」生成波形，只随容器宽变化，不随 value 变。
 * 值减小时 primary 宽度还在从旧值收到新值，路径若立刻缩到「新活段+3λ」，右缘会先跳回去。
 * 波形只由 x 决定（λ/波幅/相位都不随总宽变），可见范围由 primary 的宽度裁切；
 * 多出的 λ 余量照旧保证活段右端一直有波形（svg 左移 λ 后局部覆盖到 宽+2λ）。
 * 代价是 determinate 的路径多画几段 Q（550px ≈ 28 段），一帧一次，可忽略。
 * 无波形时恒返回空对象（hasWave 决定画不画），模板不做 null 收窄。 */
const hasWave = computed(() => variant.value === "wavy" && measured.value.strokeWidth > 0 && measured.value.wavelength > 0);

function linearWave() {
  if (!hasWave.value) return { path: "", viewBox: "0 0 0 0", height: 0 };

  const waveWidth =
    linearMode.value === "indeterminate" || linearMode.value === "query"
      ? measured.value.width
      : measured.value.width + measured.value.wavelength * 3;
  const amplitude = wavyAmplitude.value ?? targetAmplitude();

  return linearWavyPath({
    width: waveWidth,
    strokeWidth: measured.value.strokeWidth,
    configuredAmplitude: measured.value.amplitude,
    amplitude,
    wavelength: measured.value.wavelength,
  });
}

/* determinate/buffer 且 value<=0 时官方不渲染 primary（nothing 分支）。 */
const showPrimary = computed(
  () => !((linearMode.value === "determinate" || linearMode.value === "buffer") && clampedValue.value <= 0),
);
/* buffer 且 bufferValue<=0 时官方不渲染 secondary。 */
const showSecondary = computed(() => linearMode.value !== "buffer" || safeBufferValue.value > 0);
/* value>0 时官方在 determinate/buffer 尾部补 gap+stop（端点方块）。 */
const showStop = computed(
  () => (linearMode.value === "determinate" || linearMode.value === "buffer") && clampedValue.value > 0,
);
const isDeterminateLike = computed(() => linearMode.value === "determinate" || linearMode.value === "buffer");

/* ============ 圆环渲染（官方 render 同构） ============ */
/* flat determinate：minDegrees 夹底 + 双弧（active + track）。 */
const circularFlat = computed(() => {
  const minDegrees = sizeToDegrees(measured.value.strokeWidth * 2);
  let degrees = (clampedValue.value / safeMax.value) * 360;

  if (degrees > 0) {
    degrees = Math.max(0, minDegrees, degrees);
  }

  const active = drawArc({ gap: degrees < 360 ? measured.value.strokeWidth : 0, endAngle: degrees });
  const inactive = drawArc({
    gap: degrees > 0 ? measured.value.strokeWidth : 0,
    startAngle: degrees,
    endAngle: 360,
  });

  return { degrees, minDegrees, active, inactive };
});

/* flat indeterminate：左右两个半圆（官方 -45°~90°+sw 与 -sw°~135° 两弧）。 */
const circularFlatIndeterminate = computed(() => {
  const left = drawArc({ startAngle: -45, endAngle: 90 + measured.value.strokeWidth });
  const right = drawArc({ startAngle: -measured.value.strokeWidth, endAngle: 135 });
  return { left, right };
});

/* wavy determinate：morph 星形 active（dash 按 progress 归一）+ track 弧。 */
const circularWavy = computed(() => {
  const minDegrees = sizeToDegrees(measured.value.strokeWidth * 2);
  const progress = wavyProgressValue.value;
  const degrees = progress * 360;
  const amplitude = wavyAmplitude.value ?? targetAmplitude();

  const active = drawWavyPath();
  const inactive = drawArc({
    gap: degrees > 0 ? measured.value.strokeWidth * 2 : 0,
    startAngle: degrees,
    endAngle: 360,
  });

  return { degrees, minDegrees, progress, amplitude, active, inactive };
});

/* wavy indeterminate 初始 d（后续帧由 rAF 直写节点）。 */
const circularWavyIndeterminate = computed(() => ({ active: drawWavyPath() }));

const waveDuration = computed(() => `${wavyCircleWaveCount()}s`);

/* ============ 生命周期（connectedCallback / updated 同构） ============ */
onMounted(() => {
  readProbes();
  applyShapeVariables();
  applyPullProgress();
  motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  motionQuery.addEventListener("change", syncMotionPreference);
  resizeObserver = new ResizeObserver(() => {
    readProbes();
    ensureLoop();
  });
  if (root.value) resizeObserver.observe(root.value);
  bindSpinnerNodes();
  syncMotionPreference();
});

onBeforeUnmount(() => {
  motionQuery?.removeEventListener("change", syncMotionPreference);
  resizeObserver?.disconnect();
  if (rafId) cancelAnimationFrame(rafId);
  clearPullState();
});

/* updated()：mode/variant/indeterminate 变化 → 重读探针 + 重绑 + 官方 amplitude 同步。 */
watch([() => props.mode, () => props.variant, () => props.indeterminate], () => {
  nextTick(() => {
    readProbes();
    bindSpinnerNodes();
    syncMotionPreference();
  });
});

watch([() => props.value, () => props.max, () => props.bufferValue], () => {
  ensureLoop();
});
</script>

<template>
  <div
    ref="root"
    class="kima-progress"
    :class="[
      isCircular ? 'kima-progress--circular' : isLoading ? 'kima-progress--loading' : 'kima-progress--linear',
      `kima-progress--${variant}`,
      /* 官方线性四模式 = 四个互斥 state（indeterminate 与 query 不同状态）；
       * circular/loading 的不定态是布尔 state。 */
      isCircular || isLoading ? { 'kima-progress--indeterminate': indeterminate } : `kima-progress--${linearMode}`,
    ]"
    role="progressbar"
    :aria-valuemin="0"
    :aria-valuenow="indeterminate ? undefined : clampedValue"
    :aria-valuemax="safeMax"
    :aria-label="ariaLabel"
    v-bind="{ ...forwardedAttrs, ...radiusAttrs }"
    :style="rootStyle"
  >
    <!-- ============ 线形（官方 LinearProgressIndicatorElement render 同构）============ -->
    <div v-if="!isCircular && !isLoading" class="progress" aria-hidden="true" :style="progressVars">
      <div v-if="!hasWave" class="track"></div>
      <!-- determinate/buffer 的活段常驻：gap 与 stop 仍按官方「value>0 才出现」，
       * 但活段本身不能被 v-if 摘掉——0 → 20 时节点重建就没有插值起点，会瞬跳。
       * indeterminate/query 沿用官方 v-if 语义（那里是 keyframes 接管，不参与过渡）。 -->
      <template v-if="isDeterminateLike || showPrimary">
        <div class="primary">
          <!-- 官方：跳到 100% 要等 morph 完成（amplitude 归零）才换完成条。 -->
          <template v-if="hasWave && isDeterminateLike">
            <svg
              v-if="!(safeMax > 0 && clampedValue >= safeMax && wavyAmplitude.value === 0)"
              class="wave"
              :width="linearWave().viewBox.split(' ')[2]"
              :height="linearWave().height"
              :viewBox="linearWave().viewBox"
              preserveAspectRatio="none"
            >
              <path
                class="wave-path"
                :d="linearWave().path"
                stroke="currentColor"
                :stroke-width="measured.strokeWidth"
                fill="none"
                stroke-linecap="round"
              />
            </svg>
          </template>
          <div v-if="hasWave && isDeterminateLike && safeMax > 0 && clampedValue >= safeMax && wavyAmplitude.value === 0" class="complete"></div>
        </div>
        <div v-if="isDeterminateLike && clampedValue > 0" class="gap"></div>
      </template>
      <div v-if="showSecondary" class="secondary"></div>
      <div v-if="linearMode === 'buffer' && safeBufferValue > 0" class="gap"></div>
      <div v-if="linearMode === 'buffer'" class="buffer"></div>
      <template v-if="showStop">
        <div class="gap"></div>
        <div class="stop"></div>
      </template>
      <svg
        v-if="hasWave && !isDeterminateLike"
        class="wave"
        :width="linearWave().viewBox.split(' ')[2]"
        :height="linearWave().height"
        :viewBox="linearWave().viewBox"
        preserveAspectRatio="none"
      >
        <mask :id="`${baseId}-mask`" maskUnits="userSpaceOnUse" :width="linearWave().viewBox.split(' ')[2]" :height="linearWave().height">
          <rect :width="linearWave().viewBox.split(' ')[2]" :height="linearWave().height" fill="black" />
          <rect class="primary" :height="linearWave().height" fill="white" />
          <rect class="secondary" :height="linearWave().height" fill="white" />
        </mask>
        <mask :id="`${baseId}-mask-inverse`" maskUnits="userSpaceOnUse" :width="linearWave().viewBox.split(' ')[2]" :height="linearWave().height">
          <rect :width="linearWave().viewBox.split(' ')[2]" :height="linearWave().height" fill="white" />
          <rect class="primary" :height="linearWave().height" fill="black" />
          <rect class="secondary" :height="linearWave().height" fill="black" />
        </mask>
        <g :mask="`url(#${baseId}-mask)`">
          <path
            class="wave-path"
            :d="linearWave().path"
            stroke="currentColor"
            :stroke-width="measured.strokeWidth"
            fill="none"
            stroke-linecap="round"
          />
        </g>
        <g :mask="`url(#${baseId}-mask-inverse)`">
          <rect class="track" width="100%" :height="measured.strokeWidth" fill="currentColor" />
        </g>
      </svg>
    </div>
    <template v-if="!isCircular && !isLoading">
      <div ref="strokeProbe" class="stroke" aria-hidden="true"></div>
      <div ref="amplitudeProbe" class="amplitude-and-wavelength" aria-hidden="true"></div>
    </template>

    <!-- ============ 圆环 flat（官方 CircularProgressIndicatorElement render 同构）============ -->
    <template v-if="isCircular && variant === 'flat'">
      <!-- indeterminate：左右半圆 + 三层旋转（CSS 动画驱动）。 -->
      <div v-if="indeterminate" class="progress" aria-hidden="true">
        <div class="spinner">
          <div class="left">
            <svg
              class="circle"
              :width="measured.diameter"
              :height="measured.diameter"
              :viewBox="circularFlatIndeterminate.left.viewBox"
            >
              <path
                class="active-track"
                :d="circularFlatIndeterminate.left.path"
                stroke="currentColor"
                :stroke-width="measured.strokeWidth"
                fill="none"
                stroke-linecap="round"
              />
            </svg>
          </div>
          <div class="right">
            <svg
              class="circle"
              :width="measured.diameter"
              :height="measured.diameter"
              :viewBox="circularFlatIndeterminate.right.viewBox"
            >
              <path
                class="active-track"
                :d="circularFlatIndeterminate.right.path"
                stroke="currentColor"
                :stroke-width="measured.strokeWidth"
                fill="none"
                stroke-linecap="round"
              />
            </svg>
          </div>
        </div>
      </div>
      <!-- determinate：单 SVG 双弧。 -->
      <div v-else class="progress" aria-hidden="true">
        <svg :width="measured.diameter" :height="measured.diameter" :viewBox="circularFlat.active.viewBox">
          <path
            v-if="circularFlat.degrees > 0"
            class="active-track"
            :d="circularFlat.active.path"
            stroke="currentColor"
            :stroke-width="measured.strokeWidth"
            fill="none"
            stroke-linecap="round"
          />
          <path
            v-if="360 - circularFlat.degrees >= circularFlat.minDegrees"
            class="track"
            :d="circularFlat.inactive.path"
            stroke="currentColor"
            :stroke-width="measured.strokeWidth"
            fill="none"
            stroke-linecap="round"
          />
        </svg>
      </div>
    </template>

    <!-- ============ 圆环 wavy ============ -->
    <template v-if="isCircular && variant === 'wavy'">
      <!-- indeterminate：morph 星形 dash + rAF 直写旋转（官方 CircularWavyMotion）。 -->
      <div v-if="indeterminate" class="progress" aria-hidden="true">
        <svg :width="measured.diameter" :height="measured.diameter" :viewBox="`0 0 ${measured.diameter} ${measured.diameter}`">
          <path
            class="spinner active-track"
            :d="circularWavyIndeterminate.active.path"
            pathLength="100"
            stroke-dasharray="10 90"
            style="transform-origin: center"
            stroke="currentColor"
            :stroke-width="measured.strokeWidth"
            stroke-linecap="round"
            stroke-linejoin="round"
            fill="none"
          />
          <path class="spinner track" stroke="currentColor" :stroke-width="measured.strokeWidth" fill="none" stroke-linecap="round" />
        </svg>
      </div>
      <!-- determinate：morph 星形 dash 按 progress + 波动 spin-reverse。 -->
      <svg
        v-else
        class="progress"
        :viewBox="circularWavy.inactive.viewBox"
        aria-hidden="true"
      >
        <g v-if="circularWavy.degrees > 0" class="active-track">
          <path
            :class="{ wave: circularWavy.amplitude > 0 }"
            :style="{ '--_circular-wave-duration': waveDuration }"
            :d="circularWavy.active.path"
            pathLength="100"
            :stroke-dasharray="`${circularWavy.progress * 100} ${(1 - circularWavy.progress) * 100}`"
            stroke="currentColor"
            :stroke-width="measured.strokeWidth"
            stroke-linecap="round"
            stroke-linejoin="round"
            fill="none"
          />
        </g>
        <path
          v-if="360 - circularWavy.degrees >= circularWavy.minDegrees"
          class="track"
          :d="circularWavy.inactive.path"
          stroke="currentColor"
          :stroke-width="measured.strokeWidth"
          fill="none"
          stroke-linecap="round"
        />
      </svg>
    </template>

    <!-- 中心内容：全模式一个插槽入口（circular 圆心文本 / linear 条上数值标签）。
         circular 圆心数值默认关（show-value 开才渲染）；linear 标签不受开关影响。 -->
    <div v-if="showValue || !isCircular" class="content" aria-hidden="true"><slot></slot></div>

    <!-- ============ loading（mode="loading"，官方 LoadingIndicatorElement render 同构）============ -->
    <template v-if="isLoading">
      <span
        ref="containerRef"
        class="kima-progress__loading"
        :class="{
          'kima-progress__loading--animate': !pulling,
          'kima-progress__loading--pull': pulling,
        }"
        v-bind="loadingRadiusAttrs"
        :style="loadingRadiusStyle"
        aria-hidden="true"
      >
        <span class="kima-progress__loading-wrapper">
          <span class="kima-progress__loading-active" />
        </span>
      </span>
    </template>

    <!-- 官方量测探针（circular）：width/height 由 token 决定，JS 读像素。 -->
    <template v-if="isCircular">
      <div ref="diameterProbe" class="diameter-and-stroke" aria-hidden="true"></div>
      <div ref="amplitudeProbe" class="amplitude-and-wavelength" aria-hidden="true"></div>
    </template>
  </div>
</template>

<style scoped lang="scss">
@use "../styles/mixins" as *;

/* ============ M3E ProgressElementIndicatorBase + Linear + Circular 逐行照抄 ============
 * :host → .kima-progress；:state(--x) → .kima-progress--x；
 * ${DesignToken.*} → --kima-* token（_tokens.scss progress 块）；
 * --m3e-* cssprop → --kima-progress-*（KIMA 重命名，值照抄）。 */

.kima-progress[hidden] {
  display: none;
}

@media (forced-colors: active) {
  .kima-progress .progress {
    --kima-progress-track-color: GrayText;
    --kima-progress-color: CanvasText;
  }
}

/* ---- 线形 :host（LinearProgressIndicatorElement.ts 85-121）----
 * 官方 :host { display:block } 是元素级满宽；KIMA 组件根是 div（Vue 模式下宿主
 * 标签不渲染，CE 模式下另有 tokens 的 kima-progress 宿主规则兜底）。
 * flex column + align-items:center 的舞台里不写 width 会按 content 收缩——
 * width:100% 两种宿主形态下都是官方块级语义的等值物。 */
.kima-progress--linear {
  display: block;
  width: 100%;
  position: relative;
}
.kima-progress--linear .progress {
  width: 100%;
  height: 100%;
  position: relative;
  align-items: center;
  /* 线形轨道：显式 radius 时用归一值，否则原档位；子段用 inherit 跟随。 */
  border-radius: var(--kima-radius-resolved, var(--kima-progress-linear-shape, var(--kima-radius-xs)));
}
/* 半径归一到根变量上（线形轨道与圆环共用同一个根；圆环的圆由 SVG stroke 自己画）。
 * 根只写变量，圆角落在造型件上。 */
.kima-progress {
  @include kima-radius-vars;
}
.kima-progress--linear .stroke,
.kima-progress--linear .amplitude-and-wavelength {
  visibility: hidden;
  position: absolute;
}
.kima-progress--linear .stroke {
  width: 100%;
  height: var(--kima-progress-linear-thickness, 4px);
}
.kima-progress--linear .amplitude-and-wavelength {
  height: var(--kima-progress-linear-wavy-amplitude, 3px);
  width: var(
    --_linear-wavy-wavelength,
    var(--kima-progress-linear-wavy-wavelength, 40px)
  );
}
.kima-progress--linear .primary,
.kima-progress--linear .secondary,
.kima-progress--linear .stop {
  height: var(--kima-progress-linear-thickness, 4px);
  border-radius: inherit;
}
.kima-progress--linear .stop {
  aspect-ratio: 1;
  flex: none;
}

/* flat 高度 = 厚度（119-121）。 */
.kima-progress--linear.kima-progress--flat {
  height: var(--kima-progress-linear-thickness, 4px);
}
/* wavy 高度 = 厚度 + 波幅×2（122-128）。 */
.kima-progress--linear.kima-progress--wavy {
  --_linear-wavy-wavelength: var(--kima-progress-linear-wavy-wavelength, 40px);
  height: calc(
    var(--kima-progress-linear-thickness, 4px) +
      calc(var(--_linear-wavy-amplitude, var(--kima-progress-linear-wavy-amplitude, 3px)) * 2)
  );
}
/* wavy 不定态波长 24px（129-132）。 */
.kima-progress--linear.kima-progress--wavy.kima-progress--indeterminate,
.kima-progress--linear.kima-progress--wavy.kima-progress--query {
  --_linear-wavy-wavelength: var(--kima-progress-linear-wavy-indeterminate-wavelength, 24px);
}
.kima-progress--linear.kima-progress--wavy .primary,
.kima-progress--linear.kima-progress--wavy .secondary {
  position: relative;
  height: 100%;
  overflow: hidden;
}
.kima-progress--linear.kima-progress--wavy .complete {
  position: absolute;
  margin: auto;
  top: calc(50% - calc(var(--kima-progress-linear-thickness, 4px) / 2));
  left: 0;
  right: 0;
  height: var(--kima-progress-linear-thickness, 4px);
  border-radius: inherit;
}
.kima-progress--linear.kima-progress--wavy .secondary {
  height: var(--kima-progress-linear-thickness, 4px);
}
.kima-progress--linear .wave {
  position: absolute;
  display: block;
}
.kima-progress--linear .primary .wave,
.kima-progress--linear .secondary .wave {
  margin-inline-start: calc(0px - var(--_linear-wavy-wavelength, 40px));
}
.kima-progress--linear.kima-progress--wavy .wave-path {
  animation: wave-slide 1s linear infinite;
}
@keyframes wave-slide {
  from {
    transform: translateX(0);
  }
  to {
    transform: translateX(calc(0px - var(--_linear-wavy-wavelength, 40px)));
  }
}

/* determinate/buffer 排布（170-187）。 */
.kima-progress--linear.kima-progress--determinate .progress,
.kima-progress--linear.kima-progress--buffer .progress {
  display: flex;
  overflow: hidden;
}
.kima-progress--linear.kima-progress--determinate .primary,
.kima-progress--linear.kima-progress--buffer .primary {
  inline-size: var(--_value, 0px);
  flex: none;
}

/* ---- 值过渡（KIMA 适配，官方无此规则）----
 * 官方 updated() 直接把 --_value 写成新百分比，条宽一帧到位。KIMA 让宿主只改 value
 * 就得到平滑推进：过渡挂在活段自己的尺寸上，不靠宿主补样式。
 *
 * 为什么是尺寸过渡不是 transform: scaleX——条上两样东西不能被一起拉扁：
 * 圆角（radius 4px，scaleX 0.2 会把 4px 角压成 0.8px 的椭圆）和 wavy 的波形与
 * 端点圆帽（stroke-linecap round 随 scaleX 变椭圆，波峰谷被横向压缩，相位错位）。
 * 尺寸过渡走 layout，但活段这一行只有 primary/gap/secondary/stop 三四个 flex 项，
 * 一次只有一个数值变，代价可接受；换来造型零失真。
 *
 * 时长/曲线：260ms + 标准曲线(0.2,0,0,1)。步进式数值（下载字节、连点 ±10）
 * 落在减速尾段更久，读数追上时条还没完全立住，观感是「滑过去」而不是「弹到位」；
 * 180ms 在 100→20 的大跨度上偏急，320ms 让小步进发黏。
 * 补间而非重启动画：连续改 value 时浏览器从当前计算宽接着走，天然「从当前帧接上、
 * 不排队」。
 *
 * 初值不播：--_value 首帧就是目标值，CSS transition 只认「值变化」，挂载时没有旧值
 * 可插值，不会出现全场进度条从 0 爬升。
 * reduced-motion 由组件内的媒体查询压成 0s。
 * indeterminate / query 不接这条：它们的主段是绝对定位 + keyframes，类名互斥，
 * 这里的过渡碰不到它们。 */
.kima-progress--linear.kima-progress--determinate .primary,
.kima-progress--linear.kima-progress--buffer .primary,
.kima-progress--linear.kima-progress--buffer .secondary {
  transition: inline-size var(--kima-duration-plate, 260ms) var(--kima-ease-standard, cubic-bezier(0.2, 0, 0, 1));
}
.kima-progress--linear.kima-progress--determinate .gap,
.kima-progress--linear.kima-progress--buffer .gap {
  flex-basis: var(--kima-progress-linear-thickness, 4px);
  flex-shrink: 1;
}
.kima-progress--linear.kima-progress--determinate .secondary,
.kima-progress--linear.kima-progress--buffer .buffer {
  flex: 1 1 auto;
}

/* buffer 打点 mask + 250ms 平移（189-214）。 */
.kima-progress--linear.kima-progress--buffer .buffer {
  flex-shrink: 5;
  height: 100%;
  width: 100%;
  background-color: var(--kima-progress-track-color, var(--kima-secondary-container));
  -webkit-mask-image: radial-gradient(
    circle,
    black 0,
    black calc(var(--kima-progress-linear-thickness, 4px) / 2),
    transparent calc(var(--kima-progress-linear-thickness, 4px) / 2)
  );
  mask-image: radial-gradient(
    circle,
    black 0,
    black calc(var(--kima-progress-linear-thickness, 4px) / 2),
    transparent calc(var(--kima-progress-linear-thickness, 4px) / 2)
  );
  -webkit-mask-size: calc(var(--kima-progress-linear-thickness, 4px) * 2) 100%;
  mask-size: calc(var(--kima-progress-linear-thickness, 4px) * 2) 100%;
  mask-repeat: repeat;
  animation: buffer 250ms linear infinite;
}
.kima-progress--linear.kima-progress--buffer .buffer:dir(rtl) {
  transform: scaleX(-1);
}
@keyframes buffer {
  from {
    mask-position: 0 0;
  }
  to {
    mask-position: calc(-1 * calc(var(--kima-progress-linear-thickness, 4px) * 2)) 0;
  }
}
.kima-progress--linear.kima-progress--buffer .secondary {
  inline-size: var(--_buffer-value, 0px);
  flex: none;
}

/* indeterminate/query（219-253）：官方 keyframes 逐帧值照抄。 */
.kima-progress--linear.kima-progress--indeterminate .primary,
.kima-progress--linear.kima-progress--query .primary {
  position: absolute;
  top: 0;
  height: 100%;
  border-radius: inherit;
  animation: indeterminate-primary 2.1s infinite linear;
}
.kima-progress--linear.kima-progress--wavy.kima-progress--indeterminate .primary,
.kima-progress--linear.kima-progress--wavy.kima-progress--query .primary {
  animation-name: wavy-indeterminate-primary;
}
.kima-progress--linear.kima-progress--indeterminate .secondary,
.kima-progress--linear.kima-progress--query .secondary {
  position: absolute;
  top: 0;
  height: 100%;
  border-radius: inherit;
  animation: indeterminate-secondary 2.1s infinite linear;
  animation-delay: 1.15s;
  animation-fill-mode: backwards;
}
.kima-progress--linear.kima-progress--wavy.kima-progress--indeterminate .secondary,
.kima-progress--linear.kima-progress--wavy.kima-progress--query .secondary {
  animation-name: wavy-indeterminate-secondary;
}
.kima-progress--linear.kima-progress--indeterminate .progress,
.kima-progress--linear.kima-progress--query .progress {
  overflow: hidden;
  position: relative;
}
/* 镜像（250-253）：官方是「LTR 的 query」与「RTL 的 indeterminate」各镜像一次，
 * 不是两者都在 RTL 镜像——query 的方向本来就是 indeterminate 的反向。 */
.kima-progress--linear.kima-progress--query:dir(ltr) .progress,
.kima-progress--linear.kima-progress--indeterminate:dir(rtl) .progress {
  transform: scaleX(-1);
}

/* 配色（254-273）。 */
.kima-progress--linear.kima-progress--flat .primary,
.kima-progress--linear.kima-progress--flat.kima-progress--indeterminate .secondary,
.kima-progress--linear.kima-progress--flat.kima-progress--query .secondary,
.kima-progress--linear.kima-progress--wavy .complete,
.kima-progress--linear .stop {
  background-color: var(--kima-progress-color, var(--kima-primary));
}
.kima-progress--linear.kima-progress--wavy .progress {
  color: var(--kima-progress-color, var(--kima-primary));
}
.kima-progress--linear.kima-progress--determinate .secondary,
.kima-progress--linear.kima-progress--buffer .secondary,
.kima-progress--linear.kima-progress--flat.kima-progress--indeterminate .track,
.kima-progress--linear.kima-progress--flat.kima-progress--query .track {
  background-color: var(--kima-progress-track-color, var(--kima-secondary-container));
}
.kima-progress--linear.kima-progress--wavy.kima-progress--indeterminate .track,
.kima-progress--linear.kima-progress--wavy.kima-progress--query .track {
  color: var(--kima-progress-track-color, var(--kima-secondary-container));
  y: calc(50% - calc(var(--kima-progress-linear-thickness, 4px) / 2));
  border-radius: inherit;
}
.kima-progress--linear.kima-progress--flat.kima-progress--indeterminate .track,
.kima-progress--linear.kima-progress--flat.kima-progress--query .track {
  position: absolute;
  margin: auto;
  top: calc(50% - calc(var(--kima-progress-linear-thickness, 4px) / 2));
  left: 0;
  right: 0;
  height: var(--kima-progress-linear-thickness, 4px);
  border-radius: inherit;
}

/* 官方 indeterminate keyframes（289-360）逐帧值照抄。 */
@keyframes indeterminate-primary {
  0% {
    left: -145.167%;
    width: 8%;
  }
  20% {
    left: -113.333%;
    width: 48%;
  }
  60% {
    left: 56.333%;
    width: 78%;
  }
  100% {
    left: 100%;
    width: 8%;
  }
}
@keyframes indeterminate-secondary {
  0% {
    left: -54.888%;
    width: 8%;
  }
  20% {
    left: -20%;
    width: 48%;
  }
  60% {
    left: 60%;
    width: 78%;
  }
  100% {
    left: 160%;
    width: 8%;
  }
}
@keyframes wavy-indeterminate-primary {
  0% {
    transform: translateX(-145.167%);
    width: 8%;
  }
  20% {
    transform: translateX(-113.333%);
    width: 48%;
  }
  60% {
    transform: translateX(56.333%);
    width: 78%;
  }
  100% {
    transform: translateX(100%);
    width: 8%;
  }
}
@keyframes wavy-indeterminate-secondary {
  0% {
    transform: translateX(-54.888%);
    width: 8%;
  }
  20% {
    transform: translateX(-20%);
    width: 48%;
  }
  60% {
    transform: translateX(60%);
    width: 78%;
  }
  100% {
    transform: translateX(160%);
    width: 8%;
  }
}

/* ---- 圆环 :host（CircularProgressIndicatorElement.ts 77-93）---- */
.kima-progress--circular {
  display: inline-flex;
  vertical-align: middle;
  aspect-ratio: 1;
  position: relative;
  align-items: center;
  justify-content: center;
}
.kima-progress--circular .progress {
  --_arc-duration: 1333ms;
  --_cycle-duration: calc(4 * var(--_arc-duration));
  --_linear-rotate-duration: calc(var(--_arc-duration) * 360 / 306);
  --_indeterminate-easing: cubic-bezier(0.4, 0, 0.2, 1);
}
.kima-progress--circular .active-track {
  transition: stroke-dashoffset 500ms cubic-bezier(0, 0, 0.2, 1);
}
.kima-progress--circular.kima-progress--flat .progress {
  flex: 1;
  align-self: stretch;
  pointer-events: none;
}
.kima-progress--circular .progress,
.kima-progress--circular .spinner,
.kima-progress--circular .left,
.kima-progress--circular .right,
.kima-progress--circular .circle {
  position: absolute;
  inset: 0;
}
/* 中心内容（官方 circular 插槽）：全模式一个入口。
 * circular 是圆心数值文本（官方语义）；linear 叠在条上，宿主给什么都行（KIMA 扩展：数值标签）。 */
.kima-progress .content {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
}
/* 圆心数值字号跟环走：内径的一半（内径由根变量 --_circular-inner 量测写入）。
 * 自动厚度下内径 = 0.7×直径 → 字号 0.35×直径：40px 环 14px、92px 环 32.2px；
 * 宿主定厚时内径变小、字号跟着收，数字永远装得进环里。 */
.kima-progress--circular .content {
  font-size: calc(var(--_circular-inner, 32px) / 2);
}
.kima-progress--circular .diameter-and-stroke,
.kima-progress--circular .amplitude-and-wavelength {
  visibility: hidden;
  position: absolute;
}
.kima-progress--circular .diameter-and-stroke {
  width: inherit;
  height: var(--kima-progress-circular-thickness, 4px);
}
.kima-progress--circular .amplitude-and-wavelength {
  width: var(--kima-progress-circular-wavy-amplitude, 1.6px);
  height: var(--kima-progress-circular-wavy-wavelength, 15px);
}
/* 直径：默认填满容器宽（#34 自动宽高，方形由 svg 宽高撑）；token 或 size 属性给显式直径。 */
.kima-progress--circular.kima-progress--flat {
  width: var(--kima-progress-circular-flat-diameter, 100%);
}
.kima-progress--circular.kima-progress--wavy {
  width: var(--kima-progress-circular-wavy-diameter, 100%);
}
/* flat indeterminate 三层旋转（137-145）。 */
.kima-progress--circular.kima-progress--flat.kima-progress--indeterminate .progress {
  animation: linear infinite linear-rotate;
  animation-duration: var(--_linear-rotate-duration);
}
.kima-progress--circular.kima-progress--flat.kima-progress--indeterminate .spinner {
  animation: infinite both rotate-arc;
  animation-duration: var(--_cycle-duration);
  animation-timing-function: var(--_indeterminate-easing);
}
.kima-progress--circular.kima-progress--wavy.kima-progress--indeterminate .progress > svg {
  transform-origin: center;
}
.kima-progress--circular.kima-progress--wavy.kima-progress--indeterminate .active-track {
  transition: none;
}
/* 左右半圆（152-175）。 */
.kima-progress--circular .left {
  clip-path: inset(0);
  inset: 0 50% 0 0;
}
.kima-progress--circular .right {
  clip-path: inset(0);
  inset: 0 0 0 50%;
}
.kima-progress--circular .circle {
  animation: expand-arc;
  animation-iteration-count: infinite;
  animation-fill-mode: both;
  animation-duration: var(--_arc-duration), var(--_cycle-duration);
  animation-timing-function: var(--_indeterminate-easing);
}
.kima-progress--circular .left .circle {
  rotate: 135deg;
  inset: 0 -100% 0 0;
}
.kima-progress--circular .right .circle {
  rotate: 100deg;
  inset: 0 0 0 -100%;
  animation-delay: calc(-0.5 * var(--_arc-duration)), 0ms;
}
/* 轨道/前景配色（176-181）。 */
.kima-progress--circular .track {
  color: var(--kima-progress-track-color, var(--kima-secondary-container));
}
.kima-progress--circular .active-track {
  color: var(--kima-progress-color, var(--kima-primary));
}
/* wavy determinate 波动（182-185）：每波 8s/波数。 */
.kima-progress--circular .wave {
  animation: spin-reverse var(--_circular-wave-duration, 8s) linear infinite;
  transform-origin: 50% 50%;
}
/* 官方圆环 keyframes（186-245）逐帧值照抄。 */
@keyframes expand-arc {
  0% {
    transform: rotate(265deg);
  }
  50% {
    transform: rotate(130deg);
  }
  100% {
    transform: rotate(265deg);
  }
}
@keyframes rotate-arc {
  12.5% {
    transform: rotate(135deg);
  }
  25% {
    transform: rotate(270deg);
  }
  37.5% {
    transform: rotate(405deg);
  }
  50% {
    transform: rotate(540deg);
  }
  62.5% {
    transform: rotate(675deg);
  }
  75% {
    transform: rotate(810deg);
  }
  87.5% {
    transform: rotate(945deg);
  }
  100% {
    transform: rotate(1080deg);
  }
}
@keyframes linear-rotate {
  to {
    transform: rotate(360deg);
  }
}
@keyframes spin-reverse {
  from {
    transform: rotate(360deg);
    stroke-dashoffset: 0;
  }
  to {
    transform: rotate(0deg);
    stroke-dashoffset: -100;
  }
}

/* 官方 flat forced-colors（246-254）。 */
@media (forced-colors: active) {
  .kima-progress--circular.kima-progress--flat circle {
    fill: Canvas;
  }
  .kima-progress--circular.kima-progress--flat .circle {
    border-color: var(--kima-progress-color, var(--kima-primary))
      var(--kima-progress-color, var(--kima-primary)) Canvas Canvas;
  }
}

/* ============ loading（mode="loading"）：M3E LoadingIndicatorElement.styles 逐行翻译 ============
 * :host → .kima-progress--loading；${LoadingIndicatorToken.x} → --kima-progress-loading-*。
 * token 对照（M3E 默认 → KIMA）：
 *   activeIndicatorSize 38px → --kima-progress-loading-active-size
 *   containerSize 48px → --kima-progress-loading-container-size
 *   activeIndicatorColor primary → --kima-primary
 *   containedActiveIndicatorColor onPrimaryContainer → --kima-on-surface
 *     （KIMA 无 M3 的 primary-container 色对；contained 的官方语义是
 *     "容器底 + 对比色活动件"，映射为 surface-container-high 底 + on-surface 件）
 *   containedContainerColor secondaryContainer → --kima-surface-container-high */

.kima-progress--loading {
  /* 官方 token 变量名带 m3e 前缀，KIMA 化；默认值官方一致（38/48）。 */
  --kima-progress-loading-active-size: 38px;
  --kima-progress-loading-container-size: 48px;

  display: inline-block;
  aspect-ratio: 1 / 1;
  contain: layout paint style;
  vertical-align: middle;
  /* uncontained = activeIndicatorSize（官方 :state(--uncontained) 分支）。 */
  width: var(--kima-progress-loading-active-size);

  &[hidden] {
    display: none;
  }
}
.kima-progress--loading.kima-progress--contained {
  width: var(--kima-progress-loading-container-size);
}

.kima-progress__loading {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  /* 圆形承载容器；不传 radius 时就是全圆。 */
  @include kima-radius(var(--kima-radius-full));

  /* 官方 .container.animate / .container.pull 类分支。 */
  &--animate {
    .kima-progress__loading-wrapper {
      animation: kima-progress-loading-rotate-outer 4666ms linear infinite;
      will-change: transform;
    }

    .kima-progress__loading-active {
      animation: kima-progress-loading-rotate-inner 4666ms cubic-bezier(0.34, 0.88, 0.34, 1) infinite;
    }
  }

  &--pull {
    .kima-progress__loading-wrapper {
      transform: rotate(var(--_kima-pull-rotation, 0deg));
      will-change: transform;
    }

    .kima-progress__loading-active {
      clip-path: polygon(var(--kima-loading-shape-soft-burst));
    }
  }
}

/* uncontained 活动件颜色（官方 :state(--uncontained) .active-indicator）。 */
.kima-progress__loading-active {
  margin: auto;
  aspect-ratio: 1 / 1;
  width: calc(var(--kima-progress-loading-active-size) * 0.842);
  transform-origin: center;
  /* 官方源码：spring slowEffects 300ms cubic-bezier(0.34,0.88,0.34,1)；
   * 官网运行值（主题层覆盖）：同一弹簧的 linear() 物理采样串
   * （SpringEasing.ts ζ=1 k=800 duration=300 的 1000 点采样降到 32 档）。
   * 运行值优先——照抄官网实测串。 */
  transition: clip-path 300ms linear(0 0%, 0.0048 1.2%, 0.0196 2.5%, 0.0461 4%, 0.0828 5.6%, 0.1171 6.9%, 0.1603 8.4%, 0.3635 15%, 0.4569 18.2%, 0.5058 20%, 0.5493 21.7%, 0.5901 23.4%, 0.628 25.1%, 0.6631 26.8%, 0.6955 28.5%, 0.7253 30.2%, 0.7541 32%, 0.7803 33.8%, 0.8039 35.6%, 0.8264 37.5%, 0.8466 39.4%, 0.8681 41.7%, 0.8868 44%, 0.9037 46.4%, 0.9193 49%, 0.9448 54.5%, 0.9644 60.7%, 0.9781 67.5%, 0.9877 75.4%, 0.9943 85.9%, 0.998 99.9%, 1 100%);
  will-change: transform, clip-path;
  background-color: var(--kima-primary);

  /* 七形 polygon：--kima-loading-shape-*（JS 注入，见 setup 里 applyShapeVariables）。 */
}

.kima-progress__loading-wrapper {
  transform-origin: center;
  display: flex;
  align-items: center;
  justify-content: center;
}

/* contained 配色（官方 :state(--contained) 分支：容器底 + 对比色活动件）。 */
.kima-progress--loading.kima-progress--contained .kima-progress__loading-active {
  background-color: var(--kima-on-surface);
}

.kima-progress--loading.kima-progress--contained .kima-progress__loading {
  background-color: var(--kima-surface-container-high);
}

/* 官方 @keyframes rotate-outer / rotate-inner 逐行（百分比关键帧原样）。 */
@keyframes kima-progress-loading-rotate-outer {
  0% {
    transform: rotate(0deg);
  }
  100% {
    transform: rotate(360deg);
  }
}

@keyframes kima-progress-loading-rotate-inner {
  0% {
    clip-path: polygon(var(--kima-loading-shape-soft-burst));
    transform: rotate(0deg);
  }
  14% {
    clip-path: polygon(var(--kima-loading-shape-9-sided-cookie));
    transform: rotate(154deg) scale(1);
  }
  29% {
    clip-path: polygon(var(--kima-loading-shape-pentagon));
    transform: rotate(309deg) scale(1);
  }
  43% {
    clip-path: polygon(var(--kima-loading-shape-pill));
    transform: rotate(463deg) scale(1);
  }
  57% {
    clip-path: polygon(var(--kima-loading-shape-sunny));
    transform: rotate(617deg) scale(1);
  }
  71% {
    clip-path: polygon(var(--kima-loading-shape-4-sided-cookie));
    transform: rotate(771deg) scale(1);
  }
  83% {
    clip-path: polygon(var(--kima-loading-shape-oval));
    transform: rotate(926deg) scale(1);
  }
  100% {
    clip-path: polygon(var(--kima-loading-shape-soft-burst));
    transform: rotate(1080deg) scale(1);
  }
}

@media (prefers-reduced-motion: reduce) {
  .kima-progress--linear .wave-path,
  .kima-progress--linear.kima-progress--wavy .wave-path,
  .kima-progress--linear.kima-progress--buffer .buffer,
  .kima-progress--linear.kima-progress--indeterminate .primary,
  .kima-progress--linear.kima-progress--indeterminate .secondary,
  .kima-progress--linear.kima-progress--query .primary,
  .kima-progress--linear.kima-progress--query .secondary,
  .kima-progress--linear.kima-progress--wavy.kima-progress--indeterminate .primary,
  .kima-progress--linear.kima-progress--wavy.kima-progress--indeterminate .secondary,
  .kima-progress--linear.kima-progress--wavy.kima-progress--query .primary,
  .kima-progress--linear.kima-progress--wavy.kima-progress--query .secondary,
  .kima-progress--circular .wave,
  .kima-progress--circular .circle,
  .kima-progress--circular.kima-progress--flat.kima-progress--indeterminate .progress,
  .kima-progress--circular.kima-progress--flat.kima-progress--indeterminate .spinner {
    animation: none;
  }

  /* 不定态降级成静止的 36% 段：轨道还在，进度语义没丢。
   * 平段用 left；wavy 的段是 SVG mask rect，left 无效，百分比 translate 以视口宽为基准。 */
  .kima-progress--linear.kima-progress--indeterminate .primary,
  .kima-progress--linear.kima-progress--query .primary {
    left: 32%;
    width: 36%;
    transform: none;
  }
  .kima-progress--linear.kima-progress--indeterminate .secondary,
  .kima-progress--linear.kima-progress--query .secondary {
    display: none;
  }
  .kima-progress--linear.kima-progress--wavy.kima-progress--indeterminate mask .primary,
  .kima-progress--linear.kima-progress--wavy.kima-progress--query mask .primary {
    left: auto;
    width: 36%;
    transform: translateX(32%);
  }
  .kima-progress--linear.kima-progress--wavy.kima-progress--indeterminate mask .secondary,
  .kima-progress--linear.kima-progress--wavy.kima-progress--query mask .secondary {
    width: 0;
  }

  /* 值过渡直接到位。 */
  .kima-progress--linear.kima-progress--determinate .primary,
  .kima-progress--linear.kima-progress--buffer .primary,
  .kima-progress--linear.kima-progress--buffer .secondary {
    transition-duration: 0s;
  }
}

/* 官方 loading forced-colors 分支：系统文字色，保对比。 */
@media (forced-colors: active) {
  .kima-progress__loading-active {
    background-color: CanvasText !important;
  }
}
</style>
