import type { LanguageCode } from '../../shared/types';

export interface V14Translations {
  aiCopilotSection: string;
  aiCopilotDesc: string;
  aiEnable: string;
  aiPreset: string;
  aiPresetOllama: string;
  aiPresetCustom: string;
  aiBaseUrl: string;
  aiBaseUrlHint: string;
  aiModel: string;
  aiApiKey: string;
  aiApiKeyPlaceholder: string;
  aiClearKey: string;
  aiTestConnection: string;
  aiTesting: string;
  aiSaveConfig: string;
  aiSavedToast: string;

  aiStockDiagnosis: string;
  aiPortfolioDiagnosis: string;
  aiDiagnosing: string;
  aiRegenerate: string;
  aiConfigurePrompt: string;
  aiSanitizedBadge: string;

  aiFormulaTitle: string;
  aiFormulaPlaceholder: string;
  aiFormulaExample: string;
  aiFormulaGenerate: string;
  aiFormulaGenerating: string;

  avgHoldingDays: string;
  buyHoldCurveLabel: string;
  strategyCurveLabel: string;
  showMarkersOnChart: string;
  hideMarkersOnChart: string;

  watchlistScanTitle: string;
  watchlistScanBtn: string;
  watchlistScanning: string;
  watchlistScanEmpty: string;
  watchlistScanCoverage: string;
  scanFilterAll: string;
  scanFilterBuy: string;
  scanFilterSell: string;
  signalBuy: string;
  signalSell: string;
  signalNone: string;
  barsAgoSuffix: string;
  todayBarTag: string;

  assetFilterAll: string;
  assetFilterEquities: string;
  assetFilterCrypto: string;
  assetFilterCommodities: string;

  adjQfq: string;
  adjQfqTooltip: string;
  adjAdjusted: string;
  adjAdjustedTooltip: string;
  adjRaw: string;
  adjRawTooltip: string;

  alertPctUp: string;
  alertPctDown: string;
  targetPctLabel: string;
  repeatModeLabel: string;
  repeatOnce: string;
  repeatDaily: string;
  alertSilencedToday: string;
  alertDailyArmed: string;

  exportReportLabel: string;
  exportMarkdown: string;
  exportCsvShort: string;
  exportPngCard: string;
  exportedMarkdown: string;
  exportedPngCard: string;
}

export const V14_TRANSLATIONS: Record<LanguageCode, V14Translations> = {
  en: {
    aiCopilotSection: 'AI Assistant',
    aiCopilotDesc: 'Use an API key or a local Ollama. Supports OpenAI-format APIs.',
    aiEnable: 'Enable AI assistant',
    aiPreset: 'Preset',
    aiPresetOllama: 'Local Ollama',
    aiPresetCustom: 'Custom',
    aiBaseUrl: 'Base URL',
    aiBaseUrlHint: 'Ollama default: http://127.0.0.1:11434/v1. Remote addresses must use https://',
    aiModel: 'Model Name',
    aiApiKey: 'API Key (not needed for Ollama)',
    aiApiKeyPlaceholder: 'sk-... (encrypted by the OS)',
    aiClearKey: 'Clear Key',
    aiTestConnection: 'Test Connection',
    aiTesting: 'Testing...',
    aiSaveConfig: 'Save AI Settings',
    aiSavedToast: 'AI settings saved.',

    aiStockDiagnosis: 'AI Technical Summary',
    aiPortfolioDiagnosis: 'AI Portfolio Summary',
    aiDiagnosing: 'Working...',
    aiRegenerate: 'Regenerate',
    aiConfigurePrompt: 'Set up AI in Settings',
    aiSanitizedBadge: 'Only indicators and weights are sent. No cash amounts or keys.',

    aiFormulaTitle: 'Formula from a description',
    aiFormulaPlaceholder: 'e.g. RSI below 30 and close above the 20-day average',
    aiFormulaExample: 'RSI < 30 & > SMA20',
    aiFormulaGenerate: 'Generate & Backtest',
    aiFormulaGenerating: 'Generating...',

    avgHoldingDays: 'Avg Hold (d)',
    buyHoldCurveLabel: 'Buy & Hold',
    strategyCurveLabel: 'Strategy',
    showMarkersOnChart: 'Show on Chart',
    hideMarkersOnChart: 'Hide from Chart',

    watchlistScanTitle: 'Watchlist Scan',
    watchlistScanBtn: 'Scan Watchlist',
    watchlistScanning: 'Scanning...',
    watchlistScanEmpty: 'No cached daily data for your watchlist yet. Open a few charts first.',
    watchlistScanCoverage: 'cached',
    scanFilterAll: 'All',
    scanFilterBuy: 'Buy',
    scanFilterSell: 'Sell',
    signalBuy: 'BUY',
    signalSell: 'SELL',
    signalNone: 'HOLD',
    barsAgoSuffix: 'bars ago',
    todayBarTag: 'Latest',

    assetFilterAll: 'All',
    assetFilterEquities: 'Equities',
    assetFilterCrypto: 'Crypto',
    assetFilterCommodities: 'Commodities',

    adjQfq: 'QFQ',
    adjQfqTooltip:
      'Forward-adjusted (QFQ): past prices are adjusted for splits and dividends, so the series stays continuous.',
    adjAdjusted: 'ADJ',
    adjAdjustedTooltip: 'Adjusted for splits and dividends',
    adjRaw: 'RAW',
    adjRawTooltip: 'Unadjusted prices or intraday data',

    alertPctUp: 'Day Change ≥ +%',
    alertPctDown: 'Day Change ≤ -%',
    targetPctLabel: 'Daily Change Threshold (%)',
    repeatModeLabel: 'Repeat Rule',
    repeatOnce: 'Trigger Once',
    repeatDaily: 'Repeat daily (quiet after firing until tomorrow)',
    alertSilencedToday: 'Already fired today, resets tomorrow',
    alertDailyArmed: 'Repeats daily',

    exportReportLabel: 'Export Report',
    exportMarkdown: 'Markdown (.md)',
    exportCsvShort: 'CSV (.csv)',
    exportPngCard: 'Summary PNG (.png)',
    exportedMarkdown: 'Markdown report exported.',
    exportedPngCard: 'Summary image exported.',
  },
  'zh-CN': {
    aiCopilotSection: 'AI 助手',
    aiCopilotDesc: '使用 API Key 或本地 Ollama，支持 OpenAI 格式接口',
    aiEnable: '启用 AI 助手',
    aiPreset: '服务预设',
    aiPresetOllama: '本地 Ollama',
    aiPresetCustom: '自定义',
    aiBaseUrl: '接口 Base URL',
    aiBaseUrlHint: 'Ollama 默认 http://127.0.0.1:11434/v1；远程地址必须是 https://',
    aiModel: '模型名称',
    aiApiKey: 'API Key（Ollama 可不填）',
    aiApiKeyPlaceholder: 'sk-...（由系统加密保存）',
    aiClearKey: '清除密钥',
    aiTestConnection: '测试连接',
    aiTesting: '测试中...',
    aiSaveConfig: '保存 AI 设置',
    aiSavedToast: 'AI 设置已保存。',

    aiStockDiagnosis: 'AI 技术面解读',
    aiPortfolioDiagnosis: 'AI 持仓风险解读',
    aiDiagnosing: '生成中...',
    aiRegenerate: '重新生成',
    aiConfigurePrompt: '先到设置里配置 AI',
    aiSanitizedBadge: '只发送指标和持仓占比，不发送金额和密钥',

    aiFormulaTitle: '文字生成公式',
    aiFormulaPlaceholder: '例如：RSI 低于 30，且收盘价在 20 日均线上方',
    aiFormulaExample: 'RSI<30且站上20日线',
    aiFormulaGenerate: '生成并回测',
    aiFormulaGenerating: '生成中...',

    avgHoldingDays: '平均持仓天数',
    buyHoldCurveLabel: '买入持有',
    strategyCurveLabel: '策略净值',
    showMarkersOnChart: '主图买卖点',
    hideMarkersOnChart: '隐藏买卖点',

    watchlistScanTitle: '自选股信号扫描',
    watchlistScanBtn: '扫描自选股',
    watchlistScanning: '扫描中...',
    watchlistScanEmpty: '自选股还没有本地日线缓存，请先打开几只股票的图表。',
    watchlistScanCoverage: '已扫缓存',
    scanFilterAll: '全部',
    scanFilterBuy: '买点',
    scanFilterSell: '卖点',
    signalBuy: '买入',
    signalSell: '卖出',
    signalNone: '观望',
    barsAgoSuffix: '根前',
    todayBarTag: '当根触发',

    assetFilterAll: '全部',
    assetFilterEquities: '股票',
    assetFilterCrypto: '加密',
    assetFilterCommodities: '大宗',

    adjQfq: '前复权 QFQ',
    adjQfqTooltip: '前复权（QFQ）：历史价格已按分红送配调整，走势保持连续。',
    adjAdjusted: '复权 ADJ',
    adjAdjustedTooltip: '已复权的历史价格',
    adjRaw: '不复权 RAW',
    adjRawTooltip: '未复权价格或分时数据',

    alertPctUp: '日涨跌幅 ≥ +%',
    alertPctDown: '日涨跌幅 ≤ -%',
    targetPctLabel: '日内涨跌幅阈值 (%)',
    repeatModeLabel: '提醒频率',
    repeatOnce: '单次触发',
    repeatDaily: '每天重复（触发后当天不再提醒）',
    alertSilencedToday: '今日已提醒，明天自动恢复',
    alertDailyArmed: '每日重复',

    exportReportLabel: '导出报告',
    exportMarkdown: 'Markdown (.md)',
    exportCsvShort: 'CSV 表格',
    exportPngCard: '汇总卡片 (.png)',
    exportedMarkdown: 'Markdown 报告已导出。',
    exportedPngCard: '汇总图片已导出。',
  },
  'zh-TW': {
    aiCopilotSection: 'AI 助手',
    aiCopilotDesc: '使用 API Key 或本機 Ollama，支援 OpenAI 格式介面',
    aiEnable: '啟用 AI 助手',
    aiPreset: '服務預設',
    aiPresetOllama: '本地 Ollama',
    aiPresetCustom: '自訂',
    aiBaseUrl: '介面 Base URL',
    aiBaseUrlHint: 'Ollama 預設 http://127.0.0.1:11434/v1；遠端位址必須是 https://',
    aiModel: '模型名稱',
    aiApiKey: 'API Key（Ollama 可不填）',
    aiApiKeyPlaceholder: 'sk-...（由系統加密保存）',
    aiClearKey: '清除金鑰',
    aiTestConnection: '測試連線',
    aiTesting: '測試中...',
    aiSaveConfig: '儲存 AI 設定',
    aiSavedToast: 'AI 設定已儲存。',

    aiStockDiagnosis: 'AI 技術面解讀',
    aiPortfolioDiagnosis: 'AI 持倉風險解讀',
    aiDiagnosing: '產生中...',
    aiRegenerate: '重新產生',
    aiConfigurePrompt: '請先到設定配置 AI',
    aiSanitizedBadge: '只傳送指標與持倉占比，不傳送金額與金鑰',

    aiFormulaTitle: '文字產生公式',
    aiFormulaPlaceholder: '例如：RSI 低於 30，且收盤價在 20 日均線上方',
    aiFormulaExample: 'RSI<30且站上20日線',
    aiFormulaGenerate: '產生並回測',
    aiFormulaGenerating: '產生中...',

    avgHoldingDays: '平均持倉天數',
    buyHoldCurveLabel: '買入持有',
    strategyCurveLabel: '策略曲線',
    showMarkersOnChart: '主圖買賣點',
    hideMarkersOnChart: '隱藏買賣點',

    watchlistScanTitle: '自選股訊號掃描',
    watchlistScanBtn: '掃描自選股',
    watchlistScanning: '掃描中...',
    watchlistScanEmpty: '自選股還沒有本機日線快取，請先開啟幾檔股票的圖表。',
    watchlistScanCoverage: '已掃快取',
    scanFilterAll: '全部',
    scanFilterBuy: '買訊',
    scanFilterSell: '賣訊',
    signalBuy: '買入',
    signalSell: '賣出',
    signalNone: '觀望',
    barsAgoSuffix: '根前',
    todayBarTag: '最新觸發',

    assetFilterAll: '全部',
    assetFilterEquities: '股票',
    assetFilterCrypto: '加密',
    assetFilterCommodities: '大宗',

    adjQfq: '前復權 QFQ',
    adjQfqTooltip: '前復權（QFQ）：歷史價格已依除權息調整，走勢保持連續。',
    adjAdjusted: '復權 ADJ',
    adjAdjustedTooltip: '已復權的歷史價格',
    adjRaw: '不復權 RAW',
    adjRawTooltip: '未復權價格或分時資料',

    alertPctUp: '日漲跌幅 ≥ +%',
    alertPctDown: '日漲跌幅 ≤ -%',
    targetPctLabel: '日內漲跌幅閾值 (%)',
    repeatModeLabel: '提醒規則',
    repeatOnce: '單次觸發',
    repeatDaily: '每天重複（觸發後當天不再提醒）',
    alertSilencedToday: '今日已提醒，明天自動恢復',
    alertDailyArmed: '每日重複',

    exportReportLabel: '匯出報告',
    exportMarkdown: 'Markdown (.md)',
    exportCsvShort: 'CSV 表格',
    exportPngCard: '彙總卡片 (.png)',
    exportedMarkdown: 'Markdown 報告已匯出。',
    exportedPngCard: '彙總圖片已匯出。',
  },
  ja: {
    aiCopilotSection: 'AI アシスタント',
    aiCopilotDesc: 'API キーまたはローカル Ollama を使用。OpenAI 形式の API に対応。',
    aiEnable: 'AI アシスタントを有効にする',
    aiPreset: 'プリセット',
    aiPresetOllama: 'ローカル Ollama',
    aiPresetCustom: 'カスタム',
    aiBaseUrl: 'Base URL',
    aiBaseUrlHint: 'Ollama 標準: http://127.0.0.1:11434/v1 · リモートは https:// 必須',
    aiModel: 'モデル名',
    aiApiKey: 'API Key (Ollama は任意)',
    aiApiKeyPlaceholder: 'sk-... (OS 暗号化保存)',
    aiClearKey: 'キー消去',
    aiTestConnection: '接続テスト',
    aiTesting: 'テスト中...',
    aiSaveConfig: 'AI 設定を保存',
    aiSavedToast: 'AI 設定を保存しました。',

    aiStockDiagnosis: 'AI テクニカル要約',
    aiPortfolioDiagnosis: 'AI 保有リスク要約',
    aiDiagnosing: '生成中...',
    aiRegenerate: '再生成',
    aiConfigurePrompt: '設定で AI を設定',
    aiSanitizedBadge: '指標と比率のみ送信 · 金額とキーは送信しません',

    aiFormulaTitle: '文章から数式を生成',
    aiFormulaPlaceholder: '例: RSI が 30 未満で、終値が 20 日平均線上...',
    aiFormulaExample: 'RSI<30 かつ > SMA20',
    aiFormulaGenerate: '生成して検証',
    aiFormulaGenerating: '生成中...',

    avgHoldingDays: '平均保有日数',
    buyHoldCurveLabel: 'バイ＆ホールド',
    strategyCurveLabel: '戦略',
    showMarkersOnChart: '売買サイン表示',
    hideMarkersOnChart: 'サイン非表示',

    watchlistScanTitle: 'ウォッチリストスキャン',
    watchlistScanBtn: 'ウォッチリストをスキャン',
    watchlistScanning: 'スキャン中...',
    watchlistScanEmpty: 'ウォッチリストにキャッシュ済み日足がありません。先にチャートを開いてください。',
    watchlistScanCoverage: '件取得済',
    scanFilterAll: '全て',
    scanFilterBuy: '買い',
    scanFilterSell: '売り',
    signalBuy: '買い',
    signalSell: '売り',
    signalNone: '中立',
    barsAgoSuffix: '本前',
    todayBarTag: '直近',

    assetFilterAll: '全て',
    assetFilterEquities: '株式',
    assetFilterCrypto: '暗号資産',
    assetFilterCommodities: 'コモディティ',

    adjQfq: '前複権 QFQ',
    adjQfqTooltip: '前複権 (QFQ)：過去の価格は株式分割・配当で調整されており、推移が連続します。',
    adjAdjusted: '調整済 ADJ',
    adjAdjustedTooltip: '分割・配当調整済みの過去価格',
    adjRaw: '未調整 RAW',
    adjRawTooltip: '未調整価格または日中データ',

    alertPctUp: '日次騰落率 ≥ +%',
    alertPctDown: '日次騰落率 ≤ -%',
    targetPctLabel: '騰落率しきい値 (%)',
    repeatModeLabel: '通知ルール',
    repeatOnce: '1回のみ通知',
    repeatDaily: '毎日繰り返す（通知後は当日中ミュート）',
    alertSilencedToday: '本日通知済み · 明日リセット',
    alertDailyArmed: '毎日繰り返す',

    exportReportLabel: 'レポート出力',
    exportMarkdown: 'Markdown (.md)',
    exportCsvShort: 'CSV (.csv)',
    exportPngCard: 'サマリー PNG (.png)',
    exportedMarkdown: 'Markdown レポートを保存しました。',
    exportedPngCard: 'サマリー画像を保存しました。',
  },
  ko: {
    aiCopilotSection: 'AI 어시스턴트',
    aiCopilotDesc: 'API 키 또는 로컬 Ollama를 사용합니다. OpenAI 형식 API 지원.',
    aiEnable: 'AI 어시스턴트 사용',
    aiPreset: '프리셋',
    aiPresetOllama: '로컬 Ollama',
    aiPresetCustom: '사용자 정의',
    aiBaseUrl: 'Base URL',
    aiBaseUrlHint: 'Ollama 기본값: http://127.0.0.1:11434/v1 · 원격은 https:// 필수',
    aiModel: '모델 이름',
    aiApiKey: 'API Key (Ollama는 선택 사항)',
    aiApiKeyPlaceholder: 'sk-... (OS 암호화 저장)',
    aiClearKey: '키 삭제',
    aiTestConnection: '연결 테스트',
    aiTesting: '테스트 중...',
    aiSaveConfig: 'AI 설정 저장',
    aiSavedToast: 'AI 설정이 저장되었습니다.',

    aiStockDiagnosis: 'AI 기술적 요약',
    aiPortfolioDiagnosis: 'AI 포트폴리오 요약',
    aiDiagnosing: '생성 중...',
    aiRegenerate: '다시 생성',
    aiConfigurePrompt: '설정에서 AI 설정하기',
    aiSanitizedBadge: '지표와 비중만 전송 · 금액과 키는 전송 안 함',

    aiFormulaTitle: '설명으로 수식 생성',
    aiFormulaPlaceholder: '예: RSI 30 미만이고 종가가 20일 이동평균선 위...',
    aiFormulaExample: 'RSI<30 & > SMA20',
    aiFormulaGenerate: '생성 및 백테스트',
    aiFormulaGenerating: '생성 중...',

    avgHoldingDays: '평균 보유일',
    buyHoldCurveLabel: '매수 후 보유',
    strategyCurveLabel: '전략',
    showMarkersOnChart: '차트 매매 신호',
    hideMarkersOnChart: '신호 숨기기',

    watchlistScanTitle: '관심종목 스캔',
    watchlistScanBtn: '관심종목 스캔',
    watchlistScanning: '스캔 중...',
    watchlistScanEmpty: '관심종목의 일봉 캐시가 없습니다. 먼저 차트를 열어 보세요.',
    watchlistScanCoverage: '스캔됨',
    scanFilterAll: '전체',
    scanFilterBuy: '매수',
    scanFilterSell: '매도',
    signalBuy: '매수',
    signalSell: '매도',
    signalNone: '관망',
    barsAgoSuffix: '봉 전',
    todayBarTag: '최신',

    assetFilterAll: '전체',
    assetFilterEquities: '주식',
    assetFilterCrypto: '암호화폐',
    assetFilterCommodities: '원자재',

    adjQfq: '수정주가 QFQ',
    adjQfqTooltip: '전방 수정주가 (QFQ): 분할·배당을 반영해 과거 주가 흐름이 연속됩니다.',
    adjAdjusted: '조정 ADJ',
    adjAdjustedTooltip: '분할·배당 반영 가격',
    adjRaw: '원본 RAW',
    adjRawTooltip: '미조정 가격 또는 장중 데이터',

    alertPctUp: '일간 등락률 ≥ +%',
    alertPctDown: '일간 등락률 ≤ -%',
    targetPctLabel: '일간 변동률 임계값 (%)',
    repeatModeLabel: '반복 규칙',
    repeatOnce: '1회 알림',
    repeatDaily: '매일 반복 (알림 후 오늘은 다시 울리지 않음)',
    alertSilencedToday: '오늘 알림 완료 · 내일 초기화',
    alertDailyArmed: '매일 반복',

    exportReportLabel: '리포트 내보내기',
    exportMarkdown: 'Markdown (.md)',
    exportCsvShort: 'CSV (.csv)',
    exportPngCard: '요약 카드 (.png)',
    exportedMarkdown: 'Markdown 리포트를 저장했습니다.',
    exportedPngCard: '요약 이미지를 저장했습니다.',
  },
  de: {
    aiCopilotSection: 'KI-Assistent',
    aiCopilotDesc:
      'API-Schlüssel oder lokales Ollama verwenden. Unterstützt APIs im OpenAI-Format.',
    aiEnable: 'KI-Assistent aktivieren',
    aiPreset: 'Vorlage',
    aiPresetOllama: 'Lokales Ollama',
    aiPresetCustom: 'Benutzerdefiniert',
    aiBaseUrl: 'Basis-URL',
    aiBaseUrlHint: 'Ollama-Standard: http://127.0.0.1:11434/v1 · Remote erfordert https://',
    aiModel: 'Modellname',
    aiApiKey: 'API-Schlüssel (optional für Ollama)',
    aiApiKeyPlaceholder: 'sk-... (lokal OS-verschlüsselt)',
    aiClearKey: 'Schlüssel löschen',
    aiTestConnection: 'KI testen',
    aiTesting: 'Teste...',
    aiSaveConfig: 'KI speichern',
    aiSavedToast: 'KI-Einstellungen gespeichert.',

    aiStockDiagnosis: 'KI-Technik-Zusammenfassung',
    aiPortfolioDiagnosis: 'KI-Portfolio-Zusammenfassung',
    aiDiagnosing: 'Wird erstellt...',
    aiRegenerate: 'Neu generieren',
    aiConfigurePrompt: 'KI in Einstellungen einrichten',
    aiSanitizedBadge: 'Nur Kennzahlen und Gewichte gesendet · Keine Geldbeträge oder Schlüssel',

    aiFormulaTitle: 'Formel aus Beschreibung',
    aiFormulaPlaceholder: 'z. B. RSI unter 30 und Schlusskurs über 20-Tage-Durchschnitt...',
    aiFormulaExample: 'RSI < 30 & > SMA20',
    aiFormulaGenerate: 'Generieren & Testen',
    aiFormulaGenerating: 'Erzeuge...',

    avgHoldingDays: 'Ø Haltedauer (T)',
    buyHoldCurveLabel: 'Buy & Hold',
    strategyCurveLabel: 'Strategie',
    showMarkersOnChart: 'Signale im Chart',
    hideMarkersOnChart: 'Signale ausblenden',

    watchlistScanTitle: 'Watchlist-Scan',
    watchlistScanBtn: 'Watchlist scannen',
    watchlistScanning: 'Scanne...',
    watchlistScanEmpty:
      'Noch keine gespeicherten Tagesdaten für die Watchlist. Öffnen Sie zuerst ein paar Charts.',
    watchlistScanCoverage: 'gecacht',
    scanFilterAll: 'Alle',
    scanFilterBuy: 'Kauf',
    scanFilterSell: 'Verkauf',
    signalBuy: 'KAUF',
    signalSell: 'VERKAUF',
    signalNone: 'HALTEN',
    barsAgoSuffix: 'Bars zurück',
    todayBarTag: 'Aktuell',

    assetFilterAll: 'Alle',
    assetFilterEquities: 'Aktien',
    assetFilterCrypto: 'Krypto',
    assetFilterCommodities: 'Rohstoffe',

    adjQfq: 'QFQ',
    adjQfqTooltip:
      'Vorwärtsbereinigt (QFQ): Historische Kurse wurden um Splits und Dividenden bereinigt.',
    adjAdjusted: 'ADJ',
    adjAdjustedTooltip: 'Um Splits und Dividenden bereinigt',
    adjRaw: 'RAW',
    adjRawTooltip: 'Unbereinigte Kurse oder Intraday-Daten',

    alertPctUp: 'Tagesänderung ≥ +%',
    alertPctDown: 'Tagesänderung ≤ -%',
    targetPctLabel: 'Tagesänderungsschwelle (%)',
    repeatModeLabel: 'Wiederholung',
    repeatOnce: 'Einmalig auslösen',
    repeatDaily: 'Täglich wiederholen (nach Auslösung heute stumm)',
    alertSilencedToday: 'Heute bereits ausgelöst · Morgen zurückgesetzt',
    alertDailyArmed: 'Täglich aktiv',

    exportReportLabel: 'Bericht exportieren',
    exportMarkdown: 'Markdown (.md)',
    exportCsvShort: 'CSV (.csv)',
    exportPngCard: 'Übersichtskarte (.png)',
    exportedMarkdown: 'Markdown-Bericht exportiert.',
    exportedPngCard: 'Übersichtsbild exportiert.',
  },
  fr: {
    aiCopilotSection: 'Assistant IA',
    aiCopilotDesc: 'Utiliser une clé API ou Ollama en local. Compatible avec le format OpenAI.',
    aiEnable: 'Activer l’assistant IA',
    aiPreset: 'Préréglage',
    aiPresetOllama: 'Ollama Local',
    aiPresetCustom: 'Personnalisé',
    aiBaseUrl: 'URL de base',
    aiBaseUrlHint: 'Ollama par défaut : http://127.0.0.1:11434/v1 · Hôtes distants en https://',
    aiModel: 'Nom du modèle',
    aiApiKey: 'Clé API (optionnelle pour Ollama)',
    aiApiKeyPlaceholder: 'sk-... (chiffrée localement)',
    aiClearKey: 'Effacer clé',
    aiTestConnection: 'Tester IA',
    aiTesting: 'Test...',
    aiSaveConfig: 'Enregistrer IA',
    aiSavedToast: 'Paramètres IA enregistrés.',

    aiStockDiagnosis: 'Résumé technique IA',
    aiPortfolioDiagnosis: 'Résumé du portefeuille IA',
    aiDiagnosing: 'En cours...',
    aiRegenerate: 'Régénérer',
    aiConfigurePrompt: 'Configurer l’IA dans Paramètres',
    aiSanitizedBadge: 'Seuls les indicateurs et poids sont envoyés · Aucun montant ni clé',

    aiFormulaTitle: 'Formule à partir d’un texte',
    aiFormulaPlaceholder: 'ex. RSI sous 30 et clôture au-dessus de la moyenne 20 jours...',
    aiFormulaExample: 'RSI < 30 & > SMA20',
    aiFormulaGenerate: 'Générer & Tester',
    aiFormulaGenerating: 'Génération...',

    avgHoldingDays: 'Durée moy. (j)',
    buyHoldCurveLabel: 'Buy & Hold',
    strategyCurveLabel: 'Stratégie',
    showMarkersOnChart: 'Signaux graphique',
    hideMarkersOnChart: 'Masquer signaux',

    watchlistScanTitle: 'Analyse de la liste',
    watchlistScanBtn: 'Scanner la liste',
    watchlistScanning: 'Scan...',
    watchlistScanEmpty:
      'Aucune donnée journalière en cache pour votre liste. Ouvrez d’abord quelques graphiques.',
    watchlistScanCoverage: 'en cache',
    scanFilterAll: 'Tous',
    scanFilterBuy: 'Achat',
    scanFilterSell: 'Vente',
    signalBuy: 'ACHAT',
    signalSell: 'VENTE',
    signalNone: 'NEUTRE',
    barsAgoSuffix: 'bougies',
    todayBarTag: 'Dernière',

    assetFilterAll: 'Tous',
    assetFilterEquities: 'Actions',
    assetFilterCrypto: 'Crypto',
    assetFilterCommodities: 'Matières 1ères',

    adjQfq: 'QFQ',
    adjQfqTooltip: 'Ajusté (QFQ) : les cours passés sont ajustés des divisions et dividendes.',
    adjAdjusted: 'ADJ',
    adjAdjustedTooltip: 'Ajusté des divisions et dividendes',
    adjRaw: 'RAW',
    adjRawTooltip: 'Cours non ajustés ou données intrajournalières',

    alertPctUp: 'Variation jour ≥ +%',
    alertPctDown: 'Variation jour ≤ -%',
    targetPctLabel: 'Seuil de variation (%)',
    repeatModeLabel: 'Répétition',
    repeatOnce: 'Une seule fois',
    repeatDaily: 'Répéter chaque jour (silencieux aujourd’hui après déclenchement)',
    alertSilencedToday: 'Déjà déclenchée aujourd’hui · Réinitialisée demain',
    alertDailyArmed: 'Répétition quotidienne',

    exportReportLabel: 'Exporter bilan',
    exportMarkdown: 'Markdown (.md)',
    exportCsvShort: 'CSV (.csv)',
    exportPngCard: 'Carte résumé (.png)',
    exportedMarkdown: 'Rapport Markdown exporté.',
    exportedPngCard: 'Image récapitulative exportée.',
  },
  es: {
    aiCopilotSection: 'Asistente IA',
    aiCopilotDesc: 'Usa una clave API o Ollama local. Compatible con APIs en formato OpenAI.',
    aiEnable: 'Activar asistente IA',
    aiPreset: 'Preajuste',
    aiPresetOllama: 'Ollama Local',
    aiPresetCustom: 'Personalizado',
    aiBaseUrl: 'URL Base',
    aiBaseUrlHint: 'Ollama predeterminado: http://127.0.0.1:11434/v1 · Remoto requiere https://',
    aiModel: 'Modelo',
    aiApiKey: 'API Key (opcional para Ollama)',
    aiApiKeyPlaceholder: 'sk-... (cifrada por el sistema)',
    aiClearKey: 'Borrar clave',
    aiTestConnection: 'Probar IA',
    aiTesting: 'Probando...',
    aiSaveConfig: 'Guardar IA',
    aiSavedToast: 'Ajustes de IA guardados.',

    aiStockDiagnosis: 'Resumen técnico IA',
    aiPortfolioDiagnosis: 'Resumen de cartera IA',
    aiDiagnosing: 'Trabajando...',
    aiRegenerate: 'Regenerar',
    aiConfigurePrompt: 'Configurar IA en Ajustes',
    aiSanitizedBadge: 'Solo se envían indicadores y pesos · Sin saldos ni claves',

    aiFormulaTitle: 'Fórmula desde una descripción',
    aiFormulaPlaceholder: 'ej. RSI menor de 30 y cierre por encima de la media de 20 días...',
    aiFormulaExample: 'RSI < 30 & > SMA20',
    aiFormulaGenerate: 'Generar y Probar',
    aiFormulaGenerating: 'Generando...',

    avgHoldingDays: 'Días prom.',
    buyHoldCurveLabel: 'Buy & Hold',
    strategyCurveLabel: 'Estrategia',
    showMarkersOnChart: 'Señales en gráfico',
    hideMarkersOnChart: 'Ocultar señales',

    watchlistScanTitle: 'Escaneo de lista',
    watchlistScanBtn: 'Escanear lista',
    watchlistScanning: 'Escaneando...',
    watchlistScanEmpty:
      'Aún no hay datos diarios guardados para tu lista. Abre algunos gráficos primero.',
    watchlistScanCoverage: 'en caché',
    scanFilterAll: 'Todos',
    scanFilterBuy: 'Compra',
    scanFilterSell: 'Venta',
    signalBuy: 'COMPRA',
    signalSell: 'VENTA',
    signalNone: 'NEUTRAL',
    barsAgoSuffix: 'velas atrás',
    todayBarTag: 'Última',

    assetFilterAll: 'Todos',
    assetFilterEquities: 'Acciones',
    assetFilterCrypto: 'Cripto',
    assetFilterCommodities: 'Materias',

    adjQfq: 'QFQ',
    adjQfqTooltip: 'Ajustado (QFQ): los precios pasados se ajustan por splits y dividendos.',
    adjAdjusted: 'ADJ',
    adjAdjustedTooltip: 'Ajustado por splits y dividendos',
    adjRaw: 'RAW',
    adjRawTooltip: 'Precios sin ajustar o datos intradía',

    alertPctUp: 'Cambio diario ≥ +%',
    alertPctDown: 'Cambio diario ≤ -%',
    targetPctLabel: 'Umbral de cambio diario (%)',
    repeatModeLabel: 'Repetición',
    repeatOnce: 'Una vez',
    repeatDaily: 'Repetir cada día (en silencio hoy tras dispararse)',
    alertSilencedToday: 'Ya sonó hoy · Se reactiva mañana',
    alertDailyArmed: 'Repetición diaria',

    exportReportLabel: 'Exportar informe',
    exportMarkdown: 'Markdown (.md)',
    exportCsvShort: 'CSV (.csv)',
    exportPngCard: 'Tarjeta resumen (.png)',
    exportedMarkdown: 'Informe Markdown exportado.',
    exportedPngCard: 'Imagen resumen exportada.',
  },
  pt: {
    aiCopilotSection: 'Assistente IA',
    aiCopilotDesc: 'Use uma chave API ou Ollama local. Compatível com APIs no formato OpenAI.',
    aiEnable: 'Ativar assistente IA',
    aiPreset: 'Predefinição',
    aiPresetOllama: 'Ollama Local',
    aiPresetCustom: 'Personalizado',
    aiBaseUrl: 'URL Base',
    aiBaseUrlHint: 'Padrão Ollama: http://127.0.0.1:11434/v1 · Remoto exige https://',
    aiModel: 'Modelo',
    aiApiKey: 'API Key (opcional para Ollama)',
    aiApiKeyPlaceholder: 'sk-... (criptografada no sistema)',
    aiClearKey: 'Limpar chave',
    aiTestConnection: 'Testar IA',
    aiTesting: 'Testando...',
    aiSaveConfig: 'Salvar IA',
    aiSavedToast: 'Configurações de IA salvas.',

    aiStockDiagnosis: 'Resumo técnico IA',
    aiPortfolioDiagnosis: 'Resumo da carteira IA',
    aiDiagnosing: 'Processando...',
    aiRegenerate: 'Gerar novamente',
    aiConfigurePrompt: 'Configurar IA em Ajustes',
    aiSanitizedBadge: 'Apenas indicadores e pesos são enviados · Sem saldos ou chaves',

    aiFormulaTitle: 'Fórmula por descrição',
    aiFormulaPlaceholder: 'ex. RSI abaixo de 30 e fechamento acima da média de 20 dias...',
    aiFormulaExample: 'RSI < 30 & > SMA20',
    aiFormulaGenerate: 'Gerar e Testar',
    aiFormulaGenerating: 'Gerando...',

    avgHoldingDays: 'Média dias',
    buyHoldCurveLabel: 'Buy & Hold',
    strategyCurveLabel: 'Estratégia',
    showMarkersOnChart: 'Sinais no gráfico',
    hideMarkersOnChart: 'Ocultar sinais',

    watchlistScanTitle: 'Varredura da lista',
    watchlistScanBtn: 'Escanear lista',
    watchlistScanning: 'Escaneando...',
    watchlistScanEmpty:
      'Ainda não há dados diários em cache para sua lista. Abra alguns gráficos primeiro.',
    watchlistScanCoverage: 'em cache',
    scanFilterAll: 'Todos',
    scanFilterBuy: 'Compra',
    scanFilterSell: 'Venda',
    signalBuy: 'COMPRA',
    signalSell: 'VENDA',
    signalNone: 'NEUTRO',
    barsAgoSuffix: 'candles atrás',
    todayBarTag: 'Último',

    assetFilterAll: 'Todos',
    assetFilterEquities: 'Ações',
    assetFilterCrypto: 'Cripto',
    assetFilterCommodities: 'Commodities',

    adjQfq: 'QFQ',
    adjQfqTooltip: 'Ajustado (QFQ): preços passados ajustados por proventos e desdobramentos.',
    adjAdjusted: 'ADJ',
    adjAdjustedTooltip: 'Ajustado por proventos e desdobramentos',
    adjRaw: 'RAW',
    adjRawTooltip: 'Preços sem ajuste ou dados intradia',

    alertPctUp: 'Variação dia ≥ +%',
    alertPctDown: 'Variação dia ≤ -%',
    targetPctLabel: 'Limite de variação diária (%)',
    repeatModeLabel: 'Repetição',
    repeatOnce: 'Disparar 1 vez',
    repeatDaily: 'Repetir diariamente (silencioso hoje após disparar)',
    alertSilencedToday: 'Já disparou hoje · Reinicia amanhã',
    alertDailyArmed: 'Repete diariamente',

    exportReportLabel: 'Exportar revisão',
    exportMarkdown: 'Markdown (.md)',
    exportCsvShort: 'CSV (.csv)',
    exportPngCard: 'Cartão PNG (.png)',
    exportedMarkdown: 'Relatório Markdown exportado.',
    exportedPngCard: 'Imagem resumo exportada.',
  },
  ru: {
    aiCopilotSection: 'ИИ-ассистент',
    aiCopilotDesc: 'Используйте API-ключ или локальный Ollama. Поддерживаются API формата OpenAI.',
    aiEnable: 'Включить ИИ-ассистента',
    aiPreset: 'Профиль',
    aiPresetOllama: 'Локальный Ollama',
    aiPresetCustom: 'Свой',
    aiBaseUrl: 'Base URL',
    aiBaseUrlHint: 'Ollama: http://127.0.0.1:11434/v1 · Удалённые хосты только по https://',
    aiModel: 'Модель',
    aiApiKey: 'API-ключ (необязательно для Ollama)',
    aiApiKeyPlaceholder: 'sk-... (шифруется системой)',
    aiClearKey: 'Очистить ключ',
    aiTestConnection: 'Проверить ИИ',
    aiTesting: 'Проверка...',
    aiSaveConfig: 'Сохранить ИИ',
    aiSavedToast: 'Настройки ИИ сохранены.',

    aiStockDiagnosis: 'ИИ-сводка по графику',
    aiPortfolioDiagnosis: 'ИИ-сводка по портфелю',
    aiDiagnosing: 'Выполняется...',
    aiRegenerate: 'Обновить',
    aiConfigurePrompt: 'Настроить ИИ в параметрах',
    aiSanitizedBadge: 'Передаются только индикаторы и доли · Без сумм и ключей',

    aiFormulaTitle: 'Формула по описанию',
    aiFormulaPlaceholder: 'напр. RSI ниже 30 и закрытие выше средней за 20 дней...',
    aiFormulaExample: 'RSI < 30 & > SMA20',
    aiFormulaGenerate: 'Создать и проверить',
    aiFormulaGenerating: 'Генерация...',

    avgHoldingDays: 'Ср. удерж. (дн)',
    buyHoldCurveLabel: 'Buy & Hold',
    strategyCurveLabel: 'Стратегия',
    showMarkersOnChart: 'Сигналы на графике',
    hideMarkersOnChart: 'Скрыть сигналы',

    watchlistScanTitle: 'Поиск по списку',
    watchlistScanBtn: 'Проверить список',
    watchlistScanning: 'Сканирование...',
    watchlistScanEmpty:
      'Нет сохранённых дневных данных для списка. Сначала откройте несколько графиков.',
    watchlistScanCoverage: 'в кэше',
    scanFilterAll: 'Все',
    scanFilterBuy: 'Покупка',
    scanFilterSell: 'Продажа',
    signalBuy: 'КУПИТЬ',
    signalSell: 'ПРОДАТЬ',
    signalNone: 'ЖДАТЬ',
    barsAgoSuffix: 'бар. назад',
    todayBarTag: 'Последний',

    assetFilterAll: 'Все',
    assetFilterEquities: 'Акции',
    assetFilterCrypto: 'Крипто',
    assetFilterCommodities: 'Сырьё',

    adjQfq: 'QFQ',
    adjQfqTooltip:
      'Прямая корректировка (QFQ): прошлые цены скорректированы на сплиты и дивиденды.',
    adjAdjusted: 'ADJ',
    adjAdjustedTooltip: 'Скорректировано на сплиты и дивиденды',
    adjRaw: 'RAW',
    adjRawTooltip: 'Без корректировки или внутридневные данные',

    alertPctUp: 'Изм. за день ≥ +%',
    alertPctDown: 'Изм. за день ≤ -%',
    targetPctLabel: 'Порог дневного изменения (%)',
    repeatModeLabel: 'Повтор',
    repeatOnce: 'Один раз',
    repeatDaily: 'Повторять ежедневно (молчит до завтра после срабатывания)',
    alertSilencedToday: 'Сработал сегодня · Сбросится завтра',
    alertDailyArmed: 'Повтор каждый день',

    exportReportLabel: 'Экспорт отчёта',
    exportMarkdown: 'Markdown (.md)',
    exportCsvShort: 'CSV (.csv)',
    exportPngCard: 'Карточка PNG (.png)',
    exportedMarkdown: 'Отчёт Markdown сохранён.',
    exportedPngCard: 'Изображение сводки сохранено.',
  },
};
