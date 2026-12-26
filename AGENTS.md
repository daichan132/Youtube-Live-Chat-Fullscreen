# AGENTS.md

YouTube の全画面にライブチャットを重ねる Chrome / Firefox 拡張。ライブ、アーカイブ、チャットなし、SPA 遷移で既存の動作を保つ。

- 作業前に `git status --short` と関連差分を確認し、無関係な変更を保全する。[検証候補](docs/testing/contracts.md#planning-checks)は `yarn verify:plan` で確認できる。他の変更が混在する場合は対象ファイルを引数で指定する。
- [開発環境](CONTRIBUTING.md#run-a-development-build)には Node.js 26 と `package.json` の `packageManager` で固定した Yarn を使う。書式は既存コードと `biome.json` に合わせる。
- `public/locales/`、`public/_locales/`、`shared/i18n/generated/`、`.output/` は手で編集しない。

## 変更箇所ごとの指針

[挙動別の実装とテスト](docs/engineering.md#find-a-focused-test)から該当する入口を選び、以下の資料も変更に関係する箇所だけを参照する。

- [Content runtime](docs/architecture/content-runtime.md) ではリソースを session ごとに管理し、古い generation からの更新を防ぐ。借りた DOM・iframe は同じノードを元の場所に戻せるようにする。
- 拡張が使う YouTube のセレクタは `entrypoints/content/platform/youtube/selectorCatalog.ts` に集約する。[実サイトテスト](docs/testing/contracts.md#canary)では、YouTube 側の前提条件を独立したセレクタで判定する。
- [設定・ストレージ](docs/architecture/settings-and-state.md)では書き込み元と旧データの互換性を、[オーバーレイ・iframe のスタイル](docs/architecture/overlay-and-styling.md)ではポインター操作と描画を確認する。
- [UI 翻訳](docs/architecture/i18n.md)は `shared/i18n/assets/*.json` を編集し、`node scripts/generate-locales.mjs` で再生成する。その後、`yarn locales:check` を含む `yarn verify` を実行する。
- [文書の翻訳](docs/README.md#maintain-translated-guides)では英語の README・利用ガイド・トラブル対処の変更を日本語・繁体字版にも反映する。locale 生成は不要。

## 調査と検証

不具合報告・互換性問題の切り分けには [triage-ylc-user-report](.agents/skills/triage-ylc-user-report/SKILL.md) を使う。検証用ブラウザでは [`yarn verify:overlay --summary`](docs/maintainers/verification-browser.md#状態確認) から始める。診断レポートに URL、動画 ID、チャット本文、ユーザー名を含めない。

文書だけの変更は `yarn docs:check` と差分を確認し、変更した手順と画像の内容も確かめる。振る舞いを変えたら関連テストと文書も更新する。

コード・設定・依存関係の変更は `yarn verify` が必須。[verify-ylc-change](.agents/skills/verify-ylc-change/SKILL.md) と[テスト契約](docs/testing/contracts.md)に従い、該当する検証を追加する。

- runtime の動作は `yarn e2e` の該当シナリオで確認し、[結果と証跡](docs/testing/contracts.md#browser-results)を読む。ブラウザ固有の挙動や実サイトとの互換性には[実ブラウザ検証](docs/maintainers/verification-browser.md)も使う。
- ビルドの変更は `yarn test:package` で Chrome / Firefox の本番 ZIP を生成・検査する。
- [パッケージ・manifest・Firefox ソース配布物・リリース工程の変更](CONTRIBUTING.md#verify-your-change)は `yarn test:package` に続けて `yarn verify:firefox-source` で再構築を確認する。

新たな変更や未解決の懸念がなければ成功した検証を繰り返さない。完了時に変更内容、検証結果、未検証の範囲を伝える。

## 保守

- スキル本体と参照資料は `.agents/skills/` で管理し、個人ディレクトリに複製しない。
- [リリース](docs/maintainers/release-runbook.md)に伴う `cd.yml`・`publish.yml` の実行、バージョン更新、タグ作成、ストア公開は依頼された場合に限る。
