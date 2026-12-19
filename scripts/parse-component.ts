/* 读取单个 .ce.vue 的公开信息：属性、事件、插槽、说明与示例。
 * docs 站和 React 包装生成共用这一份解析，避免两边规则不一致。
 * 组件用 `defineProps<{...}>()` 类型写法；属性类型、默认值从类型和 withDefaults 读取。 */
import { readdir } from 'node:fs/promises';
import { parse, babelParse } from 'vue/compiler-sfc';
import type * as t from '@babel/types';

export interface ComponentEntry {
  name: string;
  filename: string;
  relative: string;
  path: URL;
  group: string;
}

export interface Attribute {
  name: string;
  type: string;
  default: string;
}

export interface Variant {
  name: string;
  props: Record<string, unknown>;
  slots: Record<string, string>;
}

export interface ParsedComponent {
  attributes: Attribute[];
  events: string[];
  slots: string[];
  description: string;
  examples: string;
  variants: Variant[];
}

/** 递归收集 .ce.vue。 */
export async function collectComponents(folder: URL, prefix = ''): Promise<ComponentEntry[]> {
  const files: ComponentEntry[] = [];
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

const keyName = (key: t.Node): string => (key.type === 'Identifier' ? key.name : key.type === 'StringLiteral' ? key.value : '');

export function parseComponentSource(source: string, filename: string): ParsedComponent {
  const { descriptor } = parse(source);
  const script = descriptor.scriptSetup?.content || '';
  const ast = babelParse(script, { sourceType: 'module', plugins: ['typescript'] });
  const text = (node: t.Node | null | undefined) => (node ? script.slice(node.start!, node.end!) : '—');

  const calls: t.CallExpression[] = [];
  const visit = (node: t.Node | null | undefined) => {
    if (!node) return;
    if (node.type === 'CallExpression') {
      calls.push(node);
      node.arguments.forEach((arg) => visit(arg as t.Node));
    }
  };
  for (const statement of ast.program.body) {
    if (statement.type === 'ExpressionStatement') visit(statement.expression);
    if (statement.type === 'VariableDeclaration') statement.declarations.forEach((declaration) => visit(declaration.init));
  }
  const findCall = (name: string) => calls.find((node) => node.callee.type === 'Identifier' && node.callee.name === name);

  // withDefaults(defineProps<{...}>(), { ... }) 里的默认值。
  const defaultsNode = findCall('withDefaults')?.arguments[1];
  const defaults = new Map<string, string>();
  if (defaultsNode?.type === 'ObjectExpression') {
    for (const property of defaultsNode.properties) {
      if (property.type === 'ObjectProperty') defaults.set(keyName(property.key), text(property.value));
    }
  }

  const propsType = findCall('defineProps')?.typeParameters?.params[0];
  const members = propsType?.type === 'TSTypeLiteral' ? propsType.members : [];
  const props: Attribute[] = members.flatMap((member) => {
    if (member.type !== 'TSPropertySignature') return [];
    const name = keyName(member.key);
    const type = text(member.typeAnnotation?.typeAnnotation);
    return [{ name, type, default: defaults.get(name) ?? (type === 'boolean' ? 'false' : '—') }];
  });

  const model = findCall('defineModel');
  // defineModel<T>() 默认名 modelValue；defineModel<T>("open", {…}) 名字取字符串参数、选项取对象参数。
  const nameArg = model?.arguments[0];
  const modelName = nameArg?.type === 'StringLiteral' ? nameArg.value : 'modelValue';
  const optionsArg = model?.arguments.find((arg): arg is t.ObjectExpression => arg.type === 'ObjectExpression');
  const modelOptions = optionsArg?.properties ?? [];
  const modelDefault = modelOptions.find((node): node is t.ObjectProperty => node.type === 'ObjectProperty' && keyName(node.key) === 'default');
  const attributes: Attribute[] = [
    ...(model ? [{ name: modelName, type: text(model.typeParameters?.params[0]), default: text(modelDefault?.value) }] : []),
    ...props,
  ];

  // defineEmits<{ focus: [event: FocusEvent]; clear: [] }>()
  const emitsType = findCall('defineEmits')?.typeParameters?.params[0];
  const emitMembers = emitsType?.type === 'TSTypeLiteral' ? emitsType.members : [];
  const events = [
    ...(model ? [`update:${modelName}`] : []),
    ...emitMembers.flatMap((member) => (member.type === 'TSPropertySignature' ? [keyName(member.key)] : [])),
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
  let variants: Variant[] = [];
  const variantsText = comment.match(/效果[：:]([\s\S]*?)(?:\n\s*调用示例[：:]|$)/)?.[1]?.trim();
  if (variantsText) {
    try {
      const raw = JSON.parse(variantsText) as Record<string, Record<string, unknown> | null>;
      variants = Object.entries(raw).map(([name, spec]) => {
        const { slots: slotText, ...rest } = spec || {};
        return { name, props: rest, slots: (slotText as Record<string, string>) || {} };
      });
    } catch (error) {
      throw new Error(`Invalid 效果 JSON in ${filename}: ${(error as Error).message}`);
    }
  }

  return { attributes, events, slots, description, examples, variants };
}
