/* 进度渲染状态：mode/variant 状态机 + 根变量 + 渲染几何 computed（纯 Vue 反应式，无 DOM；探针/帧机在 progress-runtime.ts）。
 * 官方对应：LinearProgressIndicatorElement / CircularProgressIndicatorElement 的 render 派生值。 */
import { computed, getCurrentInstance, useAttrs, useId, type Ref } from "vue";
import { useRadius } from "./radius.ts";
import {
  wavyProgress,
  wavyAmplitudeTarget,
  linearWavyPath,
  createCircularProgressCircle,
  circularProgressSizeToDegrees,
  circularProgressArc,
  circularWavyWaveCount,
  createCircularWavyGeometry,
  circularWavyPath,
  type WavyAmplitude,
} from "./progress-geometry.ts";
import type { ProgressMeasured } from "./progress-runtime.ts";

export interface ProgressProps {
  size?: number;
  value?: number;
  max?: number;
  mode?:
    | "determinate"
    | "indeterminate"
    | "buffer"
    | "query"
    | "circular"
    | "loading";
  indeterminate?: boolean;
  bufferValue?: number;
  variant?: "flat" | "wavy" | "contained" | "uncontained";
  pullProgress?: number | null;
  label?: string;
  showValue?: boolean;
  thickness?: number;
  radius?: string | number | null;
}

export function useProgressState(
  props: ProgressProps,
  measured: Ref<ProgressMeasured>,
  wavyAmplitude: WavyAmplitude,
) {
  const { radiusStyle } = useRadius(() => props.radius);

  /* ---- attrs / 根类名 / pulling ---- */
  const attrs = useAttrs();
  const isCustomElement = Boolean(
    (getCurrentInstance() as unknown as { ce?: boolean } | null)?.ce,
  );
  const forwardedAttrs = computed(() =>
    isCustomElement ? { ...attrs, id: undefined } : attrs,
  );
  const ariaLabel = computed(
    () =>
      (attrs["aria-label"] as string | undefined) || props.label || undefined,
  );
  const baseId = `kima-progress-${useId()}`;
  const rootClass = computed(() => [
    isCircular.value
      ? "kima-progress--circular"
      : isLoading.value
        ? "kima-progress--loading"
        : "kima-progress--linear",
    `kima-progress--${variant.value}`,
    isCircular.value || isLoading.value
      ? { "kima-progress--indeterminate": indeterminate.value }
      : `kima-progress--${linearMode.value}`,
  ]);
  const pulling = computed(() => {
    const pull = props.pullProgress ?? null;
    return pull !== null && !Number.isNaN(pull);
  });

  /* ---- mode/variant 状态机（非法值回落官方默认；loading 的 variant 域是 contained/uncontained） ---- */
  const isCircular = computed(() => props.mode === "circular");
  const isLoading = computed(() => props.mode === "loading");
  const variant = computed(() =>
    isLoading.value
      ? props.variant === "contained" || props.variant === "uncontained"
        ? props.variant
        : "uncontained"
      : props.variant === "flat" || props.variant === "wavy"
        ? props.variant
        : "flat",
  );
  const isWavy = computed(() => variant.value === "wavy");
  const linearMode = computed(() => {
    const m = props.mode;
    return m === "determinate" ||
      m === "indeterminate" ||
      m === "buffer" ||
      m === "query"
      ? m
      : props.indeterminate
        ? "indeterminate"
        : "determinate";
  });
  const indeterminate = computed(() =>
    isLoading.value
      ? true
      : isCircular.value
        ? (props.indeterminate ?? false)
        : linearMode.value === "indeterminate" || linearMode.value === "query",
  );
  const safeMax = computed(() => {
    const m = props.max ?? 100;
    return Number.isFinite(m) && m > 0 ? m : 100;
  });
  const clampedValue = computed(() =>
    Math.max(0, Math.min(props.value ?? 0, safeMax.value)),
  );
  const safeBufferValue = computed(() =>
    Math.max(0, Math.min(props.bufferValue ?? 0, safeMax.value)),
  );
  const wavyProgressValue = computed(() =>
    wavyProgress(clampedValue.value, safeMax.value),
  );
  const isDeterminateLike = computed(
    () => linearMode.value === "determinate" || linearMode.value === "buffer",
  );
  const showPrimary = computed(
    () =>
      !(
        (linearMode.value === "determinate" || linearMode.value === "buffer") &&
        clampedValue.value <= 0
      ),
  );
  const showSecondary = computed(
    () => linearMode.value !== "buffer" || safeBufferValue.value > 0,
  );
  const showStop = computed(
    () =>
      (linearMode.value === "determinate" || linearMode.value === "buffer") &&
      clampedValue.value > 0,
  );

  /* 根 style：thickness 只写当前模式的 token；size 给显式直径；圆心数值字号基准 = 内径。 */
  const rootStyle = computed(() => ({
    ...(props.thickness == null
      ? {}
      : {
          [isCircular.value
            ? "--kima-progress-circular-thickness"
            : "--kima-progress-linear-thickness"]: `${props.thickness}px`,
        }),
    ...(isCircular.value && props.size
      ? {
          "--kima-progress-circular-flat-diameter": `${props.size}px`,
          "--kima-progress-circular-wavy-diameter": `${props.size}px`,
        }
      : {}),
    ...(isCircular.value && measured.value.diameter > 0
      ? {
          "--_circular-inner": `${Math.max(0, measured.value.diameter - measured.value.strokeWidth * 2)}px`,
        }
      : {}),
  }));
  const progressVars = computed<Record<string, string>>(() => ({
    "--_translate-x": `-${(clampedValue.value / safeMax.value) * measured.value.width}px`,
    "--_value": `${(clampedValue.value / safeMax.value) * 100}%`,
    "--_buffer-value": `${(safeBufferValue.value / safeMax.value) * 100}%`,
  }));

  /* ---- 几何包装（unit 星形几何按 waveCount 缓存） ---- */
  let geometryCache: ReturnType<typeof createCircularWavyGeometry> | null =
    null;
  let geometryWaveCount = 0;
  const computeCircle = (padding: number) =>
    createCircularProgressCircle(
      measured.value.diameter,
      measured.value.strokeWidth,
      variant.value,
      padding,
    );
  const sizeToDegrees = (size: number, padding = measured.value.amplitude) =>
    circularProgressSizeToDegrees(size, computeCircle(padding).r);
  const drawArc = (o: {
    padding?: number;
    startAngle?: number;
    endAngle?: number;
    gap?: number;
  }) =>
    circularProgressArc(
      measured.value.diameter,
      measured.value.strokeWidth,
      variant.value,
      { padding: measured.value.amplitude, ...o },
    );
  const wavyCircleWaveCount = () =>
    circularWavyWaveCount(
      measured.value.diameter,
      measured.value.strokeWidth,
      measured.value.wavelength,
    );
  const targetAmplitude = () =>
    wavyAmplitudeTarget(
      wavyProgressValue.value,
      measured.value.amplitude,
      indeterminate.value,
    );
  function drawWavyPath() {
    if (measured.value.diameter === 0 || measured.value.strokeWidth === 0)
      return { path: "", viewBox: "0 0 0 0" };
    const circle = computeCircle(0),
      waveCount = wavyCircleWaveCount();
    if (!geometryCache || geometryWaveCount !== waveCount) {
      geometryCache = createCircularWavyGeometry(waveCount);
      geometryWaveCount = waveCount;
    }
    return {
      path: circularWavyPath(
        geometryCache,
        circle.r,
        circle.cx,
        (wavyAmplitude.value ?? targetAmplitude()) / 1.6,
      ),
      viewBox: `0 0 ${measured.value.diameter} ${measured.value.diameter}`,
    };
  }

  /* ---- 线形渲染 ---- */
  const hasWave = computed(
    () =>
      isWavy.value &&
      measured.value.strokeWidth > 0 &&
      measured.value.wavelength > 0,
  );
  /* determinate 波形按「满宽 + 3λ」生成（值过渡期间右缘不跳），indeterminate/query 全宽。 */
  const waveGeometry = computed(() => {
    if (!hasWave.value) return { path: "", viewBox: "0 0 0 0", height: 0 };
    const width =
      linearMode.value === "indeterminate" || linearMode.value === "query"
        ? measured.value.width
        : measured.value.width + measured.value.wavelength * 3;
    return linearWavyPath({
      width,
      strokeWidth: measured.value.strokeWidth,
      configuredAmplitude: measured.value.amplitude,
      amplitude: wavyAmplitude.value ?? targetAmplitude(),
      wavelength: measured.value.wavelength,
    });
  });
  const waveSvgAttrs = computed(() => ({
    width: waveGeometry.value.viewBox.split(" ")[2],
    height: waveGeometry.value.height,
    viewBox: waveGeometry.value.viewBox,
  }));
  const waveRectAttrs = computed(() => ({
    width: waveGeometry.value.viewBox.split(" ")[2],
    height: waveGeometry.value.height,
  }));
  /* SVG 描边属性捆绑（v-bind 对象键即属性名，SVG 属性名带连字符）。 */
  const wavePathAttrs = computed(() => ({
    stroke: "currentColor",
    "stroke-width": measured.value.strokeWidth,
    fill: "none",
    "stroke-linecap": "round" as const,
  }));
  const circlePathAttrs = computed(() => ({
    stroke: "currentColor",
    "stroke-width": measured.value.strokeWidth,
    fill: "none",
    "stroke-linecap": "round" as const,
    "stroke-linejoin": "round" as const,
  }));
  const showValue = computed(() => props.showValue ?? false);
  /* morph 收平到 0 波幅才换完成条（官方 amplitude 归零语义）。 */
  const completeWave = computed(
    () =>
      hasWave.value &&
      isDeterminateLike.value &&
      safeMax.value > 0 &&
      clampedValue.value >= safeMax.value &&
      wavyAmplitude.value === 0,
  );
  const waveSvgVisible = computed(
    () => hasWave.value && isDeterminateLike.value && !completeWave.value,
  );

  /* ---- 圆环渲染（flat/wavy 确定态合并：flat 双弧，wavy morph 星形 dash + 弧 track） ---- */
  const circular = computed(() => {
    const sw = measured.value.strokeWidth,
      minDegrees = sizeToDegrees(sw * 2);
    if (isWavy.value) {
      const degrees = wavyProgressValue.value * 360;
      return {
        degrees,
        minDegrees,
        progress: wavyProgressValue.value,
        amplitude: wavyAmplitude.value ?? targetAmplitude(),
        dash: `${wavyProgressValue.value * 100} ${(1 - wavyProgressValue.value) * 100}`,
        active: drawWavyPath(),
        inactive: drawArc({
          gap: degrees > 0 ? sw * 2 : 0,
          startAngle: degrees,
          endAngle: 360,
        }),
      };
    }
    let degrees = (clampedValue.value / safeMax.value) * 360;
    if (degrees > 0) degrees = Math.max(0, minDegrees, degrees);
    return {
      degrees,
      minDegrees,
      progress: 0,
      amplitude: 0,
      dash: undefined,
      active: drawArc({ gap: degrees < 360 ? sw : 0, endAngle: degrees }),
      inactive: drawArc({
        gap: degrees > 0 ? sw : 0,
        startAngle: degrees,
        endAngle: 360,
      }),
    };
  });
  const flatIndeterminate = computed(
    () => isCircular.value && variant.value === "flat" && indeterminate.value,
  );
  const wavyIndeterminate = computed(
    () => isCircular.value && isWavy.value && indeterminate.value,
  );
  const circularFlatIndeterminate = computed(() => ({
    left: drawArc({
      startAngle: -45,
      endAngle: 90 + measured.value.strokeWidth,
    }),
    right: drawArc({ startAngle: -measured.value.strokeWidth, endAngle: 135 }),
  }));
  const circleSvgAttrs = computed(() => ({
    width: measured.value.diameter,
    height: measured.value.diameter,
  }));
  const circularSvgAttrs = computed(() => ({
    viewBox: circular.value.active.viewBox,
  }));
  const waveDuration = computed(() => `${wavyCircleWaveCount()}s`);

  /* ---- 模板 binds：属性打包成对象，元素只留 v-if + v-bind（prettier 会把多属性元素拆行） ---- */
  const primaryBind = { class: "primary" },
    gapBind = { class: "gap" },
    stopBind = { class: "stop" },
    secondaryBind = { class: "secondary" },
    bufferBind = { class: "buffer" },
    trackBind = { class: "track" },
    completeBind = { class: "complete" },
    spinnerBind = { class: "spinner" },
    leftBind = { class: "left" },
    rightBind = { class: "right" },
    wrapperBind = { class: "kima-progress__loading-wrapper" },
    activeBind = { class: "kima-progress__loading-active" },
    strokeBind = { class: "stroke", "aria-hidden": "true" as const },
    awBind = {
      class: "amplitude-and-wavelength",
      "aria-hidden": "true" as const,
    },
    diameterBind = {
      class: "diameter-and-stroke",
      "aria-hidden": "true" as const,
    },
    contentBind = { class: "content" };
  const rootBind = computed(() => ({
    class: ["kima-progress", rootClass.value],
    role: "progressbar",
    "aria-valuemin": 0,
    "aria-valuenow": indeterminate.value ? undefined : clampedValue.value,
    "aria-valuemax": safeMax.value,
    "aria-label": ariaLabel.value,
    ...forwardedAttrs.value,
    style: [radiusStyle.value, rootStyle.value],
  }));
  const progressBind = computed(() => ({
    class: "progress",
    "aria-hidden": "true" as const,
    style: progressVars.value,
  }));
  const waveSvgBind = computed(() => ({
    class: "wave",
    ...waveSvgAttrs.value,
  }));
  const wavePathBind = computed(() => ({
    class: "wave-path",
    d: waveGeometry.value.path,
    ...wavePathAttrs.value,
  }));
  const trackRectBind = computed(() => ({
    class: "track",
    width: "100%",
    height: measured.value.strokeWidth,
    fill: "currentColor",
  }));
  const gMaskBind = computed(() => ({ mask: `url(#${baseId}-mask)` }));
  const gMaskInvBind = computed(() => ({
    mask: `url(#${baseId}-mask-inverse)`,
  }));
  /* 线形 wavy 不定态双 mask：rect 尺寸/颜色全进对象，模板 v-for 铺。 */
  const waveMasks = computed(() => {
    const rect = (fill: string, cls?: string) => ({
      ...waveRectAttrs.value,
      fill,
      class: cls,
    });
    return [
      {
        mask: {
          id: `${baseId}-mask`,
          maskUnits: "userSpaceOnUse",
          ...waveSvgAttrs.value,
        },
        rects: [
          rect("black"),
          rect("white", "primary"),
          rect("white", "secondary"),
        ],
      },
      {
        mask: {
          id: `${baseId}-mask-inverse`,
          maskUnits: "userSpaceOnUse",
          ...waveSvgAttrs.value,
        },
        rects: [
          rect("white"),
          rect("black", "primary"),
          rect("black", "secondary"),
        ],
      },
    ];
  });
  const circleSvgBind = computed(() => ({
    class: "circle",
    ...circleSvgAttrs.value,
  }));
  const circularSvgBind = circularSvgAttrs;
  const circlePathBindL = computed(() => ({
    class: "active-track",
    d: circularFlatIndeterminate.value.left.path,
    ...circlePathAttrs.value,
  }));
  const circlePathBindR = computed(() => ({
    class: "active-track",
    d: circularFlatIndeterminate.value.right.path,
    ...circlePathAttrs.value,
  }));
  const wavyActiveBind = computed(() => ({
    class: "spinner active-track",
    d: circular.value.active.path,
    pathLength: 100,
    "stroke-dasharray": "10 90",
    style: { "transform-origin": "center" },
    ...circlePathAttrs.value,
  }));
  const wavyTrackBind = computed(() => ({
    class: "spinner track",
    ...circlePathAttrs.value,
  }));
  const gDetBind = { class: "active-track" };
  const detPathBind = computed(() => ({
    class: { wave: isWavy.value && circular.value.amplitude > 0 },
    style: { "--_circular-wave-duration": waveDuration.value },
    d: circular.value.active.path,
    pathLength: 100,
    "stroke-dasharray": circular.value.dash,
    ...circlePathAttrs.value,
  }));
  const detTrackBind = computed(() => ({
    class: "track",
    d: circular.value.inactive.path,
    ...circlePathAttrs.value,
  }));
  const loadingBind = computed(() => ({
    class: {
      "kima-progress__loading": true,
      "kima-progress__loading--animate": !pulling.value,
      "kima-progress__loading--pull": pulling.value,
    },
  }));

  return {
    radiusStyle,
    attrs,
    forwardedAttrs,
    ariaLabel,
    baseId,
    rootClass,
    pulling,
    primaryBind,
    gapBind,
    stopBind,
    secondaryBind,
    bufferBind,
    trackBind,
    completeBind,
    spinnerBind,
    leftBind,
    rightBind,
    wrapperBind,
    activeBind,
    strokeBind,
    awBind,
    diameterBind,
    contentBind,
    rootBind,
    progressBind,
    waveSvgBind,
    wavePathBind,
    trackRectBind,
    gMaskBind,
    gMaskInvBind,
    waveMasks,
    circleSvgBind,
    circularSvgBind,
    circlePathBindL,
    circlePathBindR,
    wavyActiveBind,
    wavyTrackBind,
    gDetBind,
    detPathBind,
    detTrackBind,
    loadingBind,
    isCircular,
    isLoading,
    variant,
    isWavy,
    linearMode,
    indeterminate,
    safeMax,
    clampedValue,
    safeBufferValue,
    wavyProgressValue,
    isDeterminateLike,
    showPrimary,
    showSecondary,
    showStop,
    rootStyle,
    progressVars,
    hasWave,
    waveGeometry,
    waveSvgAttrs,
    waveRectAttrs,
    wavePathAttrs,
    circlePathAttrs,
    showValue,
    completeWave,
    waveSvgVisible,
    circular,
    flatIndeterminate,
    wavyIndeterminate,
    circularFlatIndeterminate,
    circleSvgAttrs,
    circularSvgAttrs,
    waveDuration,
    drawArc,
    wavyCircleWaveCount,
    targetAmplitude,
  };
}
