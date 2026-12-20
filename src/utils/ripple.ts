/* 全局表面反馈属性，任何元素带上就有（两属性可单挂，各管各的）：
 * - ripple：按下时从触点扩开一圈光，颜色取表面文字色（currentColor），松开淡出；
 * - press-scale：按下缩到 0.97（m3e-canvas 的定义值），松开带一点过冲弹回，不带涟漪。
 * 涟漪参数与 m3e-canvas 一致：扩散 0.42s、透明度 0.16 → 0.12、松开淡出 0.3s、
 * 圆直径按触点到最远角的距离算。缩放的丝滑用 CSS 过渡做：按下短促（0.12s），
 * 松开用带回弹的缓动（0.25s），三端通用，不绑 Vue。
 * kima-* 宿主外面包着渲染根（按钮本体等）：涟漪层注入渲染根里圆角才 inherit 得对；
 * 缩放作用在宿主上（宿主设成 inline-block 才有盒子可缩放）。 */

const STYLE_ID = "kima-ripple-style";
const EASING = "cubic-bezier(0.2, 0, 0, 1)";
const GROW_MS = 420;
const FADE_MS = 300;
/** 按下每轴缩小的固定像素量：40px 的按钮上正好是 0.97，更大的组件只缩同样的像素。 */
const PRESS_PX = 1.2;

type RippleHost = HTMLElement & { __kimaRippleLayer?: HTMLElement; __kimaRippleListener?: boolean };

function ensureStyle() {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = [
    "[ripple] { position: relative; }",
    ".kima-ripple { position: absolute; inset: 0; overflow: hidden; border-radius: inherit; pointer-events: none; }",
    ".kima-ripple__circle { position: absolute; border-radius: 50%; background: currentColor; }",
    /* 按下每轴固定缩 1.2px（比例随元素尺寸算，inline transform 承载）；松开用带回弹的缓动弹回。 */
    "[press-scale] { transition: transform 0.25s cubic-bezier(0.34, 1.4, 0.64, 1); }",
    "@media (prefers-reduced-motion: reduce) {",
    "  [press-scale] { transition: none; }",
    "}",
  ].join("\n");
  document.head.append(style);
}

/* 圆要长到盖住整个表面：触点离最远的角有多远，直径就是它的两倍。 */
function rippleSize(w: number, h: number, x: number, y: number) {
  return 2 * Math.max(Math.hypot(x, y), Math.hypot(w - x, y), Math.hypot(x, h - y), Math.hypot(w - x, h - y));
}

function attach(el: RippleHost) {
  if (el.__kimaRippleListener || !el.isConnected) return;
  el.__kimaRippleListener = true;
  /* 宿主默认是 inline，inline 盒子没有变换可言：要缩放就给一个盒子。 */
  if (el.tagName.startsWith("KIMA-") && el.hasAttribute("press-scale")) {
    el.style.display = "inline-block";
  }

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let endWait: (() => void) | null = null;

  /* 按下时才决定表面、才建层：自定义元素的渲染根是异步出现的，挂载那一刻还摸不到；
   * kima-* 宿主注入渲染根里（圆角 inherit 才对），普通元素注入它自己。 */
  el.addEventListener("pointerdown", (event: PointerEvent) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    let surface: HTMLElement = el;
    if (el.tagName.startsWith("KIMA-") && el.children.length === 1 && el.firstElementChild) {
      surface = el.firstElementChild as HTMLElement;
    }
    const rect = surface.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const d = rippleSize(rect.width, rect.height, x, y);
    endWait?.();
    /* 缩放平衡：每轴固定缩 PRESS_PX 像素，比例随元素尺寸算——大组件不会缩得更猛。 */
    if (el.hasAttribute("press-scale")) {
      const size = el.getBoundingClientRect();
      const sx = size.width > 0 ? 1 - PRESS_PX / size.width : 0.97;
      const sy = size.height > 0 ? 1 - PRESS_PX / size.height : 0.97;
      /* 按压态走 inline transform/transition：宿主 class 归 Vue class 绑定管，
       * 命令式类会被绑定 patch 时整块覆写 className 抹掉（choice 圆角同款坑）。 */
      el.style.transition = reduced ? "none" : "transform 0.12s cubic-bezier(0.2, 0, 0, 1)";
      el.style.transform = `scale(${sx}, ${sy})`;
    }
    /* 两属性各管各的：ripple 属性才建涟漪层，press-scale 只负责缩放——
     * 开关轨道挂 press-scale 不挂 ripple，涟漪就只长在球里。 */
    let ripple: { layer: HTMLElement; circle: HTMLElement } | null = null;
    if (el.hasAttribute("ripple")) {
      el.__kimaRippleLayer?.remove();
      const layer = document.createElement("span");
      layer.className = "kima-ripple";
      layer.setAttribute("aria-hidden", "true");
      surface.append(layer);
      el.__kimaRippleLayer = layer;
      const circle = document.createElement("span");
      circle.className = "kima-ripple__circle";
      circle.style.cssText = `left:${x - d / 2}px;top:${y - d / 2}px;width:${d}px;height:${d}px`;
      layer.append(circle);
      circle.animate(
        [{ opacity: 0.16, transform: "scale(0)" }, { opacity: 0.12, transform: "scale(1)" }],
        { duration: reduced ? 0 : GROW_MS, easing: EASING, fill: "forwards" },
      );
      ripple = { layer, circle };
    }
    const done = () => {
      endWait = null;
      window.removeEventListener("pointerup", done);
      window.removeEventListener("pointercancel", done);
      el.style.transition = reduced ? "none" : "transform 0.25s cubic-bezier(0.34, 1.4, 0.64, 1)";
      el.style.transform = "";
      if (ripple) {
        const { layer, circle } = ripple;
        circle
          .animate([{ opacity: 0.12 }, { opacity: 0 }], { duration: reduced ? 0 : FADE_MS, easing: EASING, fill: "forwards" })
          .onfinish = () => {
            circle.remove();
            layer.remove();
            if (el.__kimaRippleLayer === layer) delete el.__kimaRippleLayer;
          };
      }
    };
    endWait = done;
    window.addEventListener("pointerup", done);
    window.addEventListener("pointercancel", done);
  });
}

function detach(el: RippleHost) {
  el.__kimaRippleLayer?.remove();
  delete el.__kimaRippleLayer;
}

const FEEDBACK_ATTRS = "[ripple], [press-scale]";

function sync(root: ParentNode) {
  if (root instanceof HTMLElement) {
    const host = root as RippleHost;
    if (host.hasAttribute("ripple") || host.hasAttribute("press-scale")) attach(host);
    else if (host.__kimaRippleLayer) detach(host);
  }
  if (root.querySelectorAll) {
    root.querySelectorAll<HTMLElement>(FEEDBACK_ATTRS).forEach((el) => attach(el));
  }
}

let started = false;

/** 启动全局涟漪属性：注入样式、扫一遍现有元素、之后用 MutationObserver 跟着 DOM 走。 */
export function startRippleAttr() {
  if (started || typeof document === "undefined") return;
  started = true;
  ensureStyle();
  sync(document.body);
  new MutationObserver((records) => {
    for (const record of records) {
      if (record.type === "attributes") sync(record.target as HTMLElement);
      record.addedNodes.forEach((node) => node instanceof HTMLElement && sync(node));
    }
  }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["ripple", "press-scale"] });
}

startRippleAttr();