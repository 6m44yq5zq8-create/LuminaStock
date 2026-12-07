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
    aiCopilotSection: 'AI Research Copilot (BYOK / Local Ollama)',
    aiCopilotDesc: 'OpenAI-compatible endpoint supporting local Ollama (127.0.0.1:11434) or OS-encrypted custom API keys.',
    aiEnable: 'Enable AI Copilot',
    aiPreset: 'Preset',
    aiPresetOllama: 'Local Ollama',
    aiPresetCustom: 'Custom',
    aiBaseUrl: 'Base URL',
    aiBaseUrlHint: 'Ollama default: http://127.0.0.1:11434/v1 · Remote endpoints require https://',
    aiModel: 'Model Name',
    aiApiKey: 'API Key (Optional for Ollama)',
    aiApiKeyPlaceholder: 'sk-... (stored via OS encryption)',
    aiClearKey: 'Clear Key',
    aiTestConnection: 'Test AI',
    aiTesting: 'Testing...',
    aiSaveConfig: 'Save AI Config',
    aiSavedToast: 'AI Copilot configuration saved securely.',

    aiStockDiagnosis: 'AI Technical Diagnosis',
    aiPortfolioDiagnosis: 'AI Portfolio Risk Diagnosis',
    aiDiagnosing: 'Analyzing...',
    aiRegenerate: 'Regenerate',
    aiConfigurePrompt: 'Configure AI in Settings',
    aiSanitizedBadge: 'Sanitized metrics only · Zero raw cash balances or keys sent',

    aiFormulaTitle: 'Natural Language → AST Formula',
    aiFormulaPlaceholder: 'e.g. RSI below 30 and close above 20-day SMA...',
    aiFormulaExample: 'RSI < 30 & > SMA20',
    aiFormulaGenerate: 'Generate & Test',
    aiFormulaGenerating: 'Generating...',

    avgHoldingDays: 'Avg Hold (d)',
    buyHoldCurveLabel: 'Buy & Hold',
    strategyCurveLabel: 'Strategy',
    showMarkersOnChart: 'Chart Signals',
    hideMarkersOnChart: 'Hide Signals',

    watchlistScanTitle: 'Watchlist Batch Screener',
    watchlistScanBtn: 'Scan Watchlist Cache',
    watchlistScanning: 'Scanning...',
    watchlistScanEmpty: 'No watchlist symbols have cached daily bars yet. Open charts first to warm the cache.',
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
    adjQfqTooltip: 'Forward-Adjusted (QFQ): historical bars adjusted for splits & dividends across providers',
    adjAdjusted: 'ADJ',
    adjAdjustedTooltip: 'Split/dividend adjusted historical prices',
    adjRaw: 'RAW',
    adjRawTooltip: 'Unadjusted / Intraday live quote bars',

    alertPctUp: 'Day Change ≥ +%',
    alertPctDown: 'Day Change ≤ -%',
    targetPctLabel: 'Daily Change Threshold (%)',
    repeatModeLabel: 'Repeat Rule',
    repeatOnce: 'Trigger Once',
    repeatDaily: 'Daily Loop · Silence Today',
    alertSilencedToday: 'Silenced today · Auto-resets tomorrow',
    alertDailyArmed: 'Daily auto-reset',

    exportReportLabel: 'Export Review',
    exportMarkdown: 'Markdown (.md)',
    exportCsvShort: 'CSV (.csv)',
    exportPngCard: 'Summary PNG (.png)',
    exportedMarkdown: 'Portfolio Markdown report exported.',
    exportedPngCard: 'Portfolio summary card exported.',
  },
  'zh-CN': {
    aiCopilotSection: 'AI 投研副驾 (BYOK / 本地 Ollama)',
    aiCopilotDesc: '兼容 OpenAI 接口：支持零成本本地 Ollama (127.0.0.1:11434) 或系统加密存储的自有 API Key。',
    aiEnable: '启用 AI 副驾',
    aiPreset: '服务预设',
    aiPresetOllama: '本地 Ollama',
    aiPresetCustom: '自定义',
    aiBaseUrl: '接口 Base URL',
    aiBaseUrlHint: 'Ollama 默认 http://127.0.0.1:11434/v1 · 远程地址强制使用 https://',
    aiModel: '模型名称',
    aiApiKey: 'API Key (本地 Ollama 可留空)',
    aiApiKeyPlaceholder: 'sk-...（系统密钥链加密保存）',
    aiClearKey: '清除密钥',
    aiTestConnection: '测试连接',
    aiTesting: '测试中...',
    aiSaveConfig: '保存 AI 配置',
    aiSavedToast: 'AI 副驾配置已加密保存。',

    aiStockDiagnosis: 'AI 技术面诊断',
    aiPortfolioDiagnosis: 'AI 组合风险诊断',
    aiDiagnosing: 'AI 解读中...',
    aiRegenerate: '重新解读',
    aiConfigurePrompt: '前往设置配置 AI',
    aiSanitizedBadge: '仅发送脱敏指标与权重 · 不上传资金总额与密钥',

    aiFormulaTitle: '自然语言 → AST 策略公式',
    aiFormulaPlaceholder: '如：RSI 低于 30 且站上 20 日均线的买点策略...',
    aiFormulaExample: 'RSI<30且站上20日线',
    aiFormulaGenerate: '生成并回测',
    aiFormulaGenerating: '生成中...',

    avgHoldingDays: '均持仓天数',
    buyHoldCurveLabel: '买入持有',
    strategyCurveLabel: '策略净值',
    showMarkersOnChart: '主图买卖点',
    hideMarkersOnChart: '隐藏买卖点',

    watchlistScanTitle: '自选股批量选股扫描',
    watchlistScanBtn: '扫描自选缓存',
    watchlistScanning: '扫描中...',
    watchlistScanEmpty: '自选股暂无本地日线缓存，请先点开几只自选股加载历史 K 线。',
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
    adjQfqTooltip: '前复权 (QFQ)：已对齐分红送配，跨东财 / 腾讯 / Yahoo 保持连续趋势对比',
    adjAdjusted: '复权 ADJ',
    adjAdjustedTooltip: '已复权历史价格序列',
    adjRaw: '不复权 RAW',
    adjRawTooltip: '未复权 / 分时实时价格',

    alertPctUp: '日涨跌幅 ≥ +%',
    alertPctDown: '日涨跌幅 ≤ -%',
    targetPctLabel: '日内涨跌幅阈值 (%)',
    repeatModeLabel: '提醒频率',
    repeatOnce: '单次触发',
    repeatDaily: '循环 · 今日静默次日重置',
    alertSilencedToday: '今日已静默 · 次日自动重置',
    alertDailyArmed: '每日循环监控',

    exportReportLabel: '导出复盘',
    exportMarkdown: 'Markdown (.md)',
    exportCsvShort: 'CSV 表格',
    exportPngCard: '汇总卡片 (.png)',
    exportedMarkdown: '组合复盘 Markdown 报告已导出。',
    exportedPngCard: '组合汇总卡片 PNG 已导出。',
  },
  'zh-TW': {
    aiCopilotSection: 'AI 投研副駕 (BYOK / 本地 Ollama)',
    aiCopilotDesc: '相容 OpenAI 介面：支援本地 Ollama (127.0.0.1:11434) 或系統加密儲存的自有 API Key。',
    aiEnable: '啟用 AI 副駕',
    aiPreset: '服務預設',
    aiPresetOllama: '本地 Ollama',
    aiPresetCustom: '自訂',
    aiBaseUrl: '介面 Base URL',
    aiBaseUrlHint: 'Ollama 預設 http://127.0.0.1:11434/v1 · 遠端網址須為 https://',
    aiModel: '模型名稱',
    aiApiKey: 'API Key (本地 Ollama 可留空)',
    aiApiKeyPlaceholder: 'sk-...（系統金鑰鏈加密保存）',
    aiClearKey: '清除金鑰',
    aiTestConnection: '測試連線',
    aiTesting: '測試中...',
    aiSaveConfig: '儲存 AI 設定',
    aiSavedToast: 'AI 副駕設定已加密儲存。',

    aiStockDiagnosis: 'AI 技術面診斷',
    aiPortfolioDiagnosis: 'AI 組合風險診斷',
    aiDiagnosing: 'AI 解讀中...',
    aiRegenerate: '重新解讀',
    aiConfigurePrompt: '前往設定配置 AI',
    aiSanitizedBadge: '僅傳送脫敏指標與權重 · 不上傳資金總額與金鑰',

    aiFormulaTitle: '自然語言 → AST 策略公式',
    aiFormulaPlaceholder: '例如：RSI 低於 30 且站上 20 日均線買點...',
    aiFormulaExample: 'RSI<30且站上20日線',
    aiFormulaGenerate: '生成並回測',
    aiFormulaGenerating: '生成中...',

    avgHoldingDays: '均持倉天數',
    buyHoldCurveLabel: '買入持有',
    strategyCurveLabel: '策略曲線',
    showMarkersOnChart: '主圖買賣點',
    hideMarkersOnChart: '隱藏買賣點',

    watchlistScanTitle: '自選股批次選股掃描',
    watchlistScanBtn: '掃描自選快取',
    watchlistScanning: '掃描中...',
    watchlistScanEmpty: '自選股暫無本地日線快取，請先開啟自選股載入歷史 K 線。',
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
    adjQfqTooltip: '前復權 (QFQ)：已調整配息拆股並跨資料源對齊',
    adjAdjusted: '復權 ADJ',
    adjAdjustedTooltip: '已復權歷史價格',
    adjRaw: '不復權 RAW',
    adjRawTooltip: '未復權 / 分時即時報價',

    alertPctUp: '日漲跌幅 ≥ +%',
    alertPctDown: '日漲跌幅 ≤ -%',
    targetPctLabel: '日內漲跌幅閾值 (%)',
    repeatModeLabel: '提醒規則',
    repeatOnce: '單次觸發',
    repeatDaily: '每日循環 · 今日靜默',
    alertSilencedToday: '今日已靜默 · 隔日自動重設',
    alertDailyArmed: '每日循環監控',

    exportReportLabel: '匯出覆盤',
    exportMarkdown: 'Markdown (.md)',
    exportCsvShort: 'CSV 表格',
    exportPngCard: '彙總卡片 (.png)',
    exportedMarkdown: '投資組合 Markdown 報告已匯出。',
    exportedPngCard: '投資組合彙總圖卡已匯出。',
  },
  ja: {
    aiCopilotSection: 'AI リサーチ副操縦士 (BYOK / Ollama)',
    aiCopilotDesc: 'OpenAI互換エンドポイント：ローカル Ollama (127.0.0.1:11434) または暗号化保存された API Key に対応。',
    aiEnable: 'AI コパイロットを有効化',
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
    aiSavedToast: 'AI コパイロット設定を安全に保存しました。',

    aiStockDiagnosis: 'AI テクニカル診断',
    aiPortfolioDiagnosis: 'AI ポートフォリオリスク診断',
    aiDiagnosing: '分析中...',
    aiRegenerate: '再生成',
    aiConfigurePrompt: '設定で AI を構成',
    aiSanitizedBadge: '匿名化指標・比率のみ送信 · 資産額・キー非送信',

    aiFormulaTitle: '自然言語 → AST 数式生成',
    aiFormulaPlaceholder: '例: RSI が 30 未満かつ 20 日線超えの買い戦略...',
    aiFormulaExample: 'RSI<30 かつ > SMA20',
    aiFormulaGenerate: '生成して検証',
    aiFormulaGenerating: '生成中...',

    avgHoldingDays: '平均保有日数',
    buyHoldCurveLabel: 'バイ＆ホールド',
    strategyCurveLabel: '戦略',
    showMarkersOnChart: '売買サイン表示',
    hideMarkersOnChart: 'サイン非表示',

    watchlistScanTitle: 'ウォッチリスト一括スキャン',
    watchlistScanBtn: 'キャッシュ一括スキャン',
    watchlistScanning: 'スキャン中...',
    watchlistScanEmpty: 'キャッシュ済み日足がありません。銘柄チャートを開いてキャッシュしてください。',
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
    adjQfqTooltip: '株式分割・配当調整済み (QFQ)',
    adjAdjusted: '調整済 ADJ',
    adjAdjustedTooltip: '調整済みヒストリカル価格',
    adjRaw: '未調整 RAW',
    adjRawTooltip: '未調整 / 分足リアルタイム価格',

    alertPctUp: '日次騰落率 ≥ +%',
    alertPctDown: '日次騰落率 ≤ -%',
    targetPctLabel: '騰落率しきい値 (%)',
    repeatModeLabel: '通知ルール',
    repeatOnce: '1回のみ通知',
    repeatDaily: '毎日繰返 · 当日ミュート',
    alertSilencedToday: '本日通知済 · 翌日自動リセット',
    alertDailyArmed: '日次ループ監視',

    exportReportLabel: 'レポート出力',
    exportMarkdown: 'Markdown (.md)',
    exportCsvShort: 'CSV (.csv)',
    exportPngCard: 'サマリー PNG (.png)',
    exportedMarkdown: 'Markdown レポートを出力しました。',
    exportedPngCard: 'サマリーカード PNG を出力しました。',
  },
  ko: {
    aiCopilotSection: 'AI 리서치 코파일럿 (BYOK / 로컬 Ollama)',
    aiCopilotDesc: 'OpenAI 호환 엔드포인트: 로컬 Ollama(127.0.0.1:11434) 또는 OS 암호화 API 키를 지원합니다.',
    aiEnable: 'AI 코파일럿 활성화',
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
    aiSavedToast: 'AI 코파일럿 설정이 안전하게 저장되었습니다.',

    aiStockDiagnosis: 'AI 기술적 진단',
    aiPortfolioDiagnosis: 'AI 포트폴리오 리스크 진단',
    aiDiagnosing: '분석 중...',
    aiRegenerate: '다시 생성',
    aiConfigurePrompt: '설정에서 AI 구성',
    aiSanitizedBadge: '비식별 지표/비중만 전송 · 자산 금액/키 미전송',

    aiFormulaTitle: '자연어 → AST 전략 수식',
    aiFormulaPlaceholder: '예: RSI 30 미만이고 20일 이동평균선 돌파 매수 전략...',
    aiFormulaExample: 'RSI<30 & > SMA20',
    aiFormulaGenerate: '생성 및 백테스트',
    aiFormulaGenerating: '생성 중...',

    avgHoldingDays: '평균 보유일',
    buyHoldCurveLabel: '매수 후 보유',
    strategyCurveLabel: '전략',
    showMarkersOnChart: '차트 매매 신호',
    hideMarkersOnChart: '신호 숨기기',

    watchlistScanTitle: '관심종목 일괄 전략 스캔',
    watchlistScanBtn: '캐시 일괄 스캔',
    watchlistScanning: '스캔 중...',
    watchlistScanEmpty: '캐시된 일봉 데이터가 없습니다. 종목 차트를 먼저 열어 캐시하세요.',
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
    adjQfqTooltip: '전방 수정주가 (QFQ): 배당·분할 반영 및 데이터 소스 정합성 유지',
    adjAdjusted: '조정 ADJ',
    adjAdjustedTooltip: '조정된 과거 시계열 가격',
    adjRaw: '원본 RAW',
    adjRawTooltip: '미조정 / 장중 실시간 시세',

    alertPctUp: '일간 등락률 ≥ +%',
    alertPctDown: '일간 등락률 ≤ -%',
    targetPctLabel: '일간 변동률 임계값 (%)',
    repeatModeLabel: '반복 규칙',
    repeatOnce: '1회 알림',
    repeatDaily: '매일 반복 · 오늘 무음',
    alertSilencedToday: '오늘 알림 완료 · 내일 자동 초기화',
    alertDailyArmed: '매일 자동 초기화',

    exportReportLabel: '리포트 내보내기',
    exportMarkdown: 'Markdown (.md)',
    exportCsvShort: 'CSV (.csv)',
    exportPngCard: '요약 카드 (.png)',
    exportedMarkdown: '포트폴리오 Markdown 리포트를 저장했습니다.',
    exportedPngCard: '포트폴리오 요약 PNG 카드를 저장했습니다.',
  },
  de: {
    aiCopilotSection: 'KI-Research-Copilot (BYOK / Lokales Ollama)',
    aiCopilotDesc: 'OpenAI-kompatibler Endpunkt für lokales Ollama (127.0.0.1:11434) oder OS-verschlüsselte API-Keys.',
    aiEnable: 'KI-Copilot aktivieren',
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
    aiSavedToast: 'KI-Copilot-Konfiguration sicher gespeichert.',

    aiStockDiagnosis: 'KI-Technikanalyse',
    aiPortfolioDiagnosis: 'KI-Portfolio-Risikodiagnose',
    aiDiagnosing: 'Analysiere...',
    aiRegenerate: 'Neu generieren',
    aiConfigurePrompt: 'KI in Einstellungen einrichten',
    aiSanitizedBadge: 'Nur anonymisierte Kennzahlen · Keine Barbeträge/Keys',

    aiFormulaTitle: 'Natürliche Sprache → AST-Formel',
    aiFormulaPlaceholder: 'z.B. RSI unter 30 und Schlusskurs über 20-Tage-SMA...',
    aiFormulaExample: 'RSI < 30 & > SMA20',
    aiFormulaGenerate: 'Generieren & Testen',
    aiFormulaGenerating: 'Erzeuge...',

    avgHoldingDays: 'Ø Haltedauer (T)',
    buyHoldCurveLabel: 'Buy & Hold',
    strategyCurveLabel: 'Strategie',
    showMarkersOnChart: 'Signale im Chart',
    hideMarkersOnChart: 'Signale ausblenden',

    watchlistScanTitle: 'Watchlist-Strategie-Scanner',
    watchlistScanBtn: 'Watchlist-Cache scannen',
    watchlistScanning: 'Scanne...',
    watchlistScanEmpty: 'Keine gecachten Tageskerzen in der Watchlist vorhanden.',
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
    adjQfqTooltip: 'Vorwärtsbereinigt (QFQ): Split- und Dividendenbereinigung über Anbieter hinweg',
    adjAdjusted: 'ADJ',
    adjAdjustedTooltip: 'Bereinigte historische Kursreihe',
    adjRaw: 'RAW',
    adjRawTooltip: 'Unbereinigte / Intraday-Kurse',

    alertPctUp: 'Tagesänderung ≥ +%',
    alertPctDown: 'Tagesänderung ≤ -%',
    targetPctLabel: 'Tagesänderungsschwelle (%)',
    repeatModeLabel: 'Wiederholung',
    repeatOnce: 'Einmalig auslösen',
    repeatDaily: 'Täglich · Heute stummschalten',
    alertSilencedToday: 'Heute stumm · Morgen reaktiviert',
    alertDailyArmed: 'Täglicher Auto-Reset',

    exportReportLabel: 'Bericht exportieren',
    exportMarkdown: 'Markdown (.md)',
    exportCsvShort: 'CSV (.csv)',
    exportPngCard: 'Übersichtskarte (.png)',
    exportedMarkdown: 'Portfolio-Markdown-Bericht exportiert.',
    exportedPngCard: 'Portfolio-Übersichtskarte als PNG exportiert.',
  },
  fr: {
    aiCopilotSection: 'Copilote IA (BYOK / Ollama Local)',
    aiCopilotDesc: 'Point de terminaison compatible OpenAI pour Ollama local (127.0.0.1:11434) ou clé API chiffrée.',
    aiEnable: 'Activer le copilote IA',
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
    aiSavedToast: 'Configuration du copilote IA enregistrée.',

    aiStockDiagnosis: 'Diagnostic technique IA',
    aiPortfolioDiagnosis: 'Diagnostic risque portefeuille IA',
    aiDiagnosing: 'Analyse...',
    aiRegenerate: 'Régénérer',
    aiConfigurePrompt: 'Configurer l’IA dans Paramètres',
    aiSanitizedBadge: 'Indicateurs anonymisés uniquement · Aucun montant/clé envoyé',

    aiFormulaTitle: 'Langage naturel → Formule AST',
    aiFormulaPlaceholder: 'ex. RSI sous 30 et clôture au-dessus de SMA 20...',
    aiFormulaExample: 'RSI < 30 & > SMA20',
    aiFormulaGenerate: 'Générer & Tester',
    aiFormulaGenerating: 'Génération...',

    avgHoldingDays: 'Durée moy. (j)',
    buyHoldCurveLabel: 'Buy & Hold',
    strategyCurveLabel: 'Stratégie',
    showMarkersOnChart: 'Signaux graphique',
    hideMarkersOnChart: 'Masquer signaux',

    watchlistScanTitle: 'Scanner de Watchlist',
    watchlistScanBtn: 'Scanner le cache',
    watchlistScanning: 'Scan...',
    watchlistScanEmpty: 'Aucune bougie journalière en cache pour la watchlist.',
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
    adjQfqTooltip: 'Ajusté dividende/split (QFQ) aligné entre fournisseurs',
    adjAdjusted: 'ADJ',
    adjAdjustedTooltip: 'Série historique ajustée',
    adjRaw: 'RAW',
    adjRawTooltip: 'Données brutes / intrajournalières',

    alertPctUp: 'Variation jour ≥ +%',
    alertPctDown: 'Variation jour ≤ -%',
    targetPctLabel: 'Seuil de variation (%)',
    repeatModeLabel: 'Répétition',
    repeatOnce: 'Une seule fois',
    repeatDaily: 'Quotidien · Silence aujourd’hui',
    alertSilencedToday: 'Silencieux aujourd’hui · Réarmé demain',
    alertDailyArmed: 'Réarmement quotidien',

    exportReportLabel: 'Exporter bilan',
    exportMarkdown: 'Markdown (.md)',
    exportCsvShort: 'CSV (.csv)',
    exportPngCard: 'Carte résumé (.png)',
    exportedMarkdown: 'Rapport Markdown exporté.',
    exportedPngCard: 'Carte résumé PNG exportée.',
  },
  es: {
    aiCopilotSection: 'Copiloto IA (BYOK / Ollama Local)',
    aiCopilotDesc: 'Endpoint compatible con OpenAI para Ollama local (127.0.0.1:11434) o clave API cifrada.',
    aiEnable: 'Activar Copiloto IA',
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
    aiSavedToast: 'Configuración de IA guardada de forma segura.',

    aiStockDiagnosis: 'Diagnóstico técnico IA',
    aiPortfolioDiagnosis: 'Diagnóstico de riesgo IA',
    aiDiagnosing: 'Analizando...',
    aiRegenerate: 'Regenerar',
    aiConfigurePrompt: 'Configurar IA en Ajustes',
    aiSanitizedBadge: 'Solo métricas anonimizadas · Sin saldos ni claves',

    aiFormulaTitle: 'Lenguaje natural → Fórmula AST',
    aiFormulaPlaceholder: 'ej. RSI menor de 30 y cierre sobre SMA 20...',
    aiFormulaExample: 'RSI < 30 & > SMA20',
    aiFormulaGenerate: 'Generar y Probar',
    aiFormulaGenerating: 'Generando...',

    avgHoldingDays: 'Días prom.',
    buyHoldCurveLabel: 'Buy & Hold',
    strategyCurveLabel: 'Estrategia',
    showMarkersOnChart: 'Señales en gráfico',
    hideMarkersOnChart: 'Ocultar señales',

    watchlistScanTitle: 'Escáner de Favoritos',
    watchlistScanBtn: 'Escanear caché',
    watchlistScanning: 'Escaneando...',
    watchlistScanEmpty: 'No hay velas diarias en caché para tus favoritos.',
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
    adjQfqTooltip: 'Ajuste forward (QFQ) por dividendos y splits entre proveedores',
    adjAdjusted: 'ADJ',
    adjAdjustedTooltip: 'Serie histórica ajustada',
    adjRaw: 'RAW',
    adjRawTooltip: 'Precios sin ajustar / intradía',

    alertPctUp: 'Cambio diario ≥ +%',
    alertPctDown: 'Cambio diario ≤ -%',
    targetPctLabel: 'Umbral de cambio diario (%)',
    repeatModeLabel: 'Repetición',
    repeatOnce: 'Una vez',
    repeatDaily: 'Diario · Silenciar hoy',
    alertSilencedToday: 'Silenciada hoy · Reinicio mañana',
    alertDailyArmed: 'Reinicio diario',

    exportReportLabel: 'Exportar informe',
    exportMarkdown: 'Markdown (.md)',
    exportCsvShort: 'CSV (.csv)',
    exportPngCard: 'Tarjeta resumen (.png)',
    exportedMarkdown: 'Informe Markdown exportado.',
    exportedPngCard: 'Tarjeta resumen PNG exportada.',
  },
  pt: {
    aiCopilotSection: 'Copiloto IA (BYOK / Ollama Local)',
    aiCopilotDesc: 'Endpoint compatível com OpenAI para Ollama local (127.0.0.1:11434) ou API Key criptografada.',
    aiEnable: 'Ativar Copiloto IA',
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
    aiSavedToast: 'Configuração de IA salva com segurança.',

    aiStockDiagnosis: 'Diagnóstico Técnico IA',
    aiPortfolioDiagnosis: 'Diagnóstico de Risco IA',
    aiDiagnosing: 'Analisando...',
    aiRegenerate: 'Gerar novamente',
    aiConfigurePrompt: 'Configurar IA em Ajustes',
    aiSanitizedBadge: 'Apenas métricas anonimizadas · Sem saldos ou chaves',

    aiFormulaTitle: 'Linguagem Natural → Fórmula AST',
    aiFormulaPlaceholder: 'ex. RSI abaixo de 30 e fechamento acima da SMA 20...',
    aiFormulaExample: 'RSI < 30 & > SMA20',
    aiFormulaGenerate: 'Gerar e Testar',
    aiFormulaGenerating: 'Gerando...',

    avgHoldingDays: 'Média dias',
    buyHoldCurveLabel: 'Buy & Hold',
    strategyCurveLabel: 'Estratégia',
    showMarkersOnChart: 'Sinais no gráfico',
    hideMarkersOnChart: 'Ocultar sinais',

    watchlistScanTitle: 'Scanner da Lista',
    watchlistScanBtn: 'Escanear cache',
    watchlistScanning: 'Escaneando...',
    watchlistScanEmpty: 'Sem candles diários em cache nos favoritos.',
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
    adjQfqTooltip: 'Ajuste forward (QFQ) por proventos e desdobramentos',
    adjAdjusted: 'ADJ',
    adjAdjustedTooltip: 'Série histórica ajustada',
    adjRaw: 'RAW',
    adjRawTooltip: 'Preços brutos / intradia',

    alertPctUp: 'Variação dia ≥ +%',
    alertPctDown: 'Variação dia ≤ -%',
    targetPctLabel: 'Limite de variação diária (%)',
    repeatModeLabel: 'Repetição',
    repeatOnce: 'Disparar 1 vez',
    repeatDaily: 'Diário · Silenciar hoje',
    alertSilencedToday: 'Silenciado hoje · Reinicia amanhã',
    alertDailyArmed: 'Reinício diário',

    exportReportLabel: 'Exportar revisão',
    exportMarkdown: 'Markdown (.md)',
    exportCsvShort: 'CSV (.csv)',
    exportPngCard: 'Cartão PNG (.png)',
    exportedMarkdown: 'Relatório Markdown exportado.',
    exportedPngCard: 'Cartão de resumo PNG exportado.',
  },
  ru: {
    aiCopilotSection: 'ИИ-ассистент (BYOK / Локальный Ollama)',
    aiCopilotDesc: 'OpenAI-совместимый API: поддержка локального Ollama (127.0.0.1:11434) или зашифрованного ключа API.',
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
    aiSavedToast: 'Настройки ИИ-ассистента сохранены.',

    aiStockDiagnosis: 'ИИ-теханализ',
    aiPortfolioDiagnosis: 'ИИ-анализ рисков портфеля',
    aiDiagnosing: 'Анализ...',
    aiRegenerate: 'Обновить',
    aiConfigurePrompt: 'Настроить ИИ в параметрах',
    aiSanitizedBadge: 'Только обезличенные метрики и веса · Без сумм и ключей',

    aiFormulaTitle: 'Естественный язык → Формула AST',
    aiFormulaPlaceholder: 'напр. RSI ниже 30 и цена выше SMA 20...',
    aiFormulaExample: 'RSI < 30 & > SMA20',
    aiFormulaGenerate: 'Создать и проверить',
    aiFormulaGenerating: 'Генерация...',

    avgHoldingDays: 'Ср. удерж. (дн)',
    buyHoldCurveLabel: 'Buy & Hold',
    strategyCurveLabel: 'Стратегия',
    showMarkersOnChart: 'Сигналы на графике',
    hideMarkersOnChart: 'Скрыть сигналы',

    watchlistScanTitle: 'Пакетный сканер списка',
    watchlistScanBtn: 'Сканировать кэш',
    watchlistScanning: 'Сканирование...',
    watchlistScanEmpty: 'Нет кэшированных дневных свечей для активов из списка.',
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
    adjQfqTooltip: 'Прямая корректировка (QFQ) на дивиденды и сплиты между провайдерами',
    adjAdjusted: 'ADJ',
    adjAdjustedTooltip: 'Скорректированный исторический ряд',
    adjRaw: 'RAW',
    adjRawTooltip: 'Без корректировки / внутридневные данные',

    alertPctUp: 'Изм. за день ≥ +%',
    alertPctDown: 'Изм. за день ≤ -%',
    targetPctLabel: 'Порог дневного изменения (%)',
    repeatModeLabel: 'Повтор',
    repeatOnce: 'Один раз',
    repeatDaily: 'Ежедневно · Тишина сегодня',
    alertSilencedToday: 'Отключено на сегодня · Сброс завтра',
    alertDailyArmed: 'Ежедневный сброс',

    exportReportLabel: 'Экспорт отчёта',
    exportMarkdown: 'Markdown (.md)',
    exportCsvShort: 'CSV (.csv)',
    exportPngCard: 'Карточка PNG (.png)',
    exportedMarkdown: 'Отчёт Markdown экспортирован.',
    exportedPngCard: 'Карточка портфеля PNG экспортирована.',
  },
};
