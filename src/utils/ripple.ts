/* 全局涟漪属性：任何元素带上 ripple 属性就注入一层涟漪，按下时从触点扩开一圈光，
 * 颜色取表面文字色（currentColor），松开淡出。参数与 m3e-canvas 一致：
 * 扩散 0.42s、透明度 0.16 → 0.12、松开淡出 0.3s、圆直径按触点到最远角的距离算。
 * kima-* 宿主外面包着渲染根（按钮本体等），层注入渲染根里，圆角才 inherit 得对；
 * 普通元素注入它自己，[ripple] 规则负责给它定位。 */

const STYLE_ID = "kima-ripple-style";
const EASING = "cubic-bezier(0.2, 0, 0, 1)";
const GROW_MS = 420;
const FADE_MS = 300;

type RippleHost = HTMLElement & { __kimaRippleLayer?: HTMLElement; __kimaRippleListener?: boolean };

function ensureStyle() {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = [
    "[ripple] { position: relative; }",
    ".kima-ripple { position: absolute; inset: 0; overflow: hidden; border-radius: inherit; pointer-events: none; }",
    ".kima-ripple__circle { position: absolute; border-radius: 50%; background: currentColor; }",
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
    const done = () => {
      endWait = null;
      window.removeEventListener("pointerup", done);
      window.removeEventListener("pointercancel", done);
      circle
        .animate([{ opacity: 0.12 }, { opacity: 0 }], { duration: reduced ? 0 : FADE_MS, easing: EASING, fill: "forwards" })
        .onfinish = () => {
          circle.remove();
          layer.remove();
          if (el.__kimaRippleLayer === layer) delete el.__kimaRippleLayer;
        };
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

function sync(root: ParentNode) {
  if (root instanceof HTMLElement) {
    const host = root as RippleHost;
    if (host.hasAttribute("ripple")) attach(host);
    else if (host.__kimaRippleLayer) detach(host);
  }
  if (root.querySelectorAll) {
    root.querySelectorAll<HTMLElement>("[ripple]").forEach((el) => attach(el));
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
  }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["ripple"] });
}

startRippleAttr();