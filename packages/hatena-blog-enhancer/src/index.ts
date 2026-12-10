import {
  applyHierarchicalCategories,
  type HierarchicalCategoriesOptions,
} from './features/hierarchical-categories.js';

export type {
  HierarchicalCategoriesOptions,
  ResolvedHierarchicalCategoriesOptions,
} from './features/hierarchical-categories.js';
export {
  applyHierarchicalCategories,
  DEFAULT_ENTRY_CATEGORY_CONTAINERS,
  DEFAULT_SIDEBAR_SELECTOR,
  resolveHierarchicalCategoriesOptions,
  splitCategoryLabel,
  splitCategorySegments,
  transformEntryCategories,
  transformSidebarCategories,
} from './features/hierarchical-categories.js';

/**
 * HatenaBlogEnhancer.init に渡す設定オプション
 */
export interface HatenaBlogEnhancerOptions {
  /** 親子カテゴリー（例: parent, parent-child）を階層表示に変換する */
  hierarchicalCategories?: boolean | HierarchicalCategoriesOptions;
}

/**
 * 指定されたオプションに基づき、はてなブログの DOM 拡張を即座に適用する
 */
export function applyEnhancements(
  options: HatenaBlogEnhancerOptions = {},
  doc: Document = document,
): void {
  if (options.hierarchicalCategories) {
    applyHierarchicalCategories(doc, options.hierarchicalCategories);
  }
}

/**
 * はてなブログ DOM 拡張を初期化する。
 * DOM 読み込み中の場合は DOMContentLoaded を待機し、読み込み済みなら即座に適用する。
 */
export function init(
  options: HatenaBlogEnhancerOptions = {},
  doc: Document = document,
): void {
  const run = () => applyEnhancements(options, doc);
  if (doc.readyState === 'loading') {
    doc.addEventListener('DOMContentLoaded', run, { once: true });
  } else {
    run();
  }
}
