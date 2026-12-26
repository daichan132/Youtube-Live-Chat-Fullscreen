[English](../user-guide.md) · [日本語](user-guide.ja.md) · **繁體中文**

# 在全螢幕中觀看與聊天

[調整位置與大小](#調整聊天視窗的位置與大小) · [透明背景](#讓背景完全透明) · [收起輸入欄](#收起輸入欄) · [篩選留言](#只看會員的聊天內容) · [預設方案](#選擇預設方案) · [備份](#備份或移轉設定) · [找不到聊天室？](troubleshooting.zh-TW.md)

## 開啟聊天視窗

1. 在電腦版 [Chrome](https://chromewebstore.google.com/detail/youtube-live-chat-fullscr/dlnjcbkmomenmieechnmgglgcljhoepd) 或 [Firefox](https://addons.mozilla.org/zh-TW/firefox/addon/youtube-live-chat-fullscreen/) 安裝 YouTube Live Chat Fullscreen。
2. 開啟 YouTube 直播，或是有聊天重播的直播存檔。
3. 按一下播放器右下角的**全螢幕按鈕**，聊天室就會出現在影片上。按右下角的對話泡泡即可顯示或隱藏聊天室。圖示下方有底線，表示已開啟。

看直播時，只要符合頻道的發言條件，就能用平常的 YouTube 帳號留言，無須另外註冊。回看直播存檔時，快轉或倒轉影片，當時的留言也會跟著播放進度更新。

[圖解三步驟](../assets/illustrations/start.zh-TW.webp) · [比較有無聊天室的全螢幕畫面](../assets/illustrations/together.zh-TW.webp)

<details>
<summary>查看 YouTube 直播中的留言輸入欄</summary>

![全螢幕直播上的 YouTube 聊天室，輸入欄內有尚未送出的留言](../store-assets/chrome-web-store/source/captures/default-chat.png)

<sub>畫面取自 Kazama Iroha / hololive 的直播。觀眾身分已模糊處理，輸入中的留言未送出。[來源與隱私處理（英文）](../store-assets/chrome-web-store/README.md#sources-and-privacy)</sub>

</details>

## 調整聊天視窗的位置與大小

把游標移到聊天室上，視窗下方會出現三個按鈕。下方空間不足時，按鈕會移到視窗上方或側邊。

<p align="center">
  <img src="../assets/illustrations/controls.zh-TW.webp" alt="按滑桿圖示開啟設定，拖曳點狀把手移動視窗，或按箭頭調整位置與大小。拖曳邊緣也能調整大小。播放器右下角有切換聊天室的按鈕。" width="800" />
</p>

- **擋住字幕或比分時**，[拖曳點狀把手](../assets/illustrations/move.zh-TW.webp)移動視窗，或拖曳邊緣和角落調整大小。放開滑鼠前按 Esc 即可取消。
- **微調位置或大小時**，按四向箭頭按鈕「調整位置與大小」，每次調整 10 px。也可以按 Tab 移到把手，再用方向鍵移動視窗。
- **想回到原來的位置時**，在關閉調整面板前按「還原調整前的版面配置」。視窗會回到這次開啟面板時的位置和大小。

視窗的位置和大小會依播放器的尺寸按比例儲存。聊天室可能自動移動以避開字幕或控制列，手動調整後則會優先採用你的設定。

## 調整閱讀樣式

聊天室旁的滑桿圖示就是「開啟設定」按鈕，也可以按 Tab 鍵移到這個按鈕。調整時可直接在影片上預覽效果，完成後會自動儲存。

### 讓背景完全透明

1. 將游標移到聊天室上，按[滑桿圖示](#調整聊天視窗的位置與大小)開啟設定。
2. 在「配色」中開啟「背景顏色」。將最下方的滑桿拉到最左端，色碼旁就會顯示 **0%**。
3. 關閉色彩選擇器，將「模糊效果」設為 **0**。

<p align="center">
  <img src="../assets/guide/background-slider.webp" alt="彩虹色條下方的方格滑桿已拉到最左端，背景色碼旁顯示 0%。" width="246" />
  <img src="../assets/guide/background-clear.webp" alt="背景完全透明且沒有模糊效果。白色留言加上文字陰影，直接疊在地球的輪廓上。" width="400" />
</p>

[「透明」預設方案](#選擇預設方案)會保留半透明的深色背景和模糊效果。文字和畫面混在一起時，可在「文字」中加強「文字陰影」。

### 收起輸入欄

在[聊天室設定](#調整閱讀樣式)的「顯示」中開啟「僅顯示聊天室」。如果找不到這個選項，先開啟「閒置時顯示聊天室」。這樣即使播放器控制列淡出，聊天室也會保持顯示。

平常[標頭和輸入欄會收起來](../assets/guide/chat-only-idle.webp)。看直播時，只要把游標移到聊天室上，[輸入欄就會再出現](../assets/guide/chat-only-hover.webp)。想一直看到輸入欄，請關閉「僅顯示聊天室」。

### 只看會員的聊天內容

在[聊天室設定](#調整閱讀樣式)的「顯示元素」中開啟「只顯示會員訊息」，就能隱藏一般觀眾的留言。會員、直播主和管理員的留言仍會顯示。只要能透過 YouTube 的 @帳號代碼辨識，你自己的留言也會保留。Super Chat、會員相關通知和置頂訊息不受影響。

這個選項預設為關閉。如果頻道沒有會員，開啟後可能幾乎看不到留言。關閉這個選項或離開全螢幕，即可看到完整的聊天內容。

<details>
<summary>調整文字外觀、使用者名稱、投票和置頂訊息</summary>

[圖解可隱藏的聊天項目](../assets/illustrations/filter.zh-TW.webp)

- 在「文字」中調整字型、字型大小和間距，在「配色」中調整字型顏色與會員名稱顏色。
- 在「顯示元素」中可分別關閉「顯示使用者名稱」和「顯示使用者頭像」。付費訊息仍會顯示傳送者身分。
- 關閉「顯示 Super Chat 欄」可隱藏聊天室頂端的近期 Super Chat。關閉「顯示投票和置頂訊息」可同時隱藏這兩項。

</details>

### 復原樣式變更

使用設定視窗頂端的「復原樣式變更」和「重做樣式變更」。在文字輸入欄外按 Ctrl+Z（Mac 為 ⌘Z）即可復原，加按 Shift 則可重做。這些操作適用於外觀、顯示選項和已套用的預設方案。[位置與大小可在調整面板中還原](#調整聊天視窗的位置與大小)。

## 選擇預設方案

在[聊天室設定](#調整閱讀樣式)中開啟「預設方案」，按方案旁的「套用」即可切換樣式。聊天視窗會留在原位。

[比較 7 種內建方案](../assets/illustrations/style.zh-TW.webp)，或點選下方名稱查看實際效果。

- [標準](../assets/guide/preset-standard.webp)　白色背景，顯示完整聊天室
- [透明](../assets/guide/preset-transparent.webp)　半透明的深色背景，透出模糊的影片畫面
- [僅聊天室](../assets/guide/preset-chat-only.webp)　淺色背景，隱藏名稱與頭像
- [深色](../assets/guide/preset-dark.webp)　接近不透明的深色背景，搭配淺色文字
- [大字](../assets/guide/preset-large-text.webp)　淺色背景搭配較大的文字，隱藏名稱與頭像
- [緊湊](../assets/guide/preset-compact.webp)　較小的文字與較窄的間距，隱藏頭像
- [繽紛](../assets/guide/preset-colorful.webp)　紫色背景搭配亮綠色文字

「僅聊天室」、「大字」和「緊湊」也會隱藏 Super Chat 欄並開啟[「僅顯示聊天室」](#收起輸入欄)。

### 儲存預設方案

在[聊天室設定](#調整閱讀樣式)中開啟「預設方案」，按「新增目前設定」，將「未命名」改成「看比賽」等好記的名稱。預設方案會保留外觀和「閒置時顯示聊天室」等顯示選項。視窗的位置和大小會另外儲存。

<sub>[操作示意圖（英文）](../assets/illustrations/README.md)和[樣式預覽（英文）](../assets/guide/README.md)使用範例影片與虛構的留言。</sub>

## 備份或移轉設定

1. 在瀏覽器工具列按一下擴充功能圖示，選擇「備份」中的「匯出」，下載 JSON 檔案。
2. 在要移入設定的瀏覽器或使用者設定檔中按「匯入」。使用 Firefox 時，請在新分頁再按一次「匯入」。
3. 選擇 JSON 檔案並確認檔名。若要保留目前的設定，請在確認畫面先按「匯出」。最後按「套用」完成匯入。

匯入會取代全螢幕聊天室的開關狀態、主題、外觀、預設方案、位置和大小。介面語言會維持原樣。從工具列開啟擴充功能後，也能調整「語言設定」和「主題」（淺色、深色、自動）。

## 聊天室無法使用時

一般影片或沒有可播放聊天內容的直播只會顯示全螢幕影片。若 YouTube 有提供聊天室，卻沒出現在影片上，請從工具列開啟擴充功能，打開「全螢幕聊天室」或參閱[疑難排解](troubleshooting.zh-TW.md)。

## 隱私

設定保存在目前的瀏覽器中，不會自動同步到其他瀏覽器。擴充功能不做使用分析或追蹤，也不會將觀看紀錄或聊天內容傳給開發者。聊天室會連線到 YouTube，部分字型會從 Google Fonts 載入。

[返回產品介紹](README.zh-TW.md) · [疑難排解](troubleshooting.zh-TW.md) · [瀏覽文件（英文）](../README.md)
