// Shell state: 受控值归调用方所有；CE 属性在非受控时随交互同步（见 utils/model.js）。
import { useModelState } from './model.js';

export function useShellModel(props, key, emit) {
  return useModelState(props, key, emit);
}

export function useMenuChecks(props, emit) {
  const [checked, update] = useShellModel(props, 'checked', emit);
  function check(item, value) {
    const key = item.type === 'radio' ? (item.group || 'default') : item.value;
    const next = { ...checked.value, [key]: value };
    update(next);
    emit('check', next, item);
  }
  return { checked, check };
}
// useNarrow 已随 sidebar 裁撤移除（无消费者）。需要时从 git 历史找回。
export const navKey = (item) => String(item.value ?? item.href ?? item.label);
export function navContains(item, value) { return navKey(item) === value || (item.children || []).some((child) => navContains(child, value)); }
