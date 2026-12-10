export interface HierarchicalCategoriesOptions {
  /** 親子カテゴリー名の区切り文字（デフォルト: '-'） */
  delimiter?: string;
  /** 表示上の階層セパレータ（デフォルト: ' > '） */
  separator?: string;
  /** 同一コンテナ内で親と子（parent と parent-child）が両方ある場合、親リンクを統合するか（デフォルト: true） */
  dedupeParent?: boolean;
  /** 記事ヘッダー・アーカイブのカテゴリーコンテナセレクタ */
  entryCategoryContainers?: string[];
  /** サイドバーカテゴリーモジュールのセレクタ（デフォルト: '.hatena-module-category'） */
  sidebarSelector?: string;
  /** サイドバーの子カテゴリーの扱い（デフォルト: 'nest'） */
  sidebarMode?: 'nest' | 'hide' | 'none';
}

export interface ResolvedHierarchicalCategoriesOptions {
  delimiter: string;
  separator: string;
  dedupeParent: boolean;
  entryCategoryContainers: string[];
  sidebarSelector: string;
  sidebarMode: 'nest' | 'hide' | 'none';
}

export const DEFAULT_ENTRY_CATEGORY_CONTAINERS = [
  '.entry-header .entry-categories',
  '.archive-entries .categories',
];

export const DEFAULT_SIDEBAR_SELECTOR = '.hatena-module-category';
export const STYLE_ELEMENT_ID = 'hatena-blog-enhancer-styles';

function ensureCategoryStyles(doc: Document): void {
  if (!doc.head) return;
  if (
    typeof doc.getElementById === 'function' &&
    doc.getElementById(STYLE_ELEMENT_ID)
  ) {
    return;
  }
  const style = doc.createElement('style');
  style.id = STYLE_ELEMENT_ID;
  style.textContent = 'span.hatena-enhancer-category-group { display: block; }';
  doc.head.appendChild(style);
}

export function resolveHierarchicalCategoriesOptions(
  option?: boolean | HierarchicalCategoriesOptions,
): ResolvedHierarchicalCategoriesOptions | null {
  if (!option) return null;
  const opts = typeof option === 'object' ? option : {};
  return {
    delimiter: opts.delimiter ?? '-',
    separator: opts.separator ?? ' > ',
    dedupeParent: opts.dedupeParent ?? true,
    entryCategoryContainers:
      opts.entryCategoryContainers ?? DEFAULT_ENTRY_CATEGORY_CONTAINERS,
    sidebarSelector: opts.sidebarSelector ?? DEFAULT_SIDEBAR_SELECTOR,
    sidebarMode: opts.sidebarMode ?? 'nest',
  };
}

/**
 * カテゴリーテキストから本体名と末尾の記事件数サフィックス（例: " (3)"）を分離する
 */
export function splitCategoryLabel(rawText: string): {
  name: string;
  suffix: string;
} {
  const trimmed = rawText.trim();
  const match = /^(.+?)(\s*\(\d+\))$/.exec(trimmed);
  if (match?.[1] && match[2]) {
    return { name: match[1].trim(), suffix: match[2] };
  }
  return { name: trimmed, suffix: '' };
}

/**
 * カテゴリー名をデリミタで階層セグメント配列に分割する
 */
export function splitCategorySegments(
  name: string,
  delimiter: string,
): string[] {
  if (!delimiter) return [name];
  return name
    .split(delimiter)
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * 記事ヘッダー・アーカイブのカテゴリーを階層表示に変換する
 */
export function transformEntryCategories(
  doc: Document,
  options: ResolvedHierarchicalCategoriesOptions,
): void {
  const { delimiter, separator, dedupeParent, entryCategoryContainers } =
    options;

  for (const selector of entryCategoryContainers) {
    const containers = doc.querySelectorAll(selector);
    containers.forEach((container) => {
      if (container.getAttribute('data-hatena-enhancer-processed') === 'true') {
        return;
      }

      const links = Array.from(container.querySelectorAll('a'));
      if (links.length === 0) return;

      const parsed = links.map((link) => {
        const rawText = (link.textContent ?? '').trim();
        const segments = splitCategorySegments(rawText, delimiter);
        return {
          link,
          rawText,
          segments,
          consumedAsParent: false,
        };
      });

      if (!dedupeParent) {
        for (const item of parsed) {
          if (item.segments.length > 1) {
            item.link.textContent = item.segments.join(separator);
          }
        }
        container.setAttribute('data-hatena-enhancer-processed', 'true');
        return;
      }

      // 単独の親カテゴリー（例: "parent"）が別の階層カテゴリー（"parent-child"）の親として使われる場合を検出
      const singleLinkByName = new Map<string, (typeof parsed)[number]>();
      for (const item of parsed) {
        if (item.segments.length === 1 && item.segments[0]) {
          singleLinkByName.set(item.segments[0], item);
        }
      }

      const parentNamesUsedByChildren = new Set<string>();
      for (const item of parsed) {
        if (item.segments.length > 1 && item.segments[0]) {
          if (singleLinkByName.has(item.segments[0])) {
            parentNamesUsedByChildren.add(item.segments[0]);
          }
        }
      }

      // 親リンクとして子に統合されるものはマーク
      for (const parentName of parentNamesUsedByChildren) {
        const parentItem = singleLinkByName.get(parentName);
        if (parentItem) {
          parentItem.consumedAsParent = true;
        }
      }

      // コンテナ内の子ノードを再構築
      const fragment = doc.createDocumentFragment();
      for (const item of parsed) {
        if (item.consumedAsParent) continue;

        if (item.segments.length <= 1) {
          fragment.appendChild(item.link);
          continue;
        }

        const rootName = item.segments[0] ?? '';
        const parentItem = singleLinkByName.get(rootName);

        if (parentItem) {
          const group = doc.createElement('span');
          group.className = 'hatena-enhancer-category-group';

          const parentClone = parentItem.link.cloneNode(true) as Element;
          group.appendChild(parentClone);

          const sep = doc.createElement('span');
          sep.className = 'hatena-enhancer-category-sep';
          sep.textContent = separator;
          group.appendChild(sep);

          item.link.textContent = item.segments.slice(1).join(separator);
          group.appendChild(item.link);
          fragment.appendChild(group);
        } else {
          item.link.textContent = item.segments.join(separator);
          fragment.appendChild(item.link);
        }
      }

      container.replaceChildren(fragment);
      container.setAttribute('data-hatena-enhancer-processed', 'true');
    });
  }
}

/**
 * サイドバーカテゴリーモジュールを階層表示または非表示に変換する
 */
export function transformSidebarCategories(
  doc: Document,
  options: ResolvedHierarchicalCategoriesOptions,
): void {
  if (options.sidebarMode === 'none') return;

  const modules = doc.querySelectorAll(options.sidebarSelector);
  modules.forEach((mod) => {
    if (mod.getAttribute('data-hatena-enhancer-processed') === 'true') {
      return;
    }

    const items = Array.from(mod.querySelectorAll('li'));
    if (items.length === 0) return;

    if (options.sidebarMode === 'hide') {
      for (const li of items) {
        const link = li.querySelector('a');
        const { name } = splitCategoryLabel(
          link?.textContent ?? li.textContent ?? '',
        );
        if (name.includes(options.delimiter)) {
          li.remove();
        }
      }
      mod.setAttribute('data-hatena-enhancer-processed', 'true');
      return;
    }

    // sidebarMode === 'nest'
    const rootByName = new Map<string, Element>();
    const parsedItems = items.map((li) => {
      const link = li.querySelector('a');
      const targetEl = link ?? li;
      const { name, suffix } = splitCategoryLabel(targetEl.textContent ?? '');
      const segments = splitCategorySegments(name, options.delimiter);
      if (segments.length === 1 && segments[0]) {
        rootByName.set(segments[0], li);
      }
      return { li, targetEl, segments, suffix };
    });

    for (const item of parsedItems) {
      if (item.segments.length <= 1) continue;

      const rootName = item.segments[0] ?? '';
      const parentLi = rootByName.get(rootName);

      if (parentLi && parentLi !== item.li) {
        let subList = Array.from(parentLi.children).find(
          (child) => child.tagName.toLowerCase() === 'ul',
        );
        if (!subList) {
          subList = doc.createElement('ul');
          subList.className = 'hatena-enhancer-subcategory-list';
          parentLi.appendChild(subList);
        }
        item.targetEl.textContent = `${item.segments.slice(1).join(options.separator)}${item.suffix}`;
        subList.appendChild(item.li);
      } else {
        item.targetEl.textContent = `${item.segments.join(options.separator)}${item.suffix}`;
      }
    }

    mod.setAttribute('data-hatena-enhancer-processed', 'true');
  });
}

/**
 * 階層カテゴリー変換を実行する
 */
export function applyHierarchicalCategories(
  doc: Document,
  option?: boolean | HierarchicalCategoriesOptions,
): void {
  const resolved = resolveHierarchicalCategoriesOptions(option);
  if (!resolved) return;
  ensureCategoryStyles(doc);
  transformEntryCategories(doc, resolved);
  transformSidebarCategories(doc, resolved);
}
