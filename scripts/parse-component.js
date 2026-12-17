/* 读取单个 .ce.vue 的公开信息：属性、事件、插槽、说明与示例。
 * docs 站和 React 包装生成共用这一份解析，避免两边规则不一致。 */
import { readdir } from 'node:fs/promises';
import { parse, babelParse } from 'vue/compiler-sfc';

/** 递归收集 .ce.vue，返回 { name, filename, relative, path, group }。 */
export async function collectComponents(folder, prefix = '') {
  const files = [];
  for (const entry of await readdir(folder, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      files.push(...await collectComponents(new URL(`${entry.name}/`, folder), `${prefix}${entry.name}/`));
      continue;
    }
    if (entry.name.endsWith('.ce.vue')) {
      const relative = `${prefix}${entry.name}`;
      files.push({
        name: entry.name.slice(0, -'.ce.vue'.length),
        filename: entry.name,
        relative,
        path: new URL(entry.name, folder),
        group: relative.includes('/') ? relative.split('/')[0] : '',
      });
    }
  }
  return files;
}

export function parseComponentSource(source, filename) {
  const { descriptor } = parse(source);
  const script = descriptor.scriptSetup?.content || '';
  const ast = babelParse(script, { sourceType: 'module' });
  const declarations = ast.program.body
    .filter((node) => node.type === 'VariableDeclaration')
    .flatMap((node) => node.declarations);
  const calls = [
    ...ast.program.body
      .filter((node) => node.type === 'ExpressionStatement' && node.expression.type === 'CallExpression')
      .map((node) => node.expression),
    ...declarations.map((node) => node.init).filter((node) => node?.type === 'CallExpression'),
  ];
  const findCall = (name) => calls.find((node) => node.callee?.name === name);

  const propsNode = findCall('defineProps')?.arguments[0];
  const props = propsNode?.type === 'ObjectExpression' ? propsNode.properties : [];
  const modelNode = findCall('defineModel')?.arguments[0];
  const modelOptions = modelNode?.type === 'ObjectExpression' ? modelNode.properties : [];
  const modelType = modelOptions.find((node) => node.key?.name === 'type')?.value;
  const modelDefault = modelOptions.find((node) => node.key?.name === 'default')?.value;
  const attributes = [
    ...(findCall('defineModel') ? [{
      name: 'modelValue',
      type: modelType ? script.slice(modelType.start, modelType.end) : '—',
      default: modelDefault ? script.slice(modelDefault.start, modelDefault.end) : '—',
    }] : []),
    ...props.map((property) => {
    const value = property.value;
    const type = value.type === 'ObjectExpression'
      ? value.properties.find((node) => node.key?.name === 'type')?.value
      : value;
    const initial = value.type === 'ObjectExpression'
      ? value.properties.find((node) => node.key?.name === 'default')?.value
      : null;
    return {
      name: property.key.name,
      type: type ? script.slice(type.start, type.end) : '—',
      default: initial ? script.slice(initial.start, initial.end) : type?.name === 'Boolean' ? 'false' : '—',
    };
    }),
  ];

  const emit = findCall('defineEmits')?.arguments[0];
  const events = [
    ...(findCall('defineModel') ? ['update:modelValue'] : []),
    ...(!emit
      ? []
      : emit.type === 'ArrayExpression'
        ? emit.elements.map((node) => node.value)
        : emit.type === 'ObjectExpression'
          ? emit.properties.map((node) => node.key.name ?? node.key.value)
          : []),
  ];

  const template = descriptor.template?.content || '';
  const slots = [...new Set(
    [...template.matchAll(/<slot\b([^>]*)>/g)].map((match) => {
      const name = match[1].match(/(?:^|\s)(?::)?name\s*=\s*["']([^"']+)["']/);
      return name ? name[1] : 'default';
    }),
  )];

  const comment = source.match(/^\s*<!--([\s\S]*?)-->/)?.[1] || '';
  const description = (comment.split('\n')[0] || filename).replace(/-->\s*$/, '').split(/调用示例[：:]|效果[：:]/)[0].trim();
  const examples = comment.match(/调用示例[：:]([\s\S]*?)(?:\n\s*效果[：:]|$)/)?.[1]?.trim() || `<kima-${filename.replace('.ce.vue', '')} />`;

  // 效果清单：顶部注释里「效果：」后面写一个 JSON 对象，键是效果名，值是传给组件的属性（可选 slots 写插槽文字）。
  let variants = [];
  const variantsText = comment.match(/效果[：:]([\s\S]*?)(?:\n\s*调用示例[：:]|$)/)?.[1]?.trim();
  if (variantsText) {
    try {
      const raw = JSON.parse(variantsText);
      variants = Object.entries(raw).map(([name, spec]) => {
        const { slots: slotText, ...props } = spec || {};
        return { name, props, slots: slotText || {} };
      });
    } catch (error) {
      throw new Error(`Invalid 效果 JSON in ${filename}: ${error.message}`);
    }
  }

  return { attributes, events, slots, description, examples, variants };
}
