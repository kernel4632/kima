/* 受控状态共用核心（Issue #20）：外部显式传入的值是唯一权威，内部只发更新请求。
 *
 * 判定「显式传入」不能看值真假——`:open="false"` 也是传了；也不能只看 props 值：
 * Boolean prop 缺省会被 Vue cast 成 false，和显式 false 无法区分。
 *
 * 普通 Vue（v-model 语义）：看当前 vnode 的原始 props 里有没有该 key
 * （kebab 写法也算，值 undefined 视同没传）。vnode.props 只有父级传的键、
 * 内部永远不写，读取时现判；父级中途补传也能立刻转受控。一旦接管即保持：
 * 调用方显式给过一次，这个状态就归调用方所有。
 *
 * 自定义元素（light DOM）没有 v-model 闭环：attribute / property 天生只表达
 * 「值」，不能表达「是否托管」。README 给原生用户的约定是 `el.open = true`
 * / 移除 attribute，组件自管 + 事件通知（`<details open>` 同款）；把它当受控
 * 会让自动关闭、堆叠驱逐这类组件自身的时序失效（snackbar 就是靠 watcher 里
 * 的 leaveSnackbar 空出堆叠位）。所以 CE 永远走非受控分支（保持历史行为：
 * 写本地缓存、回写宿主 property、emit），受控语义只属于 Vue 宿主。
 *
 * 非受控时：写本地缓存、同步 CE 宿主 property、emit。
 * 受控时：update() 只 emit，本地值完全由 prop 驱动，不写宿主 property
 * （写了会把外部状态改掉，再点一次就出现「父级 true、组件 false」的错位）。
 */
import { computed, getCurrentInstance, ref, shallowRef, useHost, watch } from "vue";

const hyphenate = (key) => key.replace(/[A-Z]/g, (char) => `-${char.toLowerCase()}`);

/**
 * 受控 / 非受控双模状态。
 * @param {object} props 组件 props（reactive）
 * @param {string} key 状态键（open / modelValue / checked …）
 * @param {(event: string, ...args: any[]) => void} emit
 * @param {{ clone?: (value: any) => any, deep?: boolean,
 *           claim?: (value: any, declared: boolean) => boolean }} options
 *   clone：写入缓存前复制（数组 / 对象）；deep：跟随 prop 的深层改动；
 *   claim：把「显式传入」细化为「显式传入且值有效」（morph-field 用 null 表示未接管）。
 * @returns {[import("vue").ComputedRef, (value: any) => void]}
 */
export function useModelState(props, key, emit, {
  clone = (value) => value,
  deep = false,
  claim = (value, declared) => declared,
} = {}) {
  const instance = getCurrentInstance();
  const host = instance?.ce ? useHost() : null;
  const attr = hyphenate(key);
  const local = shallowRef(clone(props[key]));

  /* 外部是否已经声明接管：普通 Vue 看 vnode props；CE 恒为 false（见文件头）。 */
  function declared() {
    if (host) return false;
    const raw = instance?.vnode?.props;
    if (!raw) return false;
    const name = Object.hasOwn(raw, key) ? key : Object.hasOwn(raw, attr) ? attr : null;
    return name !== null && raw[name] !== undefined;
  }

  /* 接管一旦成立就保持：调用方显式给过，状态归调用方。 */
  const taken = ref(claim(props[key], declared()));
  function controlled() {
    if (!taken.value && declared()) taken.value = true;
    return claim(props[key], taken.value);
  }

  const value = computed(() => (claim(props[key], taken.value) ? props[key] : local.value));

  /* prop 变化只有两个来源：父级改值（受控跟随）或内部写 CE 宿主的回声（已同步过）。
   * 两种情况都只需把本地缓存对齐；受控归属在 watcher 里补记一次。 */
  watch(() => props[key], (next) => {
    if (!taken.value && declared()) taken.value = true;
    local.value = clone(next);
  }, { deep });

  function update(next) {
    if (controlled()) {
      // 受控：只发请求，不碰本地缓存和宿主 property。
      if (Object.is(props[key], next)) return false;
      emit(`update:${key}`, clone(next));
      return true;
    }
    if (Object.is(local.value, next)) return false;
    const copy = clone(next);
    local.value = copy;
    // 非受控：公开 property 跟随交互，外部重新写入初始值也能触发更新。
    if (host) host[key] = copy;
    emit(`update:${key}`, clone(next));
    return true;
  }

  return [value, update];
}
