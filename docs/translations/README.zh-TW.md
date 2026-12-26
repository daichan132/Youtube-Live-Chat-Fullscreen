<h1 align="center">
  <img src="../assets/readme/icon.png" alt="" width="72" /><br />
  YouTube Live Chat Fullscreen
</h1>

<p align="center">
  <strong>全螢幕看 YouTube 直播，邊看邊讀留言、參與聊天。</strong><br />
  <a href="../../README.md">English</a> &nbsp;·&nbsp; <a href="README.ja.md">日本語</a> &nbsp;·&nbsp; <strong>繁體中文</strong>
</p>

<p align="center">
  <a href="https://chromewebstore.google.com/detail/youtube-live-chat-fullscr/dlnjcbkmomenmieechnmgglgcljhoepd"><img src="https://img.shields.io/badge/Add_to_Chrome-4285F4?style=for-the-badge&amp;logo=googlechrome&amp;logoColor=white" alt="安裝到 Chrome" /></a>
  &nbsp;
  <a href="https://addons.mozilla.org/zh-TW/firefox/addon/youtube-live-chat-fullscreen/"><img src="https://img.shields.io/badge/Get_for_Firefox-FF7139?style=for-the-badge&amp;logo=firefoxbrowser&amp;logoColor=white" alt="安裝到 Firefox" /></a>
</p>

<p align="center">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="../assets/readme/demo-poster.jpg" />
    <source type="image/avif" srcset="../assets/readme/demo.avif" />
    <img src="../assets/readme/demo-poster.jpg" alt="帶紅色條紋的白色火箭飛越地球。觀眾將聊天室拖到左側，往下拉高以顯示更多留言，再縮回原本的大小並移回右側。" width="960" />
  </picture><br />
  <sub>以實際擴充功能操作，直播畫面與聊天內容均為模擬。 <a href="../assets/readme/README.md">示範影片製作說明（英文）</a></sub>
</p>

## 開始觀看

安裝擴充功能後，開啟直播並按下 YouTube 播放器的**全螢幕按鈕**，聊天室就會自動出現。按播放器上的聊天按鈕，隨時都能隱藏或顯示聊天室。

**直播**時，只要符合頻道的參與條件，就能直接用 YouTube 帳號留言。

**直播存檔**會隨影片進度重播當時的留言。若影片沒有可播放的聊天室，則維持一般的全螢幕畫面。

[使用指南](user-guide.zh-TW.md) · [聊天室沒有出現？](troubleshooting.zh-TW.md)

## 依照直播內容調整版面

| 直播 | 透明背景 | 自訂樣式 |
| :---: | :---: | :---: |
| [![Kazama Iroha 的全螢幕直播與原生聊天輸入欄，草稿尚未送出，觀眾身分已模糊處理](../store-assets/chrome-web-store/source/captures/default-chat.png)](../store-assets/chrome-web-store/source/captures/default-chat.png) | [![CohhCarnage 的直播存檔，背景完全透明、僅顯示聊天訊息，觀眾身分已保護](../store-assets/chrome-web-store/source/captures/transparent-chat.png)](../store-assets/chrome-web-store/source/captures/transparent-chat.png) | [![DrLupo 的直播存檔，聊天室使用深藍色、Inter 字型與背景模糊，觀眾身分已保護](../store-assets/chrome-web-store/source/captures/custom-style.png)](../store-assets/chrome-web-store/source/captures/custom-style.png) |

<sub>左圖是含輸入欄的直播聊天室，中圖與右圖為聊天重播。點選圖片可放大。畫面取自 Kazama Iroha / hololive、CohhCarnage、DrLupo。觀眾身分已模糊處理或隱藏，輸入中的訊息尚未送出。<a href="../store-assets/chrome-web-store/README.md#sources-and-privacy">來源與隱私處理（英文）</a>。</sub>

- **聊天室擋住字幕或比分？** 將游標移到聊天室上，拖曳點狀把手就能移動。拉動邊緣可縮放，也能用按鈕微調位置。
- **只想看留言？** 開啟「僅顯示聊天室」。將游標移回聊天室，標頭和輸入欄就會再出現。
- **看不清楚文字？** 試試 [7 種預設方案](user-guide.zh-TW.md#儲存預設方案)。直接在影片上預覽字型、透明度和模糊效果，隨時復原變更或儲存自己的樣式。

**圖解**　[顯示效果](../assets/illustrations/together.zh-TW.webp) · [位置與大小](../assets/illustrations/move.zh-TW.webp) · [預設方案](../assets/illustrations/style.zh-TW.webp) · [篩選](../assets/illustrations/filter.zh-TW.webp) · [入門](../assets/illustrations/start.zh-TW.webp)

## 瀏覽器支援與隱私

**適用於電腦版瀏覽器。** 發布前會在 Chrome 和 Firefox 上開啟 YouTube 實測。Edge、Brave 和 Opera 可用 Chrome 版，Zen 和 Waterfox 可用 Firefox 版。這些瀏覽器不在發布前的測試範圍內。

**資料如何處理？** 設定只保存在目前的瀏覽器中。擴充功能不需額外帳號，不做使用分析，也不會把觀看紀錄或聊天內容傳給開發者。聊天室仍會連線到 YouTube。登入、發言、徽章與 Super Chat 依照 YouTube 和頻道的規則運作。部分字型會從 Google Fonts 載入。

正式版 manifest 只要求 `storage` 權限，content script 與公開的擴充功能資源也都限定在 YouTube 使用。詳見 [package policy](../../config/packagePolicy.ts) 與 [package checks](../../scripts/verify/check-package-contracts.mjs)。

## 意見與建議

歡迎用中文提問或提出建議。

[提出功能建議](https://github.com/daichan132/Youtube-Live-Chat-Fullscreen/issues/new?template=feature.yml) · [回報問題](https://github.com/daichan132/Youtube-Live-Chat-Fullscreen/issues/new?template=bug.yml) · [修正翻譯](https://github.com/daichan132/Youtube-Live-Chat-Fullscreen/issues/new?template=translation.yml) · [提問](https://github.com/daichan132/Youtube-Live-Chat-Fullscreen/discussions/new?category=q-a) · [參與開發（英文）](../../CONTRIBUTING.md)

<details>
<summary>來自觀眾建議的功能</summary>

- [把聊天室移到最右邊](https://github.com/daichan132/Youtube-Live-Chat-Fullscreen/issues/345) → 現在可以貼齊播放器的邊緣。
- [隱藏投票與置頂訊息](https://github.com/daichan132/Youtube-Live-Chat-Fullscreen/issues/332) → 關閉「**顯示投票和置頂訊息**」即可。
- [只留下會員的聊天內容](https://github.com/daichan132/Youtube-Live-Chat-Fullscreen/issues/343) → 開啟「**只顯示會員訊息**」即可。

</details>

如果覺得實用，歡迎為這個儲存庫加星號，或到 [Chrome 線上應用程式商店](https://chromewebstore.google.com/detail/youtube-live-chat-fullscr/dlnjcbkmomenmieechnmgglgcljhoepd/reviews)、[Firefox 附加元件](https://addons.mozilla.org/zh-TW/firefox/addon/youtube-live-chat-fullscreen/)撰寫評論。也可以[前往 Ko-fi 贊助](https://ko-fi.com/daichan132)。

<p align="center">
  <a href="https://chromewebstore.google.com/detail/youtube-live-chat-fullscr/dlnjcbkmomenmieechnmgglgcljhoepd"><img src="https://img.shields.io/chrome-web-store/users/dlnjcbkmomenmieechnmgglgcljhoepd?label=Chrome%20%E4%BD%BF%E7%94%A8%E8%80%85&amp;color=4873CC" alt="Chrome 線上應用程式商店的使用者人數" /></a>
  <a href="https://chromewebstore.google.com/detail/youtube-live-chat-fullscr/dlnjcbkmomenmieechnmgglgcljhoepd/reviews"><img src="https://img.shields.io/chrome-web-store/rating/dlnjcbkmomenmieechnmgglgcljhoepd?label=Chrome%20%E7%B7%9A%E4%B8%8A%E6%87%89%E7%94%A8%E7%A8%8B%E5%BC%8F%E5%95%86%E5%BA%97&amp;color=4873CC" alt="Chrome 線上應用程式商店的平均評分" /></a>
  <a href="https://addons.mozilla.org/zh-TW/firefox/addon/youtube-live-chat-fullscreen/reviews/"><img src="https://img.shields.io/amo/rating/youtube-live-chat-fullscreen?label=Firefox%20%E9%99%84%E5%8A%A0%E5%85%83%E4%BB%B6&amp;color=4873CC" alt="Firefox 附加元件的平均評分" /></a>
</p>

## 背後的技術

以 WXT、React、TypeScript、Jotai 與 Tailwind CSS 開發。開發文件（英文）說明了[如何借用並歸還 YouTube 的聊天室](../architecture/content-runtime.md)、[如何預覽編輯中的設定](../architecture/settings-and-state.md)，以及[如何測試直播、重播與沒有聊天的頁面](../testing/contracts.md)。

從[工程概覽](../engineering.md)或[貢獻的起點](../../CONTRIBUTING.md#choose-a-starting-point)開始探索。

<sub>插圖為簡化的畫面（<a href="../assets/illustrations/README.md">關於這些圖片・英文</a>）。安全性漏洞的非公開回報流程：<a href="../../SECURITY.md">SECURITY.md（英文）</a> · 採用 <a href="../../LICENSE">GPL-3.0</a> 授權。</sub>

<p align="center"><sub>免費開源 · 支援 55 種介面語言</sub></p>
