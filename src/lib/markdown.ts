import type { Element, ElementContent } from 'hast';
import { defineHastPlugin } from 'satteri';
import type { ShikiTransformer } from 'shiki';
import { toLang, ui } from '../i18n';

const CONFIG_LANGS = ['json', 'jsonc', 'yaml', 'yml', 'toml', 'ini', 'xml'];

const CALLOUTS: Record<string, 'warning' | 'tip'> = { WARNING: 'warning', TIP: 'tip' };

const labels = (file: URL | undefined) => ui[toLang(file?.pathname.split('/').at(-2))];

const el = (tagName: string, className: string, children: ElementContent[] = []): Element => ({
  type: 'element',
  tagName,
  properties: { className: [className] },
  children,
});

const text = (value: string): ElementContent => ({ type: 'text', value });

export const typeNames: ShikiTransformer = {
  name: 'type-names',
  tokens(lines) {
    if (this.options.lang !== 'csharp') return;
    return lines.map((line) =>
      line.flatMap((token) => {
        if (token.color !== 'var(--text)') return [token];
        let offset = token.offset;
        return token.content
          .split(/(?<![\w.])([A-Z]\w*)(?=\.)/)
          .map((content, index) => {
            const part = { ...token, content, offset, color: index % 2 ? 'var(--green)' : token.color };
            offset += content.length;
            return part;
          })
          .filter((part) => part.content);
      }),
    );
  },
};

export const codeFrame: ShikiTransformer = {
  name: 'code-frame',
  root(root) {
    const lang = this.options.lang;
    const title = this.options.meta?.__raw?.match(/title="([^"]+)"/)?.[1] ?? lang;
    const button = el('button', 'copy', []);
    button.properties = { ...button.properties, type: 'button', hidden: true };
    const figure = el('figure', 'code', [
      el('figcaption', 'code-bar', [el('span', 'code-title', [text(title)]), button]),
      root.children[0] as Element,
    ]);
    if (CONFIG_LANGS.includes(lang)) figure.properties.className = ['code', 'code-config'];
    root.children = [figure];
  },
};

const isElement = (node: ElementContent): node is Element => node.type === 'element';

const flowStep = (item: Element): Element => {
  const label = item.children.find(isElement);
  if (!label) return item;
  const step = el('li', 'flow-step', [
    el('div', 'flow-label', [label]),
    el('div', 'flow-body', item.children.slice(item.children.indexOf(label) + 1)),
  ]);
  if (label.tagName === 'em') step.properties.className = ['flow-step', 'flow-alert'];
  return step;
};

export const flows = defineHastPlugin({
  name: 'flows',
  element: {
    filter: ['blockquote'],
    visit(node, ctx) {
      const [marker, list] = node.children.filter(isElement);
      if (list?.tagName !== 'ol' || ctx.textContent(marker).trim() !== '[!FLOW]') return;
      const flow = el('ol', 'flow', list.children.filter(isElement).map(flowStep));
      flow.properties.role = 'list';
      return flow;
    },
  },
});

export const callouts = defineHastPlugin({
  name: 'callouts',
  element: {
    filter: ['blockquote'],
    visit(node, ctx) {
      const first = node.children.find((child) => child.type === 'element');
      const lead = first?.children[0];
      if (!first || lead?.type !== 'text') return;
      const marker = lead.value.match(/^\[!(\w+)\]\s*/);
      const callout = marker && CALLOUTS[marker[1]];
      if (!callout) return;
      const paragraph: Element = {
        ...first,
        children: [text(lead.value.slice(marker[0].length)), ...first.children.slice(1)],
      };
      const body = node.children.map((child) => (child === first ? paragraph : child));
      const box = el('div', 'callout', [
        el('div', 'callout-label', [text(labels(ctx.fileURL)[callout])]),
        el('div', 'callout-body', body),
      ]);
      box.properties = { className: ['callout', `callout-${callout}`], role: 'note' };
      return box;
    },
  },
});

export const checklists = defineHastPlugin({
  name: 'checklists',
  element: {
    filter: ['input'],
    visit(node, ctx) {
      if (node.properties.type !== 'checkbox') return;
      const done = Boolean(node.properties.checked);
      const box = el('span', 'check');
      box.properties = { className: done ? ['check', 'check-done'] : ['check'], ariaHidden: 'true' };
      ctx.replaceNode(node, [box, el('span', 'sr-only', [text(done ? labels(ctx.fileURL).done : labels(ctx.fileURL).todo)])]);
    },
  },
});

export const copyLabels = defineHastPlugin({
  name: 'copy-labels',
  element: {
    filter: ['button'],
    visit(node, ctx) {
      ctx.appendChild(node, text(labels(ctx.fileURL).copy));
    },
  },
});
