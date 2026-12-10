import { describe, expect, it } from 'vitest';
import { init } from '../index.js';
import {
  splitCategoryLabel,
  splitCategorySegments,
} from './hierarchical-categories.js';

interface MockNode {
  tagName: string;
  id?: string;
  className: string;
  textContent: string | null;
  attrs: Map<string, string>;
  children: MockNode[];
  parentNode: MockNode | null;
  getAttribute(name: string): string | null;
  setAttribute(name: string, value: string): void;
  appendChild(child: MockNode): MockNode;
  replaceChildren(...nodes: MockNode[]): void;
  remove(): void;
  cloneNode(deep?: boolean): MockNode;
  querySelector(selector: string): MockNode | null;
  querySelectorAll(selector: string): MockNode[];
}

function createMockElement(
  tagName: string,
  options?: { className?: string; textContent?: string; href?: string },
): MockNode {
  const node: MockNode = {
    tagName: tagName.toUpperCase(),
    className: options?.className ?? '',
    textContent: options?.textContent ?? '',
    attrs: new Map<string, string>(),
    children: [],
    parentNode: null,
    getAttribute(name) {
      return this.attrs.get(name) ?? null;
    },
    setAttribute(name, value) {
      this.attrs.set(name, value);
    },
    appendChild(child) {
      if (child.tagName === '#FRAGMENT') {
        for (const grand of [...child.children]) {
          this.appendChild(grand);
        }
        return child;
      }
      if (child.parentNode) {
        const idx = child.parentNode.children.indexOf(child);
        if (idx !== -1) child.parentNode.children.splice(idx, 1);
      }
      child.parentNode = this;
      this.children.push(child);
      return child;
    },
    replaceChildren(...nodes) {
      for (const old of this.children) {
        old.parentNode = null;
      }
      this.children = [];
      for (const n of nodes) {
        this.appendChild(n);
      }
    },
    remove() {
      if (!this.parentNode) return;
      const idx = this.parentNode.children.indexOf(this);
      if (idx !== -1) this.parentNode.children.splice(idx, 1);
      this.parentNode = null;
    },
    cloneNode(deep = false) {
      const cloned = createMockElement(this.tagName, {
        className: this.className,
        textContent: this.textContent ?? '',
      });
      for (const [k, v] of this.attrs.entries()) {
        cloned.attrs.set(k, v);
      }
      if (deep) {
        for (const child of this.children) {
          cloned.appendChild(child.cloneNode(true));
        }
      }
      return cloned;
    },
    querySelector(selector) {
      return this.querySelectorAll(selector)[0] ?? null;
    },
    querySelectorAll(selector) {
      const result: MockNode[] = [];
      const parts = selector.trim().split(/\s+/);
      const matchesPart = (el: MockNode, part: string): boolean => {
        if (part.startsWith('.')) {
          return el.className.split(/\s+/).includes(part.slice(1));
        }
        return el.tagName.toLowerCase() === part.toLowerCase();
      };
      const walk = (el: MockNode, ancestors: MockNode[]) => {
        for (const child of el.children) {
          const lastPart = parts[parts.length - 1] ?? '';
          if (matchesPart(child, lastPart)) {
            if (parts.length === 1) {
              result.push(child);
            } else {
              let ancestorIdx = ancestors.length - 1;
              let partIdx = parts.length - 2;
              while (partIdx >= 0 && ancestorIdx >= 0) {
                const targetPart = parts[partIdx] ?? '';
                const anc = ancestors[ancestorIdx];
                if (anc && matchesPart(anc, targetPart)) {
                  partIdx -= 1;
                }
                ancestorIdx -= 1;
              }
              if (partIdx < 0) {
                result.push(child);
              }
            }
          }
          walk(child, [...ancestors, child]);
        }
      };
      walk(this, [this]);
      return result;
    },
  };

  if (options?.href) {
    node.setAttribute('href', options.href);
  }
  return node;
}

function createMockDocument(
  rootChildren: MockNode[],
  readyState: 'loading' | 'complete' = 'complete',
) {
  const head = createMockElement('head');
  const root = createMockElement('div');
  for (const child of rootChildren) {
    root.appendChild(child);
  }
  const listeners = new Map<string, Array<() => void>>();

  return {
    readyState,
    head,
    getElementById(id: string) {
      return head.children.find((el) => el.id === id) ?? null;
    },
    createElement(tag: string) {
      return createMockElement(tag);
    },
    createDocumentFragment() {
      return createMockElement('#FRAGMENT');
    },
    querySelectorAll(selector: string) {
      return root.querySelectorAll(selector);
    },
    addEventListener(event: string, cb: () => void) {
      const list = listeners.get(event) ?? [];
      list.push(cb);
      listeners.set(event, list);
    },
    triggerDOMContentLoaded() {
      this.readyState = 'complete';
      for (const cb of listeners.get('DOMContentLoaded') ?? []) {
        cb();
      }
    },
  };
}

describe('hierarchicalCategories', () => {
  it('splitCategoryLabel / splitCategorySegments がカテゴリー名と件数表記を分解すること', () => {
    expect(splitCategoryLabel('parent-child (12)')).toEqual({
      name: 'parent-child',
      suffix: ' (12)',
    });
    expect(splitCategorySegments('parent-child-grand', '-')).toEqual([
      'parent',
      'child',
      'grand',
    ]);
  });

  it('記事ヘッダー・アーカイブの parent と parent-child を親リンク統合して階層表示すること', () => {
    const entryHeader = createMockElement('div', { className: 'entry-header' });
    const categories = createMockElement('div', {
      className: 'entry-categories',
    });
    categories.appendChild(
      createMockElement('a', { textContent: 'parent', href: '/cat/parent' }),
    );
    categories.appendChild(
      createMockElement('a', {
        textContent: 'parent-child',
        href: '/cat/parent-child',
      }),
    );
    categories.appendChild(
      createMockElement('a', {
        textContent: 'other-sub',
        href: '/cat/other-sub',
      }),
    );
    entryHeader.appendChild(categories);

    const doc = createMockDocument([entryHeader]);
    init({ hierarchicalCategories: true }, doc as unknown as Document);
    // 2回呼んでも <style> は重複注入されないこと
    init({ hierarchicalCategories: true }, doc as unknown as Document);

    expect(doc.head.children).toHaveLength(1);
    expect(doc.head.children[0]?.id).toBe('hatena-blog-enhancer-styles');
    expect(doc.head.children[0]?.textContent).toContain(
      'span.hatena-enhancer-category-group { display: block; }',
    );

    expect(categories.children).toHaveLength(2);
    const group = categories.children[0];
    expect(group?.className).toBe('hatena-enhancer-category-group');
    expect(group?.children[0]?.textContent).toBe('parent');
    expect(group?.children[1]?.textContent).toBe(' > ');
    expect(group?.children[2]?.textContent).toBe('child');
    expect(categories.children[1]?.textContent).toBe('other > sub');
  });

  it('サイドバーカテゴリーをネストモード・非表示モードで変換できること', () => {
    const buildSidebar = () => {
      const mod = createMockElement('div', {
        className: 'hatena-module-category',
      });
      const ul = createMockElement('ul');
      const liParent = createMockElement('li');
      liParent.appendChild(
        createMockElement('a', { textContent: 'parent (5)', href: '/cat/p' }),
      );
      const liChild = createMockElement('li');
      liChild.appendChild(
        createMockElement('a', {
          textContent: 'parent-child (2)',
          href: '/cat/pc',
        }),
      );
      ul.appendChild(liParent);
      ul.appendChild(liChild);
      mod.appendChild(ul);
      return { mod, ul, liParent, liChild };
    };

    // nest モード
    const nestCase = buildSidebar();
    const docNest = createMockDocument([nestCase.mod]);
    init(
      { hierarchicalCategories: { sidebarMode: 'nest' } },
      docNest as unknown as Document,
    );
    expect(nestCase.ul.children).toHaveLength(1);
    const subUl = nestCase.liParent.children[1];
    expect(subUl?.className).toBe('hatena-enhancer-subcategory-list');
    expect(nestCase.liChild.querySelector('a')?.textContent).toBe('child (2)');

    // hide モード
    const hideCase = buildSidebar();
    const docHide = createMockDocument([hideCase.mod]);
    init(
      { hierarchicalCategories: { sidebarMode: 'hide' } },
      docHide as unknown as Document,
    );
    expect(hideCase.ul.children).toHaveLength(1);
    expect(hideCase.ul.children[0]).toBe(hideCase.liParent);
  });

  it('readyState が loading の場合は DOMContentLoaded 後に実行されること', () => {
    const archive = createMockElement('div', { className: 'archive-entries' });
    const cats = createMockElement('div', { className: 'categories' });
    cats.appendChild(createMockElement('a', { textContent: 'a-b' }));
    archive.appendChild(cats);

    const doc = createMockDocument([archive], 'loading');
    init({ hierarchicalCategories: true }, doc as unknown as Document);
    expect(cats.children[0]?.textContent).toBe('a-b');

    doc.triggerDOMContentLoaded();
    expect(cats.children[0]?.textContent).toBe('a > b');
  });
});
