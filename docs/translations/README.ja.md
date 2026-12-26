<p align="center">
  <a href="../../README.md">English</a> &nbsp;·&nbsp; <strong>日本語</strong> &nbsp;·&nbsp; <a href="README.zh-TW.md">繁體中文</a>
</p>

<h1 align="center">
  <img src="../assets/readme/icon.png" alt="" width="64" /><br />
  YouTube Live Chat Fullscreen
</h1>

<p align="center">
  <strong>全画面でも、みんなの反応がすぐそばに。</strong><br />
  チャットを映像に重ねて、好きな位置へ。
</p>

<p align="center">
  <a href="https://chromewebstore.google.com/detail/youtube-live-chat-fullscr/dlnjcbkmomenmieechnmgglgcljhoepd"><img src="../assets/readme/chrome.svg" alt="Chrome に追加" /></a>
  &nbsp;
  <a href="https://addons.mozilla.org/ja/firefox/addon/youtube-live-chat-fullscreen/"><img src="../assets/readme/firefox.svg" alt="Firefox に追加" /></a><br />
  <sub>PC 向けの無料拡張機能 · オープンソース · 55 言語対応</sub>
</p>

<p align="center">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="../assets/readme/demo-poster.jpg" />
    <source type="image/avif" srcset="../assets/readme/demo.avif" />
    <img src="../assets/readme/demo-poster.jpg" alt="地球の上を飛ぶロケットに重ならないよう、チャットを左へ移します。下端を引いて表示するコメントを増やし、元の位置と大きさに戻します。" width="960" />
  </picture><br />
  <sub>配信とコメントは架空のものです。<a href="../assets/readme/README.md">デモの制作過程（英語）</a></sub>
</p>

<p align="center">
  <a href="user-guide.ja.md">使い方</a> &nbsp;·&nbsp; <a href="troubleshooting.ja.md">困ったときは</a> &nbsp;·&nbsp; <a href="#チャットが移動する仕組み">開発者向け</a>
</p>

## いつもの配信で試す

配信を開いて YouTube プレイヤーの**全画面ボタン**を押すと、チャットが表示されます。右下の**チャットボタン**でいつでも表示を切り替えられます。

- **ライブ配信**では、チャンネルの参加条件に応じて、いつもの YouTube アカウントで投稿できます。
- **アーカイブ**では、好きな場面に飛ぶと、当時のコメントもそこから流れます。チャットを再生できない動画は通常どおり全画面で見られます。

## 入力欄は書くときだけ

チャットにポインターを重ね、スライダーのアイコンから設定を開きます。「操作していないときも表示」「チャットのみ表示」の順にオンにすると、入力欄が隠れます。ライブ中はポインターを戻すと、そのまま書き込めます。

<p align="center">
  <img src="../assets/readme/reading.webp" width="49%" alt="見出しと入力欄が隠れ、6 件のコメントが見える状態。" />
  <img src="../assets/readme/typing.webp" width="49%" alt="同じチャットにポインターを重ね、直近の 3 件の下に入力欄と操作ボタンが戻った状態。" />
</p>

- **スコアに重なったら**、点が並んだつまみをドラッグして移動します。枠を引いてサイズを変えたり、[矢印ボタンで位置を微調整](user-guide.ja.md#パネルの位置とサイズを変える)したりできます。
- **明るい場面で読みにくければ**、[7 種類のプリセット](user-guide.ja.md#プリセットを保存する)から「ダーク」を試してみてください。文字の大きさや背景の透明度、ぼかしも調整して保存できます。

<details>
<summary>実際の YouTube 配信で 3 つの表示例を見る</summary>

| ライブ | 背景透過 | ぼかし |
| :---: | :---: | :---: |
| [![風真いろはの配信に、入力途中のメッセージを含むチャットを表示](../store-assets/chrome-web-store/source/captures/default-chat.png)](../store-assets/chrome-web-store/source/captures/default-chat.png) | [![CohhCarnage のゲーム配信に背景を完全に透過してコメントを表示](../store-assets/chrome-web-store/source/captures/transparent-chat.png)](../store-assets/chrome-web-store/source/captures/transparent-chat.png) | [![DrLupo の配信に紺色の背景とぼかし、Inter フォントを使ったチャットを表示](../store-assets/chrome-web-store/source/captures/custom-style.png)](../store-assets/chrome-web-store/source/captures/custom-style.png) |

<sub>左は風真いろは / hololive のライブ（入力内容は未送信）、中央と右は CohhCarnage と DrLupo のリプレイです。視聴者名などはぼかすか非表示にしています。<a href="../store-assets/chrome-web-store/README.md#sources-and-privacy">出典とプライバシー処理（英語）</a></sub>

[背景を完全に透明にする](user-guide.ja.md#見た目を調整する)

**図で見る**　[始め方](../assets/illustrations/start.ja.webp) · [表示の比較](../assets/illustrations/together.ja.webp) · [位置とサイズ](../assets/illustrations/move.ja.webp) · [プリセット](../assets/illustrations/style.ja.webp) · [絞り込み](../assets/illustrations/filter.ja.webp)

</details>

<details>
<summary>どのブラウザで使えますか？</summary>

リリース前の動作確認はパソコン版の Chrome と Firefox で行っています。Edge、Brave、Opera では Chrome 版を、Zen、Waterfox では Firefox 版をお試しください。

</details>

## プライバシーと権限

専用アカウントは不要です。設定はブラウザ内に保存します。アクセス解析は行わず、閲覧履歴やチャット本文を開発者に送りません。チャットと Super Chat は YouTube が提供します。フォントによっては Google Fonts に接続します。

要求する[権限](../../config/packagePolicy.ts)は `storage` のみです。[ページ上でスクリプトが動く範囲](../../scripts/verify/check-package-contracts.mjs)は `www.youtube.com` に限られます。

## チャットが移動する仕組み

YouTube のページにチャットがあるときは、[その `iframe` をプレイヤーの中へ移します](../../entrypoints/content/features/YTDLiveChatIframe/utils/iframeAttachment.ts)。全画面を終了すると、同じ `iframe` を元の位置とスタイルに戻します。

<p align="center">
  <img src="../assets/readme/chat-lifecycle.svg" alt="動画の横にある YouTube のチャットが、全画面では映像に重なり、全画面を終了すると元の位置に戻ります。" width="960" />
</p>

**なぜ移動するのか？** YouTube では、動画が切り替わってもチャットの URL が前の配信を指していることがあります。そこで、対応ブラウザでは `moveBefore()` を使い、今のチャットを再読み込みせずに移します。

[Playwright のテスト](../../e2e/scenarios/session/borrowedChat.fixture.spec.ts)で、全画面を出入りしても同じチャットが残ることを確認できます。[Node.js 26、Yarn、Playwright の準備（英語）](../../CONTRIBUTING.md#run-a-development-build)が済めば、配信やログインは不要です。

```bash
yarn e2e borrowedChat
```

開発資料（英語）　[参加方法](../../CONTRIBUTING.md) · [WXT・React・TypeScript の構成](../engineering.md) · [ライブとリプレイの判定](../architecture/content-runtime.md#decision-and-model) · [設定のプレビュー](../architecture/settings-and-state.md#editing-state-is-not-a-save-acknowledgement) · [ブラウザテストの書き方](../testing/contracts.md#writing-a-browser-test)

## 視聴者の声から生まれた機能

「[チャットをもっと右に寄せたい](https://github.com/daichan132/Youtube-Live-Chat-Fullscreen/issues/345)」という声をきっかけに、プレイヤーの端まで動かせるようにしました。どんな配信を見ていて、どこが気になったか、日本語で気軽に教えてください。

[機能を提案する](https://github.com/daichan132/Youtube-Live-Chat-Fullscreen/issues/new?template=feature.yml) · [不具合を報告する](https://github.com/daichan132/Youtube-Live-Chat-Fullscreen/issues/new?template=bug.yml) · [翻訳を直す](https://github.com/daichan132/Youtube-Live-Chat-Fullscreen/issues/new?template=translation.yml) · [質問する](https://github.com/daichan132/Youtube-Live-Chat-Fullscreen/discussions/new?category=q-a)

<sub><a href="https://chromewebstore.google.com/detail/youtube-live-chat-fullscr/dlnjcbkmomenmieechnmgglgcljhoepd/reviews">Chrome ウェブストア</a>・<a href="https://addons.mozilla.org/ja/firefox/addon/youtube-live-chat-fullscreen/reviews/">Firefox アドオン</a>でレビューを書く · <a href="https://ko-fi.com/daichan132">Ko-fi で応援する</a> · <a href="../../SECURITY.md">脆弱性を非公開で報告する（英語）</a> · <a href="../../LICENSE">GPL-3.0</a></sub>
