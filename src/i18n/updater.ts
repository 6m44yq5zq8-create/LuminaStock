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
    updateUnconfigured: 'Updates will activate once linked to the official repository.',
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
    onboardingStart: 'Start Exploring',
    onboardStep1Title: 'Global Search & Local Conventions',
    onboardStep1Desc:
      'Press Ctrl+K anytime to look up US, HK, A-share, European, Japanese, or Korean tickers by symbol, name, or pinyin — or type ">" for the command palette. Pick your language and trend color convention:',
    onboardHeroTitle: 'Live Quote Header & Quick Actions',
    onboardHeroDesc:
      'Track real-time pricing, valuation ratios, 52-week range, and personal P&L directly above the chart:',
    onboardHeroClockTitle: 'Exchange Clock & Market Sessions',
    onboardHeroClockDesc:
      'Live DST-adjusted Open/Closed indicators alongside Open, High, Low, PE, PB, Turnover & Volume.',
    onboardHeroAlertTitle: 'Price Alerts & Inline Position Tracking',
    onboardHeroAlertDesc:
      'Set above/below price triggers that continue running in the background tray, or log shares & avg cost to plot cost basis on-chart.',
    onboardHeroFavTitle: 'One-Click Watchlist Pinning (Ctrl+D)',
    onboardHeroFavDesc:
      'Star any symbol to sync it into your sidebar watchlist, mini-widget, and background quote monitor.',
    onboardStep2Title: 'Chart Styles, Quant Engine & Split View',
    onboardStep2Desc:
      'Every analysis module computes locally with zero API keys required:',
    onboardFeatChartsTitle: '11 Chart Types, Overlays & Quant Consensus',
    onboardFeatChartsDesc:
      'Switch Candlestick, Heikin-Ashi, Hollow or HLC bars; add MA/EMA/BOLL/VWAP, MACD/RSI/KDJ, or open Quant Analysis for 8-signal scores & 1-click Pivot S/R.',
    onboardFeatSplitTitle: 'Free 2-Split & 4-Grid Interactive Workspace',
    onboardFeatSplitDesc:
      'Monitor multiple tickers or timeframes simultaneously and overlay up to 3 symbols on a normalized % comparison curve.',
    onboardFeatReplayTitle: 'Historical Bar Replay & Persistent Drawings',
    onboardFeatReplayDesc:
      'Scrub back in history at 1x–4x speed with a $100k paper simulator, plot horizontal S/R levels, or export PNG/CSV snapshots.',
    onboardStep3Title: 'Watchlist, Portfolio X-Ray & Broker Sync',
    onboardStep3Desc:
      'Organize custom groups or switch between Overview Grid, Market Heatmap, and Portfolio X-Ray from these header icons (Ctrl+B toggles the sidebar):',
    onboardPortfolioCardDesc:
      'Benchmark Alpha · Volatility · Max Drawdown · HHI · Rebalancer · Matrix',
    onboardBrokerCardDesc:
      'UTF-8 / GB18030 CSV, XLS & Clipboard · Encrypted IBKR Flex / Alpaca / MiniQMT',
    onboardStep4Title: 'Desktop Companion, Storage & Appearance',
    onboardStep4Desc:
      'Toggle privacy masking (••••••), open the floating mini-widget (Alt+Shift+M), jump windows with Alt+Shift+S, check software updates, or relocate your local data folder below:',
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
    updateUnconfigured: '尚未关联官方发布仓库，关联后将自动检查并推送新版本。',
    sha512VerifiedBadge: '校验通过',
    releaseNotesLabel: '更新内容',
    noReleaseNotes: '暂无更新说明。',
    pasteClipboard: '一键粘贴剪贴板',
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
    onboardStep1Title: '全球聚合搜索与看盘偏好',
    onboardStep1Desc:
      '随时按 Ctrl+K 用代码、公司名或拼音搜索美股、港股、A 股、欧日韩台股票，输入「>」即可调出命令面板。先设定您的界面语言与涨跌颜色习惯：',
    onboardHeroTitle: '实时行情头栏与快捷操作',
    onboardHeroDesc:
      '盘口核心指标、交易时段状态与个人持仓成本全部集中在这里，无需切出图表页面：',
    onboardHeroClockTitle: '多市场实时交易时钟与盘口估值',
    onboardHeroClockDesc:
      '自动按夏令时展示开盘/休市状态，同步汇总开高低收、市盈率、市净率、换手率、52 周高低区间与成交额。',
    onboardHeroAlertTitle: '到价提醒与图表成本基准线',
    onboardHeroAlertDesc:
      '支持设 ≥ / ≤ 预警条件在后台托盘静默守候；点击「持仓」记录股数与成本价，将在主图直接画出成本线并显示浮盈。',
    onboardHeroFavTitle: '一键加入自选列表 (Ctrl+D)',
    onboardHeroFavDesc:
      '标星收藏后立即进入左侧自选区，同步支持后台报价刷新与桌面悬浮小组件轮播。',
    onboardStep2Title: '11 种图线、量化引擎与分屏工坊',
    onboardStep2Desc:
      '免配置任何 API Key，所有图表绘制与指标计算均在本地实时运行：',
    onboardFeatChartsTitle: '11 种主图样式与多维技术指标',
    onboardFeatChartsDesc:
      '自由切换实体/空心 K 线、平均 K 线、面积线等；支持 MA/EMA/BOLL/VWAP、MACD/RSI/KDJ 副图及量化共识仪表与一键 Pivot 支撑阻力线。',
    onboardFeatSplitTitle: '双窗 / 四窗分屏与 % 归一化叠加',
    onboardFeatSplitDesc:
      '免费开启 2 分屏或 2×2 四窗联动盯盘，并可叠加最多 3 只对比标的在同一收益率坐标轴下比较强弱。',
    onboardFeatReplayTitle: 'K 线历史回放、模拟交易与画线导出',
    onboardFeatReplayDesc:
      '支持 1x–4x 倍速或逐根步进盲测历史行情（内置 $100k 模拟账户），点击图面保存水平参考线，一键导出 PNG 图片或 Excel CSV。',
    onboardStep3Title: '自选分组、热力图与组合透视',
    onboardStep3Desc:
      '通过上方图标建立分组或一键切换到「多股卡片总览」「全球热力矩阵」与「Portfolio X-Ray 组合透视」（Ctrl+B 可收折侧边栏）：',
    onboardPortfolioCardDesc:
      '跨市场基准 Alpha · 年化波动率 · 最大回撤 · HHI 风险 · 再平衡 · 相关性矩阵',
    onboardBrokerCardDesc:
      'CSV/TSV/XLS 与剪贴板直接解析 · 本地加密 IBKR Flex / Alpaca / MiniQMT 只读接口',
    onboardStep4Title: '桌面伴侣工具、本地存储与外观设置',
    onboardStep4Desc:
      '支持隐私脱敏模式、呼出置顶透明小组件 (Alt+Shift+M)、老板键秒隐藏 (Alt+Shift+S)、版本检查，并可随时更换用户资料本地保存文件夹：',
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
    updateUnconfigured: '尚未關聯官方發布倉庫，關聯後將自動檢查更新。',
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
    onboardStep1Title: '全球聚合搜尋與看盤習慣',
    onboardStep1Desc:
      '隨時按 Ctrl+K 搜尋美、港、台、A 股與歐日市場（輸入 > 開啟指令面板）。先選定您的介面語言與漲跌顏色：',
    onboardHeroTitle: '即時報價資訊列與快捷操作',
    onboardHeroDesc:
      '完整集中最新價格、市場時段時鐘、估值數據與個人持股盈虧摘要：',
    onboardHeroClockTitle: '跨市場即時開收盤時鐘與估值',
    onboardHeroClockDesc:
      '依據日光節約時間顯示開休市狀態，並呈現開高收低、本益比、股價淨值比、週轉率與 52 週區間。',
    onboardHeroAlertTitle: '到價預警與成本基準線',
    onboardHeroAlertDesc:
      '支援於背景系統匣持續監控價格觸發，記錄持股股數與成本後自動在圖表繪製成本線。',
    onboardHeroFavTitle: '一鍵加入自選追蹤 (Ctrl+D)',
    onboardHeroFavDesc:
      '加入星號收藏後同步顯示於左側自選清單與桌面懸浮小工具。',
    onboardStep2Title: '11 種圖線、量化引擎與多窗分屏',
    onboardStep2Desc: '免任何 API Key 即刻運行本機專業分析工具：',
    onboardFeatChartsTitle: '11 種主圖與多維技術指標',
    onboardFeatChartsDesc:
      '自由切換實體/空心 K 線、平均 K 線、階梯與面積圖；搭配 MA/BOLL/MACD/KDJ 與一鍵 Pivot 支撐壓力線。',
    onboardFeatSplitTitle: '雙窗 / 四窗即時同屏',
    onboardFeatSplitDesc: '同時比較多檔標的或不同時間週期走勢，並可進行百分比基準疊加對比。',
    onboardFeatReplayTitle: 'K 線歷史回放與模擬交易',
    onboardFeatReplayDesc: '逐根步進回測歷史 K 線、自由繪製水平參考線或匯出 PNG/CSV。',
    onboardStep3Title: '自選分組、熱力圖與組合透視',
    onboardStep3Desc:
      '透過這些視圖圖示管理自選分組、切換市場熱力矩陣與「Portfolio X-Ray 投資組合透視」（Ctrl+B 收合側邊欄）：',
    onboardPortfolioCardDesc:
      '基準對比 Alpha · 年化波動率 · 最大回撤 · HHI · 再平衡 · 相關性矩陣',
    onboardBrokerCardDesc:
      'UTF-8 / GB18030 CSV 與 XLS 匯入 · 加密儲存 IBKR Flex / Alpaca 唯讀同步',
    onboardStep4Title: '桌面小工具、本機目錄與外觀設定',
    onboardStep4Desc:
      '可開啟金額遮罩隱私模式、Alt+Shift+M 呼出懸浮條、Alt+Shift+S 老闆鍵秒隱藏，並可在下方變更本機資料夾：',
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
