import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export interface LinuxAutostartOptions {
  enabled: boolean;
  startMinimized?: boolean;
  execPath?: string;
  env?: NodeJS.ProcessEnv;
  homeDir?: string;
}

/**
 * Generates a Freedesktop Desktop Entry string suitable for `~/.config/autostart/luminastock.desktop`.
 */
export function buildLinuxAutostartDesktopEntry(params: {
  execPath: string;
  startMinimized?: boolean;
  iconName?: string;
}): string {
  const escapedExec = params.execPath.replace(/(["\\$`])/g, '\\$1');
  const execLine = `"${escapedExec}"${params.startMinimized ? ' --hidden' : ''}`;
  const icon = params.iconName || 'luminastock';

  return [
    '[Desktop Entry]',
    'Type=Application',
    'Version=1.0',
    'Name=LuminaStock',
    'Comment=Global Stock Market Desktop Terminal',
    `Exec=${execLine}`,
    `Icon=${icon}`,
    'Terminal=false',
    'Categories=Finance;Office;',
    'StartupWMClass=LuminaStock',
    'X-GNOME-Autostart-enabled=true',
    '',
  ].join('\n');
}

/**
 * Resolves the Freedesktop XDG autostart `.desktop` path cleanly.
 */
export function getLinuxAutostartFilePath(
  env: NodeJS.ProcessEnv = process.env,
  homeDir = os.homedir()
): string {
  const configHome = (env.XDG_CONFIG_HOME || '').trim() || path.join(homeDir, '.config');
  return path.join(configHome, 'autostart', 'luminastock.desktop');
}

/**
 * Enables or removes the Linux XDG autostart `.desktop` file when `launchAtLogin` toggles.
 */
export function syncLinuxAutostartFile(options: LinuxAutostartOptions): {
  written: boolean;
  filePath: string;
} {
  const env = options.env ?? process.env;
  const filePath = getLinuxAutostartFilePath(env, options.homeDir);

  if (!options.enabled) {
    try {
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    } catch {
      // ignore cleanup failure
    }
    return { written: false, filePath };
  }

  const resolvedExec = (options.execPath || env.APPIMAGE || process.execPath || '').trim();
  if (!resolvedExec) {
    return { written: false, filePath };
  }

  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(
    filePath,
    buildLinuxAutostartDesktopEntry({
      execPath: resolvedExec,
      startMinimized: options.startMinimized,
    }),
    'utf-8'
  );
  return { written: true, filePath };
}

/**
 * Returns ordered candidate icon file paths tailored for Windows, macOS (including Menu Bar template),
 * and Linux environments across packaged and dev launches.
 */
export function resolvePlatformIconCandidates(params: {
  platform: NodeJS.Platform | string;
  resourcesPath?: string;
  baseDir: string;
  forTray?: boolean;
}): string[] {
  const resDir = params.resourcesPath || '';
  const devBuildDir = path.join(params.baseDir, '..', 'build');

  if (params.platform === 'win32') {
    return [
      resDir ? path.join(resDir, 'icon.ico') : '',
      path.join(devBuildDir, 'icon.ico'),
      resDir ? path.join(resDir, 'icon.png') : '',
      path.join(devBuildDir, 'icon.png'),
    ].filter(Boolean);
  }

  if (params.platform === 'darwin' && params.forTray) {
    return [
      resDir ? path.join(resDir, 'trayTemplate.png') : '',
      path.join(devBuildDir, 'trayTemplate.png'),
      resDir ? path.join(resDir, 'icon.png') : '',
      path.join(devBuildDir, 'icon.png'),
    ].filter(Boolean);
  }

  return [
    resDir ? path.join(resDir, 'icon.png') : '',
    path.join(devBuildDir, 'icon.png'),
  ].filter(Boolean);
}
