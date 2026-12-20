/* 进度运行时：量测探针读取、loading 状态写入、wavy 波幅/不定态帧机（纯 DOM 操作，无 Vue 依赖；progress.ce.vue 调用）。
 * 官方对应：探针 = ResizeController + cssprop 读取；帧机 = AnimationLoopController（rAF 自调度，静止即停）。 */
import { WavyAmplitude, circularWavyMotion } from "./progress-geometry.ts";
import type { Ref } from "vue";

export interface ProgressMeasured {
  width: number;
  strokeWidth: number;
  amplitude: number;
  wavelength: number;
  diameter: number;
}
/* reactive 后的渲染状态：computed 已解包成值；几何回调原样函数。 */
export interface WavyState {
  isWavy: boolean;
  isCircular: boolean;
  indeterminate: boolean;
  targetAmplitude: () => number;
  wavyCircleWaveCount: () => number;
  drawArc: (options: { gap?: number; startAngle?: number }) => { path: string };
}

/* 探针读取（官方两套读法）：linear 用 clientWidth/Height（整数即够）；
 * circular 用 getComputedStyle parseFloat——1.6px 波幅的 used value 1.59375 必须保小数。
 * 自动厚度（#34）：flat 且 thickness token 没显式设时按直径比例缩放（默认 0.15、保底 1.5px、封顶半直径）。 */
function readProbesFrom(
  el: HTMLElement,
  stroke: HTMLElement | null,
  amplitude: HTMLElement | null,
  diameter: HTMLElement | null,
  isCircular: boolean,
  isWavy: boolean,
  prev: ProgressMeasured,
): ProgressMeasured {
  const next = { ...prev };
  if (stroke) {
    next.strokeWidth = stroke.clientHeight;
    next.width = Math.round(stroke.getBoundingClientRect().width);
  }
  if (amplitude && isCircular) {
    const style = getComputedStyle(amplitude);
    const amp = parseFloat(style.width),
      wave = parseFloat(style.height);
    if (Number.isFinite(amp)) next.amplitude = amp;
    if (Number.isFinite(wave)) next.wavelength = wave;
  } else if (amplitude) {
    next.amplitude = amplitude.clientHeight;
    next.wavelength = amplitude.clientWidth;
  }
  if (diameter && isWavy) {
    const style = getComputedStyle(diameter);
    const d = parseFloat(style.width),
      sw = parseFloat(style.height);
    if (Number.isFinite(d)) next.diameter = d;
    if (Number.isFinite(sw)) next.strokeWidth = sw;
  } else if (diameter) {
    next.diameter = diameter.clientWidth;
    next.strokeWidth = diameter.clientHeight;
  }
  if (isCircular && !isWavy && next.diameter > 0) {
    const styles = getComputedStyle(el);
    if (!styles.getPropertyValue("--kima-progress-circular-thickness").trim()) {
      const ratio =
        Number.parseFloat(
          styles.getPropertyValue("--kima-progress-circular-thickness-ratio"),
        ) || 0.15;
      next.strokeWidth = Math.min(
        Math.max(1.5, next.diameter * ratio),
        next.diameter / 2,
      );
    }
  }
  return next;
}

/* loading pullProgress：null = 动画，数值 = 停转并逆时针旋转 -360×progress 度（负值钳 0，Infinity 停住不转）。 */
export function applyPullRotation(el: HTMLElement | null, pull: number | null) {
  if (!el || pull === null || Number.isNaN(pull)) return;
  el.style.setProperty(
    "--_kima-pull-rotation",
    `${-360 * (Number.isFinite(pull) ? Math.max(0, pull) : 0)}deg`,
  );
}

/* 官方 disconnectedCallback：断连清 animate/pull 类与旋转变量。 */
export function clearPullState(el: HTMLElement | null) {
  if (!el) return;
  el.classList.remove(
    "kima-progress__loading--animate",
    "kima-progress__loading--pull",
  );
  el.style.removeProperty("--_kima-pull-rotation");
}

/* 七形 polygon 注入：30KB 串写进 DOM 变量，SCSS 只引用变量名。 */
export function applyShapeVariables(
  el: HTMLElement | null,
  shapes: Record<string, string>,
) {
  if (!el || el.dataset.shapesApplied) return;
  for (const [name, polygon] of Object.entries(shapes))
    el.style.setProperty(`--kima-loading-shape-${name}`, polygon);
  el.dataset.shapesApplied = "true";
}

/* WavyRuntime：探针读取 + 波幅追踪（WavyAmplitude）+ spinner 节点绑定 + rAF 帧机。
 * 官方 rAF 回调 t 是毫秒，WavyAmplitude / circularWavyMotion 吃秒。 */
export class WavyRuntime {
  readonly amplitude = new WavyAmplitude();
  mediaQuery: MediaQueryList | null = null;
  private rootRef: Ref<HTMLElement | null>;
  private measuredRef: Ref<ProgressMeasured>;
  private state: WavyState;
  private probes: {
    stroke: Ref<HTMLElement | null>;
    amplitude: Ref<HTMLElement | null>;
    diameter: Ref<HTMLElement | null>;
  };
  private start: number | undefined;
  private rafId = 0;
  private reduced = false;
  private nodes = {
    svg: null as SVGSVGElement | null,
    active: null as SVGPathElement | null,
    track: null as SVGPathElement | null,
  };

  constructor(
    rootRef: Ref<HTMLElement | null>,
    measuredRef: Ref<ProgressMeasured>,
    state: WavyState,
    probes: {
      stroke: Ref<HTMLElement | null>;
      amplitude: Ref<HTMLElement | null>;
      diameter: Ref<HTMLElement | null>;
    },
  ) {
    this.rootRef = rootRef;
    this.measuredRef = measuredRef;
    this.state = state;
    this.probes = probes;
  }

  /* 量测：读探针写回 measured（组件 computed 全跟它走）。 */
  readProbes() {
    const el = this.rootRef.value;
    if (!el) return;
    this.measuredRef.value = readProbesFrom(
      el,
      this.probes.stroke.value,
      this.probes.amplitude.value,
      this.probes.diameter.value,
      this.state.isCircular,
      this.state.isWavy,
      this.measuredRef.value,
    );
  }

  /* 官方 #syncWavyAmplitude：把「配置波幅与采样波幅的较大者」写回宿主，免得收平过程中高度跟着塌；只在真变了才写。 */
  reserveHeight() {
    const el = this.rootRef.value;
    if (!el) return;
    if (!this.state.isWavy) {
      el.style.removeProperty("--_linear-wavy-amplitude");
      return;
    }
    const configured = this.measuredRef.value.amplitude,
      next = `${Math.max(configured, this.amplitude.value ?? configured)}px`;
    if (el.style.getPropertyValue("--_linear-wavy-amplitude") !== next)
      el.style.setProperty("--_linear-wavy-amplitude", next);
  }

  /* 官方 #syncWavyAnimation：重绑节点 + 重置相位。 */
  bindSpinner() {
    this.start = undefined;
    this.nodes = { svg: null, active: null, track: null };
    const el = this.rootRef.value;
    if (
      !(
        this.state.isCircular &&
        this.state.isWavy &&
        this.state.indeterminate
      ) ||
      !el
    )
      return;
    this.nodes.svg = el.querySelector<SVGSVGElement>(".progress > svg");
    this.nodes.active = el.querySelector<SVGPathElement>(
      ".spinner.active-track",
    );
    this.nodes.track = el.querySelector<SVGPathElement>(".spinner.track");
  }

  /* 官方 #updateWavyIndeterminateSpinner：直接写 SVG 节点，不重渲染。 */
  frame(time: number) {
    if (this.start === undefined) this.start = time;
    const motion = circularWavyMotion(
      time - this.start,
      this.state.wavyCircleWaveCount(),
    );
    if (this.nodes.svg)
      this.nodes.svg.style.transform = `rotate(${motion.rotation}deg)`;
    if (this.nodes.active) {
      this.nodes.active.setAttribute("stroke-dasharray", motion.dashArray);
      this.nodes.active.setAttribute(
        "stroke-dashoffset",
        `${motion.dashOffset}`,
      );
      this.nodes.active.style.transform = `rotate(${motion.waveRotation}deg)`;
    }
    if (this.nodes.track)
      this.nodes.track.setAttribute(
        "d",
        this.state.drawArc({
          gap: this.measuredRef.value.strokeWidth * 2,
          startAngle: motion.sweep,
        }).path,
      );
  }

  /* 官方 #updateWavyAnimation：morph 采样 + spinner 帧驱动，静止即停。 */
  private tick = (t: number) => {
    if (this.reduced) {
      this.rafId = 0;
      return;
    }
    const time = t / 1000;
    if (this.amplitude.sample(time)) {
      this.reserveHeight();
      this.measuredRef.value = { ...this.measuredRef.value };
    }
    if (
      this.state.isCircular &&
      this.state.isWavy &&
      this.state.indeterminate
    ) {
      this.frame(time);
      this.rafId = requestAnimationFrame(this.tick);
    } else
      this.rafId = this.amplitude.animating
        ? requestAnimationFrame(this.tick)
        : 0;
  };

  /* #syncWavyAmplitude / #syncWavyAnimation：setTarget + 按需启动循环。 */
  ensureLoop() {
    if (!this.state.isWavy) {
      this.amplitude.reset();
      this.reserveHeight();
      return;
    }
    this.amplitude.reset();
    this.amplitude.setTarget(
      this.state.targetAmplitude(),
      performance.now() / 1000,
    );
    this.reserveHeight();
    if (
      !this.reduced &&
      (this.amplitude.animating ||
        (this.state.isCircular && this.state.indeterminate)) &&
      !this.rafId
    )
      this.rafId = requestAnimationFrame(this.tick);
  }

  /* 媒体偏好切换：停/续帧机，并把当前帧落到静止态。 */
  syncMotionPreference() {
    this.reduced = Boolean(this.mediaQuery?.matches);
    if (this.reduced) {
      if (this.rafId) cancelAnimationFrame(this.rafId);
      this.rafId = 0;
      this.start = undefined;
      this.ensureLoop();
      if (
        this.state.isCircular &&
        this.state.isWavy &&
        this.state.indeterminate
      )
        this.frame(0);
    } else this.ensureLoop();
  }

  stop() {
    this.mediaQuery?.removeEventListener("change", this.syncMotionPreference);
    if (this.rafId) cancelAnimationFrame(this.rafId);
  }
}
