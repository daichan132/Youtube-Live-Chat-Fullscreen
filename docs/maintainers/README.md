# メンテナ向けドキュメント

ストア公開と実ブラウザ検証を行うメンテナ向けの手順。開発を始めるときは [Contributing](../../CONTRIBUTING.md)、利用方法は [ユーザーガイド](../user-guide.md) を参照する。

| 作業 | 読む資料 |
| --- | --- |
| 検証済みの候補を作り、ストアへ提出する | [リリース Runbook](release-runbook.md) |
| YouTube 上の動作と読み込んだビルドを確認する | [実ブラウザ検証](verification-browser.md) |
| runtime の予期しない失敗を調べる | [診断レポートの読み方](runtime-failure-diagnostics.md) |

## リリースと動作確認

候補の作成とストア提出は別の手動ワークフロー。候補作成では決定的な `yarn verify:release:ci` を実行し、ソースコミットと ZIP のサイズ・SHA-256 を記録する。実 YouTube の確認は独立させ、提出前に候補 ZIP の Chrome・Firefox 確認記録を必須にする。提出時はその記録と照合し、同じ ZIP を再ビルドせずに使う。

ライブ、リプレイ、チャットなし、全画面解除や SPA 遷移の実機確認は [実ブラウザ検証](verification-browser.md) に沿って記録する。現在の候補ワークフローには手動検証の申告入力はなく、記録を自動収集する仕組みもない。自動検証と実機で確認した範囲を分けて、リリースの記録に残す。

## ストア掲載文と画像

- [掲載文](../store-listing/) は各言語の原稿。`yarn store:check` が文字数・必須表記・URL・構成を検査する。このチェックは `yarn verify` に含まれ、`yarn check` には含まれない。
- [Chrome Web Store の掲載項目](../../CHROMEWEBSTORE.md) で、パッケージに含める文言と管理画面で更新する項目、権限の説明を確認する。
- [ストア更新のチェックリスト](../store-listing/asset-work-list.md) で、原稿・画像の準備から公開後の確認までをたどれる。
- [Chrome Web Store の画像資料](../store-assets/chrome-web-store/README.md) に、選択済みの画像6枚と元データ、撮影時の記録がある。画像の選択とストアでの公開状態は別に確認する。

公開ワークフローが提出するのは拡張 ZIP と Firefox のソース ZIP。ストアの掲載文や画像はダッシュボードで手動更新し、公開後に表示を確認する。

## GitHub の掲載内容

About、Topics、Social preview を更新するときは、README の製品説明と対応ブラウザに揃える。これらはビルドや公開ワークフローでは更新されないため、リポジトリの設定画面で手動で更新する。

| 項目 | 掲載する内容 |
| --- | --- |
| About | Keep YouTube's live chat over the fullscreen video. Read, reply, move and restyle it. For Chrome and Firefox. |
| Topics | `browser-extension` `chrome-extension` `firefox-addon` `youtube` `youtube-live` `live-chat` `livestream` `fullscreen` `overlay` `wxt` `react` `typescript` |
| Social preview | [social-preview.jpg](../assets/readme/social-preview.jpg)（1280 × 640） |

### 利用者数と評価

利用者数や評価を載せる場合は、出典と確認日を記録する。README のバッジは、shields.io がストアの公開値を読み込んで表示する。手で更新する必要はない。

| 値 | 出典 | 2026-12-25 の表示 |
| --- | --- | --- |
| Chrome の利用者数 | [Chrome Web Store](https://chromewebstore.google.com/detail/youtube-live-chat-fullscr/dlnjcbkmomenmieechnmgglgcljhoepd) | 20,000 |
| Chrome の評価 | 同上 | 4.2 / 5（99 件） |
| Firefox の評価 | [Firefox Add-ons](https://addons.mozilla.org/firefox/addon/youtube-live-chat-fullscreen/) | 4.9 / 5（13 件） |

### README の更新

- 冒頭のデモは [デモの記録](../assets/readme/README.md) に、実物と CG の範囲を記している。操作画面が変わってデモと合わなくなったら、撮り直すか外す。
- 「Requests that became features」には、要望から生まれた最近の変更を 3 件まで載せる。要望の Issue、設定名、公開したバージョンを確認してから入れ替える。要望から公開までの期間を書く場合は、Issue の作成日と release の公開日で確かめる。
- 3 言語の README は同じ変更で更新する。手順は [翻訳ガイドの管理](../README.md#maintain-translated-guides) を参照する。

### Issue フォーム

[翻訳の修正フォーム](../../.github/ISSUE_TEMPLATE/translation.yml) は `translation` ラベルを付ける。このラベルはリポジトリに作成しておく。ラベルがない間もフォームは使えるが、ラベルは付かない。
