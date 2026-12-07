import { app } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import type { DiagnosticLogInfo } from '../shared/types';

const LOG_DIR_NAME = 'logs';
const ACTIVE_LOG_NAME = 'luminastock.log';
const MAX_LOG_FILE_BYTES = 2 * 1024 * 1024;
const MAX_ARCHIVES = 2;

export type LogLevel = 'INFO' | 'WARN' | 'ERROR';

/**
 * Strips API tokens, Bearer credentials, and sensitive query parameters before persisting diagnostics.
 */
export function sanitizeLogMessage(raw: string): string {
  return String(raw || '')
    .replace(
      /((?:[?&\s,'"{]|^)(?:apikey|api_key|token|key|secret|password|flextoken)\s*[=:]\s*["']?)[^&\s"',}]+/gi,
      '$1***'
    )
    .replace(/(Authorization:\s*Bearer\s+)[^\s"',}]+/gi, '$1***')
    .replace(/(Bearer\s+)[A-Za-z0-9._-]{8,}/gi, '$1***');
}

function getLogBaseUserDataDir(): string {
  try {
    const dir = app?.getPath?.('userData');
    if (dir) return dir;
  } catch {
    // fallback for pure Node tests
  }
  return process.env.LUMINA_TEST_USERDATA || path.resolve('.');
}

export function getDiagnosticLogDir(baseUserDataDir?: string): string {
  const root = baseUserDataDir || getLogBaseUserDataDir();
  return path.join(root, LOG_DIR_NAME);
}

function rotateLogFilesIfNeeded(activePath: string, nextLineBytes: number): void {
  try {
    if (!fs.existsSync(activePath)) return;
    const st = fs.statSync(activePath);
    if (st.size + nextLineBytes <= MAX_LOG_FILE_BYTES) return;

    for (let i = MAX_ARCHIVES; i >= 1; i--) {
      const src = i === 1 ? activePath : activePath.replace(/\.log$/, `.${i - 1}.log`);
      const dest = activePath.replace(/\.log$/, `.${i}.log`);
      if (fs.existsSync(dest)) {
        try {
          fs.unlinkSync(dest);
        } catch {
          // ignore
        }
      }
      if (fs.existsSync(src)) {
        fs.renameSync(src, dest);
      }
    }
  } catch {
    // ignore log rotation error
  }
}

export function appendLogEntry(
  level: LogLevel,
  scope: string,
  message: string,
  detail?: unknown,
  baseUserDataDir?: string
): void {
  try {
    const dir = getDiagnosticLogDir(baseUserDataDir);
    fs.mkdirSync(dir, { recursive: true });
    const activePath = path.join(dir, ACTIVE_LOG_NAME);

    let detailText = '';
    if (detail !== undefined && detail !== null) {
      if (detail instanceof Error) {
        detailText = ` | ${detail.message}`;
      } else if (typeof detail === 'string') {
        detailText = ` | ${detail}`;
      } else {
        try {
          detailText = ` | ${JSON.stringify(detail)}`;
        } catch {
          detailText = ` | ${String(detail)}`;
        }
      }
    }

    const line = `[${new Date().toISOString()}] [${level}] [${scope}] ${sanitizeLogMessage(
      `${message}${detailText}`.replace(/\r?\n/g, ' ')
    )}\n`;

    const bytes = Buffer.byteLength(line, 'utf-8');
    rotateLogFilesIfNeeded(activePath, bytes);
    fs.appendFileSync(activePath, line, 'utf-8');
  } catch {
    // Logging must never throw or disrupt app flow
  }
}

export function logInfo(scope: string, message: string, detail?: unknown): void {
  appendLogEntry('INFO', scope, message, detail);
}

export function logWarn(scope: string, message: string, detail?: unknown): void {
  appendLogEntry('WARN', scope, message, detail);
}

export function logError(scope: string, message: string, detail?: unknown): void {
  appendLogEntry('ERROR', scope, message, detail);
}

function listOrderedLogFiles(dir: string): string[] {
  const candidates = [
    path.join(dir, 'luminastock.2.log'),
    path.join(dir, 'luminastock.1.log'),
    path.join(dir, ACTIVE_LOG_NAME),
  ];
  return candidates.filter((p) => fs.existsSync(p));
}

export function getDiagnosticLogInfo(baseUserDataDir?: string): DiagnosticLogInfo {
  const logDir = getDiagnosticLogDir(baseUserDataDir);
  const activeLogPath = path.join(logDir, ACTIVE_LOG_NAME);
  let totalBytes = 0;
  let fileCount = 0;

  try {
    for (const filePath of listOrderedLogFiles(logDir)) {
      const st = fs.statSync(filePath);
      totalBytes += st.size;
      fileCount += 1;
    }
  } catch {
    // ignore stat errors
  }

  return {
    logDir,
    activeLogPath,
    totalBytes,
    fileCount,
  };
}

export function readCombinedDiagnosticLogs(
  maxBytes = 512 * 1024,
  baseUserDataDir?: string
): string {
  const logDir = getDiagnosticLogDir(baseUserDataDir);
  let version = 'unknown';
  try {
    version = app?.getVersion?.() || '1.4.0';
  } catch {
    version = '1.4.0';
  }

  const header = [
    `# LuminaStock Diagnostic Log Export`,
    `# ExportedAt: ${new Date().toISOString()}`,
    `# Version: ${version} | Platform: ${process.platform} (${process.arch}) | Node: ${process.versions.node}`,
    `# LogDir: ${logDir}`,
    '',
  ].join('\n');

  let combined = '';
  try {
    for (const p of listOrderedLogFiles(logDir)) {
      const chunk = fs.readFileSync(p, 'utf-8');
      combined += `\n===== ${path.basename(p)} =====\n${chunk}`;
    }
  } catch {
    // ignore read failure
  }

  if (combined.length > maxBytes) {
    combined = combined.slice(combined.length - maxBytes);
  }

  return sanitizeLogMessage(`${header}${combined.trim() ? combined : '\n(No log entries recorded yet.)'}\n`);
}
