import type { LanguageCode } from '../../shared/types';

export interface UpdaterTranslations {
  softwareUpdates: string;
  currentVersion: string;
  latestVersion: string;
  checkForUpdates: string;
  checkingUpdates: string;
  updateAvailable: string;
  upToDate: string;
  downloadingUpdate: string;
  downloadUpdate: string;
  cancelDownload: string;
  installAndRestart: string;
  viewOnGithub: string;
  autoCheckUpdates: string;
  updateUnconfigured: string;
  sha512VerifiedBadge: string;
  releaseNotesLabel: string;
  noReleaseNotes: string;
  pasteClipboard: string;
  dropStatementHint: string;
  // User Data Storage Location
  storageLocation: string;
  storageLocationDesc: string;
  openDataFolder: string;
  changeDataFolder: string;
  resetDataFolder: string;
  defaultLocation: string;
  customLocation: string;
  storageMovedToast: string;
  storageResetToast: string;
  // 5-Step Spotlight First-Launch Tour
  welcomeGuide: string;
  replayGuide: string;
  onboardingSkip: string;
  onboardingBack: string;
  onboardingNext: string;
  onboardingStart: string;
  onboardStep1Title: string;
  onboardStep1Desc: string;
  onboardHeroTitle: string;
  onboardHeroDesc: string;
  onboardHeroClockTitle: string;
  onboardHeroClockDesc: string;
  onboardHeroAlertTitle: string;
  onboardHeroAlertDesc: string;
  onboardHeroFavTitle: string;
  onboardHeroFavDesc: string;
  onboardStep2Title: string;
  onboardStep2Desc: string;
  onboardFeatChartsTitle: string;
  onboardFeatChartsDesc: string;
  onboardFeatSplitTitle: string;
  onboardFeatSplitDesc: string;
  onboardFeatReplayTitle: string;
  onboardFeatReplayDesc: string;
  onboardStep3Title: string;
  onboardStep3Desc: string;
  onboardPortfolioCardDesc: string;
  onboardBrokerCardDesc: string;
  onboardStep4Title: string;
  onboardStep4Desc: string;
}

export const UPDATER_TRANSLATIONS: Record<LanguageCode, UpdaterTranslations> = {
  en: {
    softwareUpdates: 'Software Update',
    currentVersion: 'Installed Version',
    latestVersion: 'Latest Version',
    checkForUpdates: 'Check for Updates',
    checkingUpdates: 'Checking for updates...',
    updateAvailable: 'Update Available',
    upToDate: 'Up to Date',
    downloadingUpdate: 'Downloading Update',
    downloadUpdate: 'Download Update',
    cancelDownload: 'Cancel',
    installAndRestart: 'Install & Restart',
    viewOnGithub: 'Release Page',
    autoCheckUpdates: 'Automatically check for updates',
    updateUnconfigured: 'Update checks will work once the official repository is linked.',
    sha512VerifiedBadge: 'Integrity Verified',
    releaseNotesLabel: "What's New",
    noReleaseNotes: 'No release notes included.',
    pasteClipboard: 'Paste Clipboard',
    dropStatementHint: 'Drop .csv / .tsv / .txt / .xls statement file here, or paste table rows',
    storageLocation: 'Data Storage Location',
    storageLocationDesc: 'Local folder holding your watchlist, positions, alerts, drawings, and journal.',
    openDataFolder: 'Open Folder',
    changeDataFolder: 'Change…',
    resetDataFolder: 'Restore Default',
    defaultLocation: 'Default',
    customLocation: 'Custom',
    storageMovedToast: 'Data storage folder updated',
    storageResetToast: 'Restored default storage location',
    welcomeGuide: 'Welcome to LuminaStock',
    replayGuide: 'Welcome Guide',
    onboardingSkip: 'Skip',
    onboardingBack: 'Back',
    onboardingNext: 'Next',
    onboardingStart: 'Get Started',
    onboardStep1Title: 'Search & Display Preferences',
    onboardStep1Desc:
      'Press Ctrl+K to search US, HK, A-share, European, Japanese, Korean or Taiwan stocks by symbol, name or pinyin. Type ">" for commands. Pick your language and price colors:',
    onboardHeroTitle: 'Quote Header',
    onboardHeroDesc: 'Price, valuation ratios, 52-week range and your own P&L sit above the chart:',
    onboardHeroClockTitle: 'Exchange Clock',
    onboardHeroClockDesc:
      'Shows open/closed status with daylight saving applied, plus open, high, low, P/E, P/B, turnover and volume.',
    onboardHeroAlertTitle: 'Price Alerts & Position',
    onboardHeroAlertDesc:
      'Set price or daily % alerts; they keep running from the tray. Enter shares and average cost to draw your cost line on the chart.',
    onboardHeroFavTitle: 'Add to Watchlist (Ctrl+D)',
    onboardHeroFavDesc:
      'Starred symbols show up in the sidebar, the mini-widget and background quote refresh.',
    onboardStep2Title: 'Charts, Quant Panel & Split View',
    onboardStep2Desc: 'Everything is calculated on your computer. No API key needed:',
    onboardFeatChartsTitle: '11 Chart Types & Indicators',
    onboardFeatChartsDesc:
      'Switch between candlestick, Heikin-Ashi, hollow and HLC bars. Add MA/EMA/BOLL/VWAP, MACD/RSI/KDJ, or open the Quant panel for an 8-indicator score and pivot support/resistance lines.',
    onboardFeatSplitTitle: '2-Split & 4-Grid Layout',
    onboardFeatSplitDesc:
      'Watch several symbols or timeframes at once, or overlay up to 3 symbols on one % comparison chart.',
    onboardFeatReplayTitle: 'Bar Replay & Drawings',
    onboardFeatReplayDesc:
      'Replay history at 1x–4x or step bar by bar with a $100k practice account, draw horizontal levels, and export PNG or CSV.',
    onboardStep3Title: 'Watchlist, Portfolio & Broker Import',
    onboardStep3Desc:
      'Group your watchlist, or switch between the card overview, market heatmap and Portfolio X-Ray from these icons (Ctrl+B toggles the sidebar):',
    onboardPortfolioCardDesc:
      'Benchmark Alpha · Volatility · Max Drawdown · HHI · Rebalancer · Matrix',
    onboardBrokerCardDesc: 'CSV / XLS / clipboard import · read-only IBKR Flex, Alpaca, MiniQMT',
    onboardStep4Title: 'Desktop Tools, Storage & Appearance',
    onboardStep4Desc:
      'Hide amounts with privacy mode, open the floating mini-widget (Alt+Shift+M), hide the window with Alt+Shift+S, check for updates, or move your data folder:',
  },
  'zh-CN': {
    softwareUpdates: '软件更新',
    currentVersion: '当前版本',
    latestVersion: '最新版本',
    checkForUpdates: '检查更新',
    checkingUpdates: '正在检查新版本...',
    updateAvailable: '有新版本',
    upToDate: '已是最新版本',
    downloadingUpdate: '正在下载更新',
    downloadUpdate: '下载更新',
    cancelDownload: '取消',
    installAndRestart: '安装并重启',
    viewOnGithub: '版本详情',
    autoCheckUpdates: '自动检查更新',
    updateUnconfigured: '尚未关联发布仓库，关联后才能检查更新。',
    sha512VerifiedBadge: '校验通过',
    releaseNotesLabel: '更新内容',
    noReleaseNotes: '暂无更新说明。',
    pasteClipboard: '粘贴剪贴板',
    dropStatementHint: '拖拽 .csv / .tsv / .txt / .xls 持仓文件到此，或直接粘贴表格文本',
    storageLocation: '用户资料存储位置',
    storageLocationDesc: '本地保存自选股、持仓、预警规则、画线与交易日志的文件夹。',
    openDataFolder: '打开目录',
    changeDataFolder: '更改目录…',
    resetDataFolder: '恢复默认',
    defaultLocation: '默认路径',
    customLocation: '自定义',
    storageMovedToast: '资料存储路径已更新',
    storageResetToast: '已恢复默认资料存储路径',
    welcomeGuide: '欢迎使用 LuminaStock',
    replayGuide: '新手引导',
    onboardingSkip: '跳过',
    onboardingBack: '上一步',
    onboardingNext: '下一步',
    onboardingStart: '开始使用',
    onboardStep1Title: '搜索与显示偏好',
    onboardStep1Desc: '按 Ctrl+K，用代码、公司名或拼音搜索美股、港股、A 股以及欧日韩台股票，输入「>」打开命令面板。先选好界面语言和涨跌颜色：',
    onboardHeroTitle: '行情头栏',
    onboardHeroDesc: '价格、估值指标、52 周区间和你的持仓盈亏都在图表上方：',
    onboardHeroClockTitle: '交易所时钟',
    onboardHeroClockDesc: '按夏令时显示开休市状态，并列出开高低收、市盈率、市净率、换手率、52 周区间和成交额。',
    onboardHeroAlertTitle: '到价提醒与持仓',
    onboardHeroAlertDesc: '可设价格或日涨跌幅提醒，窗口关到托盘后仍会提醒；录入持仓股数和成本价，主图上会画出成本线。',
    onboardHeroFavTitle: '加入自选 (Ctrl+D)',
    onboardHeroFavDesc: '加星标的股票会出现在左侧自选栏和悬浮小组件，并在后台刷新报价。',
    onboardStep2Title: '图表、量化面板与分屏',
    onboardStep2Desc: '全部在本机计算，不需要 API Key：',
    onboardFeatChartsTitle: '11 种图表与技术指标',
    onboardFeatChartsDesc:
      '可切换 K 线、空心 K 线、平均 K 线、面积线等；支持 MA/EMA/BOLL/VWAP 叠加和 MACD/RSI/KDJ 副图，量化面板里有 8 项指标评分和枢轴支撑阻力线。',
    onboardFeatSplitTitle: '双窗与四窗分屏',
    onboardFeatSplitDesc: '同时看多只股票或多个周期，也可以把最多 3 只叠在同一张涨跌幅对比图上。',
    onboardFeatReplayTitle: 'K 线回放与画线',
    onboardFeatReplayDesc: '按 1x–4x 速度或逐根回放历史行情（内置 10 万美元模拟账户），可画水平参考线，也能导出 PNG 或 CSV。',
    onboardStep3Title: '自选、持仓分析与券商导入',
    onboardStep3Desc: '用上方图标管理自选分组，或切换到卡片总览、市场热力图和持仓透视 (Ctrl+B 收起侧栏)：',
    onboardPortfolioCardDesc:
      '跨市场基准 Alpha · 年化波动率 · 最大回撤 · HHI 风险 · 再平衡 · 相关性矩阵',
    onboardBrokerCardDesc: 'CSV/TSV/XLS 和剪贴板导入 · IBKR Flex / Alpaca / MiniQMT 只读接口',
    onboardStep4Title: '桌面工具、数据位置与外观',
    onboardStep4Desc: '可开启隐私模式隐藏金额，打开悬浮小组件 (Alt+Shift+M)，用 Alt+Shift+S 快速隐藏窗口，检查更新或更换数据文件夹：',
  },
  'zh-TW': {
    softwareUpdates: '軟體更新',
    currentVersion: '目前版本',
    latestVersion: '最新版本',
    checkForUpdates: '檢查更新',
    checkingUpdates: '正在檢查新版本...',
    updateAvailable: '有新版本',
    upToDate: '已是最新版本',
    downloadingUpdate: '正在下載更新',
    downloadUpdate: '下載更新',
    cancelDownload: '取消',
    installAndRestart: '安裝並重啟',
    viewOnGithub: '版本頁面',
    autoCheckUpdates: '自動檢查更新',
    updateUnconfigured: '尚未關聯發布倉庫，關聯後才能檢查更新。',
    sha512VerifiedBadge: '校驗通過',
    releaseNotesLabel: '更新內容',
    noReleaseNotes: '尚無更新說明。',
    pasteClipboard: '貼上剪貼簿',
    dropStatementHint: '拖曳 .csv / .tsv / .txt / .xls 對帳單到此，或直接貼上表格內容',
    storageLocation: '用戶資料儲存位置',
    storageLocationDesc: '本機儲存自選股、持倉、預警、畫線與交易日誌的資料夾。',
    openDataFolder: '開啟目錄',
    changeDataFolder: '變更位置…',
    resetDataFolder: '恢復預設',
    defaultLocation: '預設路徑',
    customLocation: '自訂',
    storageMovedToast: '資料儲存位置已更新',
    storageResetToast: '已恢復預設儲存位置',
    welcomeGuide: '歡迎使用 LuminaStock',
    replayGuide: '新手引導',
    onboardingSkip: '略過',
    onboardingBack: '上一步',
    onboardingNext: '下一步',
    onboardingStart: '開始使用',
    onboardStep1Title: '搜尋與顯示偏好',
    onboardStep1Desc: '按 Ctrl+K，用代碼、公司名稱或拼音搜尋美股、港股、A 股以及歐日韓台股票，輸入「>」開啟命令面板。先選好介面語言與漲跌顏色：',
    onboardHeroTitle: '行情標頭',
    onboardHeroDesc: '價格、估值指標、52 週區間和你的持倉損益都在圖表上方：',
    onboardHeroClockTitle: '交易所時鐘',
    onboardHeroClockDesc: '依夏令時間顯示開休市狀態，並列出開高低收、本益比、股價淨值比、週轉率、52 週區間與成交額。',
    onboardHeroAlertTitle: '到價提醒與持倉',
    onboardHeroAlertDesc: '可設定價格或日漲跌幅提醒，視窗關到系統匣後仍會提醒；輸入持倉股數與成本價，主圖會畫出成本線。',
    onboardHeroFavTitle: '加入自選 (Ctrl+D)',
    onboardHeroFavDesc: '加星號的股票會出現在左側自選欄與懸浮小工具，並在背景更新報價。',
    onboardStep2Title: '圖表、量化面板與分割畫面',
    onboardStep2Desc: '全部在本機計算，不需要 API Key：',
    onboardFeatChartsTitle: '11 種圖表與技術指標',
    onboardFeatChartsDesc:
      '可切換 K 線、空心 K 線、平均 K 線、面積線等；支援 MA/EMA/BOLL/VWAP 疊加與 MACD/RSI/KDJ 副圖，量化面板內有 8 項指標評分與樞軸支撐壓力線。',
    onboardFeatSplitTitle: '雙窗與四窗分割',
    onboardFeatSplitDesc: '同時看多檔股票或多個週期，也可以把最多 3 檔疊在同一張漲跌幅比較圖上。',
    onboardFeatReplayTitle: 'K 線回放與畫線',
    onboardFeatReplayDesc: '以 1x–4x 速度或逐根回放歷史行情（內建 10 萬美元模擬帳戶），可畫水平參考線，也能匯出 PNG 或 CSV。',
    onboardStep3Title: '自選、持倉分析與券商匯入',
    onboardStep3Desc: '用上方圖示管理自選分組，或切換到卡片總覽、市場熱力圖與持倉透視 (Ctrl+B 收合側欄)：',
    onboardPortfolioCardDesc:
      '基準對比 Alpha · 年化波動率 · 最大回撤 · HHI · 再平衡 · 相關性矩陣',
    onboardBrokerCardDesc: 'CSV/TSV/XLS 與剪貼簿匯入 · IBKR Flex / Alpaca / MiniQMT 唯讀介面',
    onboardStep4Title: '桌面工具、資料位置與外觀',
    onboardStep4Desc: '可開啟隱私模式隱藏金額，開啟懸浮小工具 (Alt+Shift+M)，用 Alt+Shift+S 快速隱藏視窗，檢查更新或更換資料資料夾：',
  },
  ja: {
    softwareUpdates: 'ソフトウェアアップデート',
    currentVersion: '現在のバージョン',
    latestVersion: '最新バージョン',
    checkForUpdates: 'アップデートを確認',
    checkingUpdates: 'アップデートを確認中...',
    updateAvailable: 'アップデートあり',
    upToDate: '最新バージョンです',
    downloadingUpdate: 'ダウンロード中',
    downloadUpdate: 'アップデートを入手',
    cancelDownload: 'キャンセル',
    installAndRestart: 'インストールして再起動',
    viewOnGithub: 'リリースページ',
    autoCheckUpdates: 'アップデートを自動確認する',
    updateUnconfigured: '公式リポジトリと連携後に自動アップデートが有効になります。',
    sha512VerifiedBadge: '整合性確認済み',
    releaseNotesLabel: '更新内容',
    noReleaseNotes: 'リリースノートはありません。',
    pasteClipboard: 'クリップボードから貼付',
    dropStatementHint: '.csv / .tsv / .txt / .xls ファイルをドロップするか表データを貼り付け',
    storageLocation: 'データ保存先',
    storageLocationDesc: 'ウォッチリスト、保有銘柄、アラート、描画ラインを保存するローカルフォルダ。',
    openDataFolder: 'フォルダを開く',
    changeDataFolder: '変更…',
    resetDataFolder: '既定に戻す',
    defaultLocation: '既定',
    customLocation: 'カスタム',
    storageMovedToast: '保存先フォルダを更新しました',
    storageResetToast: '既定の保存先に戻しました',
    welcomeGuide: 'LuminaStock へようこそ',
    replayGuide: 'スタートガイド',
    onboardingSkip: 'スキップ',
    onboardingBack: '戻る',
    onboardingNext: '次へ',
    onboardingStart: 'はじめる',
    onboardStep1Title: 'グローバル検索と表示設定',
    onboardStep1Desc:
      'Ctrl+K でいつでも米国・日本・香港・中国・欧州株を検索（">" でコマンドパレット）。言語と騰落カラーを設定してください：',
    onboardHeroTitle: 'リアルタイム相場ヘッダーと操作',
    onboardHeroDesc:
      '現在値、市場取引時間、主要指標、保有損益を一か所で素早く確認できます：',
    onboardHeroClockTitle: '取引所時計とバリュエーション指標',
    onboardHeroClockDesc:
      'サマータイム対応の開場・閉場ステータスと四本値・PER・PBR・出来高を表示します。',
    onboardHeroAlertTitle: '価格アラートと平均取得単価ライン',
    onboardHeroAlertDesc:
      'バックグラウンド監視用の価格アラートや、保有株数・コストの登録を行えます。',
    onboardHeroFavTitle: 'ワンクリックお気に入り登録 (Ctrl+D)',
    onboardHeroFavDesc:
      'お気に入り登録した銘柄は左側のウォッチリストやミニウィジェットと自動同期します。',
    onboardStep2Title: '11種類のチャート・定量分析・マルチ画面',
    onboardStep2Desc: 'API キー不要ですべてローカルで瞬時に計算されます：',
    onboardFeatChartsTitle: '11種のチャートと定量コンセンサス',
    onboardFeatChartsDesc:
      '平均足やロウソク足、MA/BOLL/MACD/KDJ、ワンクリックでのピボットライン描画に対応。',
    onboardFeatSplitTitle: '2分割・4分割ライブマルチ画面',
    onboardFeatSplitDesc: '複数の時間軸や銘柄を並べて同時監視し、騰落率比較も行えます。',
    onboardFeatReplayTitle: 'バーリプレイと水平線保存',
    onboardFeatReplayDesc: '過去チャートの倍速再生やデモ売買、PNG/CSV エクスポートが可能です。',
    onboardStep3Title: 'ウォッチリスト・ポートフォリオ分析・連携',
    onboardStep3Desc:
      'リスト管理に加え、ヒートマップや Portfolio X-Ray 分析画面へここからワンクリックで切替（Ctrl+B でサイドバー開閉）：',
    onboardPortfolioCardDesc:
      'ベンチマーク Alpha · ボラティリティ · 最大ドローダウン · HHI · 相関行列',
    onboardBrokerCardDesc:
      'UTF-8 / GB18030 CSV・XLS インポート · IBKR Flex / Alpaca 読み取り専用同期',
    onboardStep4Title: 'デスクトップ常駐・保存先フォルダ・外観',
    onboardStep4Desc:
      '金額マスク表示、Alt+Shift+M のミニウィジェット、Alt+Shift+S ボスキーを搭載。下の保存先や外観も変更できます：',
  },
  ko: {
    softwareUpdates: '소프트웨어 업데이트',
    currentVersion: '현재 버전',
    latestVersion: '최신 버전',
    checkForUpdates: '업데이트 확인',
    checkingUpdates: '업데이트 확인 중...',
    updateAvailable: '새 버전 있음',
    upToDate: '최신 버전입니다',
    downloadingUpdate: '다운로드 중',
    downloadUpdate: '업데이트 다운로드',
    cancelDownload: '취소',
    installAndRestart: '설치 및 재시작',
    viewOnGithub: '릴리스 페이지',
    autoCheckUpdates: '자동으로 업데이트 확인',
    updateUnconfigured: '공식 저장소와 연결되면 자동 업데이트가 활성화됩니다.',
    sha512VerifiedBadge: '무결성 확인됨',
    releaseNotesLabel: '변경 사항',
    noReleaseNotes: '릴리스 노트가 없습니다.',
    pasteClipboard: '클립보드 붙여넣기',
    dropStatementHint: '.csv / .tsv / .txt / .xls 파일을 드롭하거나 표 데이터를 붙여넣으세요',
    storageLocation: '데이터 저장 위치',
    storageLocationDesc: '관심 종목, 보유 내역, 알림, 차트 선 및 일지가 저장되는 로컬 폴더입니다.',
    openDataFolder: '폴더 열기',
    changeDataFolder: '변경…',
    resetDataFolder: '기본값 복원',
    defaultLocation: '기본',
    customLocation: '사용자 지정',
    storageMovedToast: '데이터 저장 위치가 변경되었습니다',
    storageResetToast: '기본 저장 위치로 복원되었습니다',
    welcomeGuide: 'LuminaStock 시작하기',
    replayGuide: '시작 가이드',
    onboardingSkip: '건너뛰기',
    onboardingBack: '이전',
    onboardingNext: '다음',
    onboardingStart: '시작하기',
    onboardStep1Title: '글로벌 검색 및 표시 설정',
    onboardStep1Desc:
      'Ctrl+K 로 언제든 미국·한국·홍콩·중국·일본·유럽 종목을 검색하고 ">" 로 명령 팔레트를 여세요. 언어와 등락 색상을 선택하세요:',
    onboardHeroTitle: '실시간 시세 헤더 및 빠른 실행',
    onboardHeroDesc:
      '현재가, 시장 개장 시간, 주요 가치지표 및 보유 손익을 차트 위에서 바로 확인합니다:',
    onboardHeroClockTitle: '거래소 시간 및 시가·PER·거래대금',
    onboardHeroClockDesc:
      '서머타임이 반영된 개장/장마감 배지와 함께 52주 범위, PER, PBR, 회전율을 한눈에 제공합니다.',
    onboardHeroAlertTitle: '목표가 알림 및 평단가 라인',
    onboardHeroAlertDesc:
      '트레이 백그라운드에서 가격 도달 알림을 감시하고 보유 단가를 차트에 직접 표시합니다.',
    onboardHeroFavTitle: '관심 종목 원클릭 즐겨찾기 (Ctrl+D)',
    onboardHeroFavDesc:
      '별 아이콘을 누르면 좌측 관심 목록과 플로팅 위젯에 즉시 동기화됩니다.',
    onboardStep2Title: '11가지 차트, 퀀트 분석 및 멀티 화면',
    onboardStep2Desc: '별도 API 키 없이 모든 지표와 분석이 로컬에서 즉시 계산됩니다:',
    onboardFeatChartsTitle: '11종 차트와 퀀트 컨센서스 패널',
    onboardFeatChartsDesc:
      '캔들·하이킨아시·영역형 차트, MA/BOLL/MACD/KDJ 지표, 원클릭 피벗 지지/저항선을 제공합니다.',
    onboardFeatSplitTitle: '2분할 / 4분할 멀티 차트 & 수익률 비교',
    onboardFeatSplitDesc: '여러 종목과 주기를 동시에 모니터링하고 최대 3개 종목을 % 축으로 비교합니다.',
    onboardFeatReplayTitle: '과거 캔들 리플레이 및 모의 투자',
    onboardFeatReplayDesc: '1x~4x 배속 재생과 가상 $100k 테스트, 수평선 저장 및 PNG/CSV 내보내기를 지원합니다.',
    onboardStep3Title: '관심 목록, 포트폴리오 X-Ray 및 가져오기',
    onboardStep3Desc:
      '그룹 정리, 히트맵 및 Portfolio X-Ray 분석 뷰로 바로 전환하세요 (Ctrl+B 로 사이드바 열기/닫기):',
    onboardPortfolioCardDesc:
      '벤치마크 Alpha · 변동성 · 최대 낙폭 · HHI 위험 · 리밸런서 · 상관행렬',
    onboardBrokerCardDesc:
      'CSV/XLS & 클립보드 파싱 · 암호화된 IBKR Flex / Alpaca 읽기 전용 동기화',
    onboardStep4Title: '데스크톱 도우미, 로컬 폴더 및 테마',
    onboardStep4Desc:
      '금액 가림 모드, 미니 위젯(Alt+Shift+M), 보스 키(Alt+Shift+S), 트레이 알림 및 로컬 저장 폴더를 관리할 수 있습니다:',
  },
  de: {
    softwareUpdates: 'Softwareupdate',
    currentVersion: 'Installierte Version',
    latestVersion: 'Neueste Version',
    checkForUpdates: 'Nach Updates suchen',
    checkingUpdates: 'Suche nach Updates...',
    updateAvailable: 'Update verfügbar',
    upToDate: 'Auf dem neuesten Stand',
    downloadingUpdate: 'Wird geladen',
    downloadUpdate: 'Update laden',
    cancelDownload: 'Abbrechen',
    installAndRestart: 'Installieren & neu starten',
    viewOnGithub: 'Release-Seite',
    autoCheckUpdates: 'Automatisch nach Updates suchen',
    updateUnconfigured: 'Updates werden aktiv, sobald das offizielle Repository verknüpft ist.',
    sha512VerifiedBadge: 'Integrität bestätigt',
    releaseNotesLabel: 'Neuerungen',
    noReleaseNotes: 'Keine Hinweise vorhanden.',
    pasteClipboard: 'Aus Zwischenablage einfügen',
    dropStatementHint: '.csv / .tsv / .txt / .xls Datei hier ablegen oder Tabelle einfügen',
    storageLocation: 'Speicherort der Benutzerdaten',
    storageLocationDesc: 'Lokaler Ordner für Watchlist, Positionen, Alarme, Linien und Journal.',
    openDataFolder: 'Ordner öffnen',
    changeDataFolder: 'Ändern…',
    resetDataFolder: 'Standard',
    defaultLocation: 'Standard',
    customLocation: 'Benutzerdefiniert',
    storageMovedToast: 'Speicherort aktualisiert',
    storageResetToast: 'Standardspeicherort wiederhergestellt',
    welcomeGuide: 'Willkommen bei LuminaStock',
    replayGuide: 'Einführung',
    onboardingSkip: 'Überspringen',
    onboardingBack: 'Zurück',
    onboardingNext: 'Weiter',
    onboardingStart: 'Loslegen',
    onboardStep1Title: 'Globale Suche & Konventionen',
    onboardStep1Desc:
      'Drücken Sie Ctrl+K für globale Aktiensuchen oder tippen Sie ">" für Befehle. Wählen Sie Sprache und Kursfarben:',
    onboardHeroTitle: 'Live-Kursleiste & Schnellaktionen',
    onboardHeroDesc:
      'Aktueller Kurs, Handelszeiten, Bewertungskennzahlen und Ihr Positions-GuV auf einen Blick:',
    onboardHeroClockTitle: 'Börsenuhr & Kennzahlenband',
    onboardHeroClockDesc:
      'Live-Status (Offen/Geschlossen) inklusive Open/High/Low, KGV, KBV, 52W-Spanne und Volumen.',
    onboardHeroAlertTitle: 'Preisalarme & Einstandskurs-Linie',
    onboardHeroAlertDesc:
      'Hintergrund-Preisalarme einrichten oder Stückzahl & Einstandskurs direkt im Chart markieren.',
    onboardHeroFavTitle: 'Zur Watchlist hinzufügen (Ctrl+D)',
    onboardHeroFavDesc:
      'Mit einem Klick in Watchlist, Mini-Widget und Hintergrundüberwachung synchronisieren.',
    onboardStep2Title: '11 Charttypen, Quant-Engine & Split-Ansicht',
    onboardStep2Desc: 'Alles läuft sofort lokal ohne API-Schlüssel:',
    onboardFeatChartsTitle: '11 Chartstile & Quant-Panel',
    onboardFeatChartsDesc:
      'Candlestick, Heikin-Ashi, MA/EMA/BOLL/VWAP, MACD/RSI/KDJ sowie 1-Klick-Pivot-Linien.',
    onboardFeatSplitTitle: '2er- & 4er-Multichart-Arbeitsbereich',
    onboardFeatSplitDesc: 'Mehrere Werte oder Zeitrahmen parallel beobachten und % vergleichen.',
    onboardFeatReplayTitle: 'Historisches Replay & Linien',
    onboardFeatReplayDesc: 'Kerzen in 1x–4x abspielen, Linien zeichnen und PNG/CSV exportieren.',
    onboardStep3Title: 'Watchlist, Portfolio X-Ray & Depotimport',
    onboardStep3Desc:
      'Verwalten Sie Gruppen oder wechseln Sie zu Raster, Heatmap und Portfolio X-Ray (Ctrl+B klappt Seitenleiste):',
    onboardPortfolioCardDesc:
      'Benchmark-Alpha · Volatilität · Max Drawdown · HHI · Rebalancer · Korrelation',
    onboardBrokerCardDesc:
      'CSV/XLS & Zwischenablage · Verschlüsselte IBKR Flex / Alpaca / MiniQMT-Anbindung',
    onboardStep4Title: 'Desktop-Begleiter, Speicherort & Design',
    onboardStep4Desc:
      'Privatmodus, schwebendes Mini-Widget (Alt+Shift+M), Boss-Key (Alt+Shift+S) sowie lokaler Speicherordner:',
  },
  fr: {
    softwareUpdates: 'Mise à jour',
    currentVersion: 'Version installée',
    latestVersion: 'Dernière version',
    checkForUpdates: 'Rechercher des mises à jour',
    checkingUpdates: 'Recherche en cours...',
    updateAvailable: 'Mise à jour disponible',
    upToDate: 'À jour',
    downloadingUpdate: 'Téléchargement',
    downloadUpdate: 'Télécharger',
    cancelDownload: 'Annuler',
    installAndRestart: 'Installer et redémarrer',
    viewOnGithub: 'Page de version',
    autoCheckUpdates: 'Vérifier automatiquement les mises à jour',
    updateUnconfigured: 'Les mises à jour seront actives une fois le dépôt officiel relié.',
    sha512VerifiedBadge: 'Intégrité vérifiée',
    releaseNotesLabel: 'Nouveautés',
    noReleaseNotes: 'Aucune note fournie.',
    pasteClipboard: 'Coller le presse-papiers',
    dropStatementHint: 'Déposez un fichier .csv / .tsv / .txt / .xls ici ou collez votre tableau',
    storageLocation: 'Emplacement des données',
    storageLocationDesc: 'Dossier local contenant votre liste, positions, alertes, tracés et journal.',
    openDataFolder: 'Ouvrir',
    changeDataFolder: 'Modifier…',
    resetDataFolder: 'Par défaut',
    defaultLocation: 'Par défaut',
    customLocation: 'Personnalisé',
    storageMovedToast: 'Dossier de données mis à jour',
    storageResetToast: 'Emplacement par défaut restauré',
    welcomeGuide: 'Bienvenue dans LuminaStock',
    replayGuide: 'Guide de bienvenue',
    onboardingSkip: 'Passer',
    onboardingBack: 'Précédent',
    onboardingNext: 'Suivant',
    onboardingStart: 'Commencer',
    onboardStep1Title: 'Recherche globale & préférences',
    onboardStep1Desc:
      'Appuyez sur Ctrl+K pour rechercher toute action mondiale ou tapez ">" pour les commandes. Choisissez langue et couleurs :',
    onboardHeroTitle: 'En-tête en direct & raccourcis',
    onboardHeroDesc:
      'Consultez le cours en direct, l’heure du marché, les ratios clés et votre P&L :',
    onboardHeroClockTitle: 'Horloge boursière & bandeau de métriques',
    onboardHeroClockDesc:
      'Statut Ouvert/Fermé en direct avec Open/Haut/Bas, PER, PBR, volume et 52 semaines.',
    onboardHeroAlertTitle: 'Alertes de prix & prix de revient',
    onboardHeroAlertDesc:
      'Configurez des alertes silencieuses ou enregistrez votre position pour la tracer sur le graphique.',
    onboardHeroFavTitle: 'Ajout rapide aux favoris (Ctrl+D)',
    onboardHeroFavDesc:
      'Épinglez un titre dans votre liste latérale et votre mini-widget flottant.',
    onboardStep2Title: '11 graphiques, Quant & Vue scindée',
    onboardStep2Desc: 'Tout s’exécute localement sans clé API :',
    onboardFeatChartsTitle: '11 styles & moteur quantitatif',
    onboardFeatChartsDesc:
      'Chandeliers, Heikin-Ashi, MA/EMA/BOLL/VWAP, MACD/RSI/KDJ et points Pivot en un clic.',
    onboardFeatSplitTitle: 'Grille 2 ou 4 graphiques interactive',
    onboardFeatSplitDesc: 'Suivez plusieurs actifs ou horizons en parallèle et comparez en %.',
    onboardFeatReplayTitle: 'Replay historique & lignes',
    onboardFeatReplayDesc: 'Rejouez les bougies (1x–4x), tracez des seuils et exportez en PNG/CSV.',
    onboardStep3Title: 'Liste, Portfolio X-Ray & import',
    onboardStep3Desc:
      'Gérez vos groupes ou passez en Vue Grille, Carte Thermique et Portfolio X-Ray (Ctrl+B) :',
    onboardPortfolioCardDesc:
      'Alpha · Volatilité · Drawdown max · HHI · Rééquilibrage · Corrélation',
    onboardBrokerCardDesc:
      'Import CSV/XLS & presse-papiers · Synchro chiffrée IBKR Flex / Alpaca / MiniQMT',
    onboardStep4Title: 'Compagnon bureau, dossier & apparence',
    onboardStep4Desc:
      'Masquage des montants, mini-widget (Alt+Shift+M), touche discrète (Alt+Shift+S) et choix du dossier local :',
  },
  es: {
    softwareUpdates: 'Actualización de software',
    currentVersion: 'Versión instalada',
    latestVersion: 'Última versión',
    checkForUpdates: 'Buscar actualizaciones',
    checkingUpdates: 'Buscando actualizaciones...',
    updateAvailable: 'Actualización disponible',
    upToDate: 'Al día',
    downloadingUpdate: 'Descargando',
    downloadUpdate: 'Descargar actualización',
    cancelDownload: 'Cancelar',
    installAndRestart: 'Instalar y reiniciar',
    viewOnGithub: 'Página de versión',
    autoCheckUpdates: 'Buscar actualizaciones automáticamente',
    updateUnconfigured: 'Se activará al vincular el repositorio oficial.',
    sha512VerifiedBadge: 'Integridad verificada',
    releaseNotesLabel: 'Novedades',
    noReleaseNotes: 'Sin notas adicionales.',
    pasteClipboard: 'Pegar portapapeles',
    dropStatementHint: 'Arrastra un archivo .csv / .tsv / .txt / .xls aquí o pega filas de tabla',
    storageLocation: 'Ubicación de datos locales',
    storageLocationDesc: 'Carpeta local con favoritos, posiciones, alertas, líneas y diario.',
    openDataFolder: 'Abrir carpeta',
    changeDataFolder: 'Cambiar…',
    resetDataFolder: 'Predeterminado',
    defaultLocation: 'Predeterminado',
    customLocation: 'Personalizado',
    storageMovedToast: 'Carpeta de datos actualizada',
    storageResetToast: 'Ubicación predeterminada restaurada',
    welcomeGuide: 'Bienvenido a LuminaStock',
    replayGuide: 'Guía inicial',
    onboardingSkip: 'Omitir',
    onboardingBack: 'Atrás',
    onboardingNext: 'Siguiente',
    onboardingStart: 'Empezar',
    onboardStep1Title: 'Búsqueda global y preferencias',
    onboardStep1Desc:
      'Pulsa Ctrl+K en cualquier momento para buscar acciones o escribe ">" para comandos. Elige idioma y colores:',
    onboardHeroTitle: 'Cabecera de cotización en vivo',
    onboardHeroDesc:
      'Precio en tiempo real, reloj bursátil, métricas fundamentales y resumen de tu posición:',
    onboardHeroClockTitle: 'Sesión de mercado y valoración',
    onboardHeroClockDesc:
      'Estado Abierto/Cerrado en tiempo real junto con PER, P/B, rango 52S y volumen.',
    onboardHeroAlertTitle: 'Alertas y línea de coste en gráfico',
    onboardHeroAlertDesc:
      'Activa alertas en segundo plano o registra acciones para ver tu punto de equilibrio.',
    onboardHeroFavTitle: 'Guardar en favoritos (Ctrl+D)',
    onboardHeroFavDesc:
      'Añade activos a tu lista lateral y al mini widget flotante.',
    onboardStep2Title: '11 gráficos, Quant y vista dividida',
    onboardStep2Desc: 'Funciona sin claves API directamente en tu equipo:',
    onboardFeatChartsTitle: '11 estilos y consenso cuantitativo',
    onboardFeatChartsDesc:
      'Velas, Heikin-Ashi, MA/EMA/BOLL/VWAP, MACD/RSI/KDJ y soportes Pivot en un clic.',
    onboardFeatSplitTitle: 'Panel múltiple de 2 o 4 gráficos',
    onboardFeatSplitDesc: 'Supervisa varios valores o temporalidades y compara en %.',
    onboardFeatReplayTitle: 'Repetición histórica y exportación',
    onboardFeatReplayDesc: 'Simula velas pasadas, dibuja niveles y exporta a PNG o CSV.',
    onboardStep3Title: 'Lista, Portfolio X-Ray e importación',
    onboardStep3Desc:
      'Organiza grupos o abre la vista de cuadrícula, mapa de calor y Portfolio X-Ray (Ctrl+B):',
    onboardPortfolioCardDesc:
      'Alpha · Volatilidad · Caída máxima · HHI · Rebalanceo · Correlación',
    onboardBrokerCardDesc:
      'Importación CSV/XLS · Conexiones de solo lectura cifradas IBKR Flex / Alpaca',
    onboardStep4Title: 'Widget, carpeta local y apariencia',
    onboardStep4Desc:
      'Modo privacidad, mini widget (Alt+Shift+M), tecla jefe (Alt+Shift+S), actualizaciones y carpeta local:',
  },
  pt: {
    softwareUpdates: 'Atualização do software',
    currentVersion: 'Versão instalada',
    latestVersion: 'Última versão',
    checkForUpdates: 'Verificar atualizações',
    checkingUpdates: 'Verificando atualizações...',
    updateAvailable: 'Atualização disponível',
    upToDate: 'Atualizado',
    downloadingUpdate: 'Baixando',
    downloadUpdate: 'Baixar atualização',
    cancelDownload: 'Cancelar',
    installAndRestart: 'Instalar e reiniciar',
    viewOnGithub: 'Página da versão',
    autoCheckUpdates: 'Verificar atualizações automaticamente',
    updateUnconfigured: 'Será ativado assim que o repositório oficial for vinculado.',
    sha512VerifiedBadge: 'Integridade verificada',
    releaseNotesLabel: 'Novidades',
    noReleaseNotes: 'Sem notas de versão.',
    pasteClipboard: 'Colar área de transferência',
    dropStatementHint: 'Solte um arquivo .csv / .tsv / .txt / .xls aqui ou cole os dados da tabela',
    storageLocation: 'Local dos dados do usuário',
    storageLocationDesc: 'Pasta local com lista, posições, alertas, linhas e diário.',
    openDataFolder: 'Abrir pasta',
    changeDataFolder: 'Alterar…',
    resetDataFolder: 'Restaurar padrão',
    defaultLocation: 'Padrão',
    customLocation: 'Personalizado',
    storageMovedToast: 'Pasta de dados atualizada',
    storageResetToast: 'Local padrão restaurado',
    welcomeGuide: 'Bem-vindo ao LuminaStock',
    replayGuide: 'Guia inicial',
    onboardingSkip: 'Pular',
    onboardingBack: 'Voltar',
    onboardingNext: 'Próximo',
    onboardingStart: 'Começar',
    onboardStep1Title: 'Busca global e convenções',
    onboardStep1Desc:
      'Pressione Ctrl+K para buscar ativos globais ou digite ">" para comandos. Escolha idioma e cores de tendência:',
    onboardHeroTitle: 'Cabeçalho em tempo real e ações',
    onboardHeroDesc:
      'Preço ao vivo, relógio da bolsa, múltiplos e resumo da sua posição acima do gráfico:',
    onboardHeroClockTitle: 'Relógio do mercado e múltiplos',
    onboardHeroClockDesc:
      'Indicador Aberto/Fechado em tempo real com Abertura/Máxima/Mínima, P/L e faixa 52S.',
    onboardHeroAlertTitle: 'Alertas de preço e linha de custo',
    onboardHeroAlertDesc:
      'Alertas silenciosos na bandeja e linha de preço médio plotada no gráfico.',
    onboardHeroFavTitle: 'Favoritar ativo (Ctrl+D)',
    onboardHeroFavDesc:
      'Adicione à barra lateral e acompanhe também pelo mini widget flutuante.',
    onboardStep2Title: '11 gráficos, Quant e tela dividida',
    onboardStep2Desc: 'Tudo calculado localmente sem chaves de API:',
    onboardFeatChartsTitle: '11 estilos e painel quantitativo',
    onboardFeatChartsDesc:
      'Candlestick, Heikin-Ashi, MA/BOLL/MACD/KDJ e linhas Pivot em 1 clique.',
    onboardFeatSplitTitle: 'Múltiplos gráficos (2 ou 4 telas)',
    onboardFeatSplitDesc: 'Monitore vários ativos ou prazos lado a lado com comparação %.',
    onboardFeatReplayTitle: 'Replay de candles e exportação',
    onboardFeatReplayDesc: 'Simule velas passadas, desenhe níveis e exporte PNG ou CSV.',
    onboardStep3Title: 'Lista, Portfolio X-Ray e importação',
    onboardStep3Desc:
      'Crie grupos ou abra Grade, Mapa de Calor e Portfolio X-Ray nestes ícones (Ctrl+B):',
    onboardPortfolioCardDesc:
      'Alpha · Volatilidade · Drawdown · HHI · Rebalanceamento · Correlação',
    onboardBrokerCardDesc:
      'Importação CSV/XLS · Conexão criptografada somente leitura IBKR Flex / Alpaca',
    onboardStep4Title: 'Widget flutuante, pasta local e tema',
    onboardStep4Desc:
      'Modo privacidade, mini widget (Alt+Shift+M), atalho rápido (Alt+Shift+S) e pasta de armazenamento local:',
  },
  ru: {
    softwareUpdates: 'Обновление программы',
    currentVersion: 'Текущая версия',
    latestVersion: 'Последняя версия',
    checkForUpdates: 'Проверить обновления',
    checkingUpdates: 'Проверка обновлений...',
    updateAvailable: 'Доступно обновление',
    upToDate: 'Актуальная версия',
    downloadingUpdate: 'Загрузка',
    downloadUpdate: 'Скачать обновление',
    cancelDownload: 'Отмена',
    installAndRestart: 'Установить и перезапустить',
    viewOnGithub: 'Страница релиза',
    autoCheckUpdates: 'Проверять обновления автоматически',
    updateUnconfigured: 'Обновления активируются после привязки официального репозитория.',
    sha512VerifiedBadge: 'Подлинность проверена',
    releaseNotesLabel: 'Что нового',
    noReleaseNotes: 'Описание отсутствует.',
    pasteClipboard: 'Вставить из буфера',
    dropStatementHint: 'Перетащите .csv / .tsv / .txt / .xls сюда или вставьте таблицу',
    storageLocation: 'Папка данных пользователя',
    storageLocationDesc: 'Локальный каталог со списком, позициями, алертами, линиями и журналом.',
    openDataFolder: 'Открыть папку',
    changeDataFolder: 'Изменить…',
    resetDataFolder: 'По умолчанию',
    defaultLocation: 'По умолчанию',
    customLocation: 'Своя папка',
    storageMovedToast: 'Папка данных обновлена',
    storageResetToast: 'Восстановлена папка по умолчанию',
    welcomeGuide: 'Добро пожаловать в LuminaStock',
    replayGuide: 'Обзор',
    onboardingSkip: 'Пропустить',
    onboardingBack: 'Назад',
    onboardingNext: 'Далее',
    onboardingStart: 'Начать работу',
    onboardStep1Title: 'Глобальный поиск и настройки',
    onboardStep1Desc:
      'Нажмите Ctrl+K для поиска акций США, Китая, Гонконга, Европы и Японии («>» открывает команды). Выберите язык и цвета:',
    onboardHeroTitle: 'Панель котировки и быстрые действия',
    onboardHeroDesc:
      'Текущая цена, время работы биржи, мультипликаторы и ваша позиция прямо над графиком:',
    onboardHeroClockTitle: 'Часы биржи и лента показателей',
    onboardHeroClockDesc:
      'Живой статус торгов с учетом летнего времени, O/H/L, P/E, P/B, объем и диапазон 52 нед.',
    onboardHeroAlertTitle: 'Ценовые алерты и линия средней цены',
    onboardHeroAlertDesc:
      'Тихий мониторинг в трее и запись доли для отображения линии себестоимости на графике.',
    onboardHeroFavTitle: 'Добавить в избранное (Ctrl+D)',
    onboardHeroFavDesc:
      'Добавляет тикер в список слева и синхронизирует с мини-виджетом.',
    onboardStep2Title: '11 графиков, Quant и мультиокно',
    onboardStep2Desc: 'Все расчеты выполняются локально без API-ключей:',
    onboardFeatChartsTitle: '11 стилей и Quant-консенсус',
    onboardFeatChartsDesc:
      'Свечи, Хейкин-Аши, MA/EMA/BOLL/VWAP, MACD/RSI/KDJ и уровни Pivot в один клик.',
    onboardFeatSplitTitle: 'Разделение 2 / 4 графика и % сравнение',
    onboardFeatSplitDesc: 'Наблюдайте за несколькими тикерами и таймфреймами одновременно.',
    onboardFeatReplayTitle: 'Исторический реплей и экспорт',
    onboardFeatReplayDesc: 'Прокрутка свечей (1x–4x), симулятор $100k, линии цены и PNG/CSV.',
    onboardStep3Title: 'Избранное, Portfolio X-Ray и импорт',
    onboardStep3Desc:
      'Списки, сетка, тепловая карта и аналитика Portfolio X-Ray через верхние кнопки (Ctrl+B):',
    onboardPortfolioCardDesc:
      'Alpha · Волатильность · Просадка · HHI · Ребалансировка · Корреляции',
    onboardBrokerCardDesc:
      'CSV/XLS и буфер · Зашифрованное чтение IBKR Flex / Alpaca / MiniQMT',
    onboardStep4Title: 'Мини-виджет, папка данных и тема',
    onboardStep4Desc:
      'Режим скрытия сумм, мини-виджет (Alt+Shift+M), скрытие окна (Alt+Shift+S), автообновление и выбор локальной папки:',
  },
};
