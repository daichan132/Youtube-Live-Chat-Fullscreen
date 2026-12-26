<h1 align="center">
  <img src="../assets/readme/icon.png" alt="" width="72" /><br />
  YouTube Live Chat Fullscreen
</h1>

<p align="center">
  <strong>全画面のまま、YouTube のチャットに参加できます。</strong><br />
  <a href="../../README.md">English</a> &nbsp;·&nbsp; <strong>日本語</strong> &nbsp;·&nbsp; <a href="README.zh-TW.md">繁體中文</a>
</p>

<p align="center">
  <a href="https://chromewebstore.google.com/detail/youtube-live-chat-fullscr/dlnjcbkmomenmieechnmgglgcljhoepd"><img src="https://img.shields.io/badge/Add_to_Chrome-4285F4?style=for-the-badge&amp;logo=googlechrome&amp;logoColor=white" alt="Chrome にインストール" /></a>
  &nbsp;
  <a href="https://addons.mozilla.org/ja/firefox/addon/youtube-live-chat-fullscreen/"><img src="https://img.shields.io/badge/Get_for_Firefox-FF7139?style=for-the-badge&amp;logo=firefoxbrowser&amp;logoColor=white" alt="Firefox にインストール" /></a>
</p>

<p align="center">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="../assets/readme/demo-poster.jpg" />
    <source type="image/avif" srcset="../assets/readme/demo.avif" />
    <img src="../assets/readme/demo-poster.jpg" alt="地球の上を飛ぶ赤いラインの入ったロケットに合わせて、チャットを左へ移動。下端を引いて表示するコメントを増やし、元のサイズに戻して右へ移動します。" width="960" />
  </picture><br />
  <sub>実際の拡張機能を使ったデモです。映像と会話は架空のものです。 <a href="../assets/readme/README.md">デモの制作について（英語）</a></sub>
</p>

## 使い方

拡張機能を追加したら、配信を開いて YouTube プレイヤーの**全画面ボタン**を押します。チャットは自動で表示されます。映像だけを見たいときは、プレイヤーのチャットボタンで表示を切り替えられます。

**ライブ配信**では、チャンネルの参加条件に応じて、いつもの YouTube アカウントで投稿できます。

**アーカイブ**では、映像に合わせて当時のコメントが流れます。チャットを再生できない動画では、通常の全画面表示になります。

[詳しい使い方](user-guide.ja.md) · [チャットが出ないときは](troubleshooting.ja.md)

## チャットの見た目と配置

| ライブ | 背景透過 | カスタム |
| :---: | :---: | :---: |
| [![風真いろはの配信に、入力欄と未送信のメッセージを含むチャットを重ねた画面。視聴者名などはぼかし処理済み](../store-assets/chrome-web-store/source/captures/default-chat.png)](../store-assets/chrome-web-store/source/captures/default-chat.png) | [![背景を完全に透過し、視聴者の情報を保護したチャットのみを重ねた CohhCarnage のアーカイブ](../store-assets/chrome-web-store/source/captures/transparent-chat.png)](../store-assets/chrome-web-store/source/captures/transparent-chat.png) | [![紺色の背景、Inter フォント、背景のぼかしを設定し、視聴者の情報を保護した DrLupo のアーカイブ](../store-assets/chrome-web-store/source/captures/custom-style.png)](../store-assets/chrome-web-store/source/captures/custom-style.png) |

<sub>左は入力欄付きのライブ、中央と右はアーカイブのリプレイです。画像を選ぶと拡大できます。風真いろは / hololive、CohhCarnage、DrLupo の配信から撮影しました。視聴者名などはぼかすか非表示にしています。入力途中のメッセージは送信していません。<a href="../store-assets/chrome-web-store/README.md#sources-and-privacy">出典とプライバシー処理（英語）</a>。</sub>

- **字幕やスコアに重なるときは**、チャットにポインターを合わせ、点が並んだつまみをドラッグします。枠を引いてサイズを変えたり、ボタンで位置を微調整したりできます。
- **コメントだけを読みたいときは**、「チャットのみ表示」をオンにします。チャットにポインターを合わせると、見出しと入力欄が戻ります。
- **文字が読みにくいときは**、[7 種類のプリセット](user-guide.ja.md#プリセットを保存する)から選べます。映像を見ながらフォントや透明度、ぼかしを調整し、変更を元に戻したり、好みの設定を保存したりできます。

**図で見る**　[表示の比較](../assets/illustrations/together.ja.webp) · [位置とサイズ](../assets/illustrations/move.ja.webp) · [プリセット](../assets/illustrations/style.ja.webp) · [絞り込み](../assets/illustrations/filter.ja.webp) · [始め方](../assets/illustrations/start.ja.webp)

## 対応ブラウザとプライバシー

**パソコン向けの拡張機能です。** 公開前に Chrome と Firefox で実際の YouTube を使って確認しています。Edge、Brave、Opera には Chrome 版、Zen、Waterfox には Firefox 版を使用できます。これらは公開前の確認対象外です。

設定はお使いのブラウザ内に保存します。拡張機能用のアカウントは不要です。アクセス解析は行わず、閲覧履歴やチャット本文を開発者に送りません。チャットは YouTube と通信し、ログイン、投稿、バッジ、Super Chat には YouTube とチャンネルのルールが適用されます。選んだフォントによっては Google Fonts に接続します。

配布版が要求する権限は `storage` のみです。ページ上で動くスクリプトや、ページから利用できる拡張機能のリソースは YouTube に限定しています。[権限とリソースの設定](../../config/packagePolicy.ts)と[パッケージの検証コード](../../scripts/verify/check-package-contracts.mjs)で確認できます。

## ご意見・ご要望

日本語で気軽にご相談ください。

[機能を提案する](https://github.com/daichan132/Youtube-Live-Chat-Fullscreen/issues/new?template=feature.yml) · [不具合を報告する](https://github.com/daichan132/Youtube-Live-Chat-Fullscreen/issues/new?template=bug.yml) · [翻訳を直す](https://github.com/daichan132/Youtube-Live-Chat-Fullscreen/issues/new?template=translation.yml) · [質問する](https://github.com/daichan132/Youtube-Live-Chat-Fullscreen/discussions/new?category=q-a) · [開発に参加する（英語）](../../CONTRIBUTING.md)

<details>
<summary>視聴者の声から生まれた機能</summary>

- [チャットを右端まで動かしたい](https://github.com/daichan132/Youtube-Live-Chat-Fullscreen/issues/345) → プレイヤーの端にぴったり寄せられるようになりました。
- [アンケートと固定コメントを隠したい](https://github.com/daichan132/Youtube-Live-Chat-Fullscreen/issues/332) → 「アンケートと固定コメントを表示」をオフにできます。
- [メンバーのチャットだけを残したい](https://github.com/daichan132/Youtube-Live-Chat-Fullscreen/issues/343) → 「メンバーのコメントのみ表示」をオンにできます。

</details>

役に立ったら、このリポジトリへの Star や、[Chrome ウェブストア](https://chromewebstore.google.com/detail/youtube-live-chat-fullscr/dlnjcbkmomenmieechnmgglgcljhoepd/reviews)・[Firefox アドオン](https://addons.mozilla.org/ja/firefox/addon/youtube-live-chat-fullscreen/)のレビューで応援してもらえると嬉しいです。[Ko-fi での支援](https://ko-fi.com/daichan132)も受け付けています。

<p align="center">
  <a href="https://chromewebstore.google.com/detail/youtube-live-chat-fullscr/dlnjcbkmomenmieechnmgglgcljhoepd"><img src="https://img.shields.io/chrome-web-store/users/dlnjcbkmomenmieechnmgglgcljhoepd?label=Chrome%20%E3%83%A6%E3%83%BC%E3%82%B6%E3%83%BC&amp;color=4873CC" alt="Chrome ウェブストアのユーザー数" /></a>
  <a href="https://chromewebstore.google.com/detail/youtube-live-chat-fullscr/dlnjcbkmomenmieechnmgglgcljhoepd/reviews"><img src="https://img.shields.io/chrome-web-store/rating/dlnjcbkmomenmieechnmgglgcljhoepd?label=Chrome%20%E3%82%A6%E3%82%A7%E3%83%96%E3%82%B9%E3%83%88%E3%82%A2&amp;color=4873CC" alt="Chrome ウェブストアの平均評価" /></a>
  <a href="https://addons.mozilla.org/ja/firefox/addon/youtube-live-chat-fullscreen/reviews/"><img src="https://img.shields.io/amo/rating/youtube-live-chat-fullscreen?label=Firefox%20%E3%82%A2%E3%83%89%E3%82%AA%E3%83%B3&amp;color=4873CC" alt="Firefox アドオンの平均評価" /></a>
</p>

## 仕組みを知る

WXT、React、TypeScript、Jotai、Tailwind CSS で作っています。[YouTube のチャットを借りて元に戻す仕組み](../architecture/content-runtime.md)、[編集中の設定をプレビューする仕組み](../architecture/settings-and-state.md)、[ライブ・リプレイ・チャットなしの各ページのテスト](../testing/contracts.md)を、開発資料（英語）で説明しています。

[技術概要](../engineering.md)や[貢献の始め方](../../CONTRIBUTING.md#choose-a-starting-point)からご覧ください。

<sub>イラストは画面を簡略化したものです（<a href="../assets/illustrations/README.md">画像について・英語</a>）。脆弱性の非公開報告：<a href="../../SECURITY.md">SECURITY.md（英語）</a> · <a href="../../LICENSE">GPL-3.0</a> ライセンス。</sub>

<p align="center"><sub>無料・オープンソース · 55 言語に対応</sub></p>
