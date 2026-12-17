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
        group: relative.includes('/') ? relative.split('/')[0] : 'content',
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
  const attributes = props.map((property) => {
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
  });

  const emit = findCall('defineEmits')?.arguments[0];
  const events = !emit
    ? []
    : emit.type === 'ArrayExpression'
      ? emit.elements.map((node) => node.value)
      : emit.type === 'ObjectExpression'
        ? emit.properties.map((node) => node.key.name ?? node.key.value)
        : [];

  const template = descriptor.template?.content || '';
  const slots = [...new Set(
    [...template.matchAll(/<slot\b([^>]*)>/g)].map((match) => {
      const name = match[1].match(/(?:^|\s)(?::)?name\s*=\s*["']([^"']+)["']/);
      return name ? name[1] : 'default';
    }),
  )];

  const description = (source.match(/<!--\s*([^\n]+)/)?.[1] || filename).replace(/-->\s*$/, '').split(/调用示例[：:]/)[0].trim();
  const examples = source.match(/调用示例[：:]([\s\S]*?)-->/)?.[1]?.trim() || `<kima-${filename.replace('.ce.vue', '')} />`;

  return { attributes, events, slots, description, examples };
}
