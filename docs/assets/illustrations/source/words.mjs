// Every word in the illustrations. {…} is set in the accent color, and | starts a new line.
// Positions are the center of a label in pixels of the finished picture.

export const languages = ['en', 'ja', 'zh-TW']

const presets = [
  { en: 'Standard', ja: 'スタンダード', 'zh-TW': '標準' },
  { en: 'Transparent', ja: '透明', 'zh-TW': '透明' },
  { en: 'Chat Only', ja: 'チャットのみ', 'zh-TW': '僅聊天室' },
  { en: 'Dark', ja: 'ダーク', 'zh-TW': '深色' },
  { en: 'Large Text', ja: '大きめ', 'zh-TW': '大字' },
  { en: 'Compact', ja: 'コンパクト', 'zh-TW': '緊湊' },
  { en: 'Colorful', ja: 'カラフル', 'zh-TW': '繽紛' },
]
const switches = [
  { en: 'Usernames', ja: 'ユーザー名', 'zh-TW': '使用者名稱' },
  { en: 'Profile pictures', ja: 'ユーザーアイコン', 'zh-TW': '使用者頭像' },
  { en: 'Super Chat bar', ja: 'スーパーチャットバー', 'zh-TW': 'Super Chat 欄' },
  { en: 'Polls and pinned messages', ja: 'アンケートと固定コメント', 'zh-TW': '投票和置頂訊息' },
  { en: "Members' messages only", ja: 'メンバーのコメントのみ', 'zh-TW': '只顯示會員訊息' },
]

export const posters = {
  together: {
    title: { en: 'Go fullscreen. {Keep the crowd.}', ja: '全画面でも、{みんなと一緒。}', 'zh-TW': '全螢幕，{也能和大家一起看。}' },
    labels: [
      { x: 412, y: 888, look: 'quiet', words: { en: 'Just the video', ja: '映像だけ', 'zh-TW': '只有影片' } },
      { x: 1268, y: 888, words: { en: 'Video + chat', ja: '映像 + チャット', 'zh-TW': '影片 + 聊天室' } },
    ],
  },
  move: {
    title: { en: 'Your spot. {Your size.}', ja: '好きな場所に、{好きな大きさで。}', 'zh-TW': '位置和大小，{都隨你。}' },
    labels: [
      { x: 412, y: 888, words: { en: 'Drag to move', ja: 'つかんで動かす', 'zh-TW': '拖曳就能移動' } },
      { x: 1268, y: 888, words: { en: 'Pull an edge to resize', ja: '端を引っぱって大きさを変える', 'zh-TW': '拉動邊緣調整大小' } },
    ],
  },
  style: {
    title: { en: 'Dress up {your chat.}', ja: '見た目も、{着せかえ。}', 'zh-TW': '聊天室，{也能換裝。}' },
    labels: [
      ...presets.map((words, index) => ({
        x: 212 + index * 209.4,
        y: 646,
        look: 'plain',
        size: { en: 36, ja: 38, 'zh-TW': 42 },
        words,
      })),
      {
        x: 840,
        y: 908,
        look: 'plain',
        size: { en: 40, ja: 42, 'zh-TW': 42 },
        words: {
          en: 'Pick a look, then change its colors, font, opacity and blur',
          ja: '選んだあとに、色・文字・透明度・ぼかしも変えられます',
          'zh-TW': '選好之後，還能調整顏色、字型、透明度和模糊',
        },
      },
    ],
  },
  filter: {
    title: { en: 'Keep {what you want to see.}', ja: '見たいものだけ、{残す。}', 'zh-TW': '只留下{想看的。}' },
    labels: switches.map((words, index) => ({
      x: 526 + index,
      y: 329 + index * 86.3,
      look: 'row',
      size: { en: 38, ja: 42, 'zh-TW': 44 },
      words,
    })),
  },
  start: {
    title: { en: 'Ready in {3 steps.}', ja: '{3ステップ}で、すぐ使える。', 'zh-TW': '{3 個步驟}，馬上開始。' },
    labels: [
      { x: 292, y: 872, number: 1, words: { en: 'Add it to your browser', ja: 'ブラウザに追加', 'zh-TW': '加到瀏覽器' } },
      { x: 840, y: 872, number: 2, words: { en: 'Go fullscreen', ja: '配信を全画面に', 'zh-TW': '把直播切到全螢幕' } },
      { x: 1388, y: 872, number: 3, words: { en: 'Chat is right there', ja: 'チャットが出てくる', 'zh-TW': '聊天室就出現了' } },
    ],
  },
  trip: {
    height: 900,
    title: { en: 'Same chat, {out and back.}' },
    labels: [
      { x: 364, y: 806, words: { en: "YouTube's page" } },
      { x: 1300, y: 806, words: { en: 'Fullscreen overlay' } },
      { x: 821, y: 271, look: 'plain', size: { en: 44 }, words: { en: 'Borrow' } },
      { x: 821, y: 612, look: 'plain', size: { en: 44 }, words: { en: 'Return' } },
      { x: 554, y: 430, look: 'note', size: { en: 38 }, words: { en: 'Its place|is kept' } },
    ],
  },
}

export const controls = {
  en: {
    title: 'Point at chat,|and {the controls appear.}',
    resize: 'Drag an edge|to resize',
    settings: 'Open settings',
    move: 'Drag to move',
    adjust: 'Adjust position|and size',
    toggle: 'Turn chat on or off',
  },
  ja: {
    title: 'チャットに|ポインターを重ねると、|{操作ボタンが出る。}',
    resize: '端をドラッグで|サイズ変更',
    settings: '設定を開く',
    move: 'ドラッグで移動',
    adjust: '位置とサイズ|を調整',
    toggle: 'チャットのオン・オフ',
  },
  'zh-TW': {
    title: '游標移到聊天室，|{按鈕就會出現。}',
    resize: '拖曳邊緣|調整大小',
    settings: '開啟設定',
    move: '拖曳以移動',
    adjust: '調整位置|與大小',
    toggle: '開啟或關閉聊天室',
  },
}

export const checks = {
  en: {
    title: 'Chat not {showing up?}',
    intro: 'Check from the top. If the answer is no, do this:',
    no: 'No',
    steps: [
      ['Is it a live stream, or an archive with chat replay?', 'There is no chat to show on this video.'],
      ["Did you use the player's own fullscreen button?", 'Use the button at the bottom right of the player.'],
      ['Is there a chat button in the player controls?', 'Leave fullscreen, reload the page once, and go fullscreen again.'],
      ['Is the chat button on?|(A line under it means on.)', 'Press it, or turn chat on in the toolbar popup.'],
      ["Outside fullscreen, does YouTube's own chat load?", 'The chat itself is unavailable, or not ready yet.'],
    ],
    end: ['All yes? {It may be a bug.}', 'Please send a bug report.'],
  },
  ja: {
    title: 'チャットが{出ないときは}',
    intro: '上から順に確かめて、「いいえ」ならこうします。',
    no: 'いいえ',
    steps: [
      ['ライブ配信か、チャットリプレイのあるアーカイブですか？', '表示できるチャットのない動画です。'],
      ['プレイヤーの全画面ボタンを使いましたか？', 'プレイヤー右下のボタンを押します。'],
      ['プレイヤーの操作ボタンに、チャットボタンはありますか？', '全画面を解除し、ページを一度再読み込みして、もう一度全画面にします。'],
      ['チャットボタンはオンですか？|オンのときは下線が付きます。', 'ボタンを押すか、ツールバーのポップアップで有効にします。'],
      ['全画面を解除すると、YouTube本来のチャットは読み込まれますか？', 'チャット自体が使えないか、まだ準備中です。'],
    ],
    end: ['ぜんぶ「はい」なら、{不具合かもしれません。}', '報告していただけると助かります。'],
  },
  'zh-TW': {
    title: '聊天室{沒有出現？}',
    intro: '從上往下檢查，如果答案是「否」，就這樣做：',
    no: '否',
    steps: [
      ['這是直播，或有聊天重播的|直播存檔嗎？', '這部影片沒有可以顯示的聊天室。'],
      ['是用播放器的全螢幕按鈕|進入全螢幕嗎？', '請按播放器右下方的全螢幕按鈕。'],
      ['播放器控制列中有聊天按鈕嗎？', '離開全螢幕，重新載入頁面一次，|再進入全螢幕。'],
      ['聊天按鈕是開啟的嗎？|開啟時，下方會有一條線。', '按一下按鈕，或在工具列的|彈出視窗中啟用。'],
      ['離開全螢幕後，|YouTube 原本的聊天室能載入嗎？', '聊天室本身無法使用，或還沒準備好。'],
    ],
    end: ['全部都符合？{可能是程式的問題。}', '歡迎回報問題。'],
  },
}
