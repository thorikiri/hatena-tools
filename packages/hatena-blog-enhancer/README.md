# @horihavalabo/hatena-blog-enhancer

はてなブログのブラウザ上での出力 DOM を拡張・変換するゼロ依存のクライアントサイドライブラリです（グローバル名: `HatenaBlogEnhancer`）。

## 主な機能

- **階層カテゴリー表示 (`hierarchicalCategories`)**
  - はてなブログで `parent` / `parent-child` のように命名したカテゴリーを、記事ヘッダー・アーカイブ・サイドバー上で `parent > child` の階層表示へ自動変換します。
  - 記事内で `parent` と `parent-child` の両方が付いている場合は、親リンクと子リンクをグループ化して `parent > child` のように整理します。
  - サイドバーでは子カテゴリーのツリーネスト（`sidebarMode: 'nest'`）または非表示（`sidebarMode: 'hide'`）を選択できます。

---

## はてなブログでの導入方法（GitHub Pages）

はてなブログの管理画面 → **「デザイン」→「カスタマイズ（スパナアイコン）」→「フッタ」**（または「設定」→「詳細設定」→「`<head>` に要素を追加」）に以下を記述します。

### パターン A: 同期読み込み（フッタ配置向け・シンプル）

```html
<script src="https://thorikiri.github.io/hatena-tools/hatena-blog-enhancer.js"></script>
<script>
  HatenaBlogEnhancer.init({
    hierarchicalCategories: true,
  });
</script>
```

### パターン B: `defer` を使う場合（`<head>` 配置向け）

`defer` を付ける場合は、外部スクリプトの実行後に初期化されるよう `DOMContentLoaded` 内で呼び出してください。

```html
<script src="https://thorikiri.github.io/hatena-tools/hatena-blog-enhancer.js" defer></script>
<script>
  document.addEventListener('DOMContentLoaded', () => {
    HatenaBlogEnhancer.init({
      hierarchicalCategories: {
        delimiter: '-',
        separator: ' > ',
        dedupeParent: true,
        sidebarMode: 'nest', // 'nest' | 'hide' | 'none'
      },
    });
  });
</script>
```

---

## オプション詳細 (`hierarchicalCategories`)

| オプション                | 型                           | デフォルト                                                            | 説明                                                                                             |
| :------------------------ | :--------------------------- | :-------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------- |
| `delimiter`               | `string`                     | `'-'`                                                                 | カテゴリー名内の親子区切り文字                                                                   |
| `separator`               | `string`                     | `' > '`                                                               | 変換後の表示区切り文字                                                                           |
| `dedupeParent`            | `boolean`                    | `true`                                                                | 同一記事内に `parent` と `parent-child` が両方ある場合に親リンクを統合するか                     |
| `entryCategoryContainers` | `string[]`                   | `['.entry-header .entry-categories', '.archive-entries .categories']` | 変換対象のカテゴリーコンテナセレクタ                                                             |
| `sidebarSelector`         | `string`                     | `'.hatena-module-category'`                                           | サイドバーカテゴリーモジュールのセレクタ                                                         |
| `sidebarMode`             | `'nest' \| 'hide' \| 'none'` | `'nest'`                                                              | サイドバー子カテゴリーの扱い（`'nest'`: 親配下にネスト、`'hide'`: 非表示、`'none'`: 変換しない） |

---

## ライセンス

[MIT](./LICENSE)
