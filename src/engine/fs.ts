import type { ServerState } from './types';

const PROTECTED_PREFIXES = ['/etc', '/var', '/usr', '/opt', '/root'];

export function normalizePath(path: string): string {
  const parts = path.split('/').filter(Boolean);
  const stack: string[] = [];
  for (const part of parts) {
    if (part === '.') continue;
    if (part === '..') {
      stack.pop();
    } else {
      stack.push(part);
    }
  }
  return '/' + stack.join('/');
}

export function resolvePath(cwd: string, target: string, user: 'admin' | 'root'): string {
  if (!target || target === '~') {
    return user === 'root' ? '/root' : '/home/admin';
  }
  if (target.startsWith('~/')) {
    const home = user === 'root' ? '/root' : '/home/admin';
    return normalizePath(`${home}/${target.slice(2)}`);
  }
  if (target.startsWith('/')) {
    return normalizePath(target);
  }
  return normalizePath(`${cwd}/${target}`);
}

export function isProtectedPath(absPath: string): boolean {
  const norm = normalizePath(absPath);
  if (norm === '/') return true;
  return PROTECTED_PREFIXES.some(
    (prefix) => norm === prefix || norm.startsWith(`${prefix}/`),
  );
}

export function parentDir(absPath: string): string {
  const norm = normalizePath(absPath);
  const idx = norm.lastIndexOf('/');
  if (idx <= 0) return '/';
  return norm.slice(0, idx);
}

export function baseName(absPath: string): string {
  const norm = normalizePath(absPath);
  if (norm === '/') return '/';
  const idx = norm.lastIndexOf('/');
  return norm.slice(idx + 1);
}

export function followLink(state: ServerState, absPath: string, depth = 0): string {
  if (depth > 5) return absPath;
  const val = state.files[absPath];
  if (typeof val === 'string' && val.startsWith('@link:')) {
    const target = normalizePath(val.slice('@link:'.length));
    return followLink(state, target, depth + 1);
  }
  return absPath;
}

export function readVirtualFile(state: ServerState, absPath: string): string | undefined {
  const norm = normalizePath(absPath);
  const resolved = followLink(state, norm);
  const content = state.files[resolved];
  if (content === undefined || content.startsWith('@link:')) return undefined;
  return content;
}

export function ensureParentDirs(dirs: Set<string>, absPath: string): Set<string> {
  const next = new Set(dirs);
  const parts = normalizePath(absPath).split('/').filter(Boolean);
  let cur = '';
  for (let i = 0; i < parts.length - 1; i++) {
    cur += '/' + parts[i];
    next.add(cur);
  }
  return next;
}

export function listDirectory(state: ServerState, dirPath: string): string[] | null {
  const norm = normalizePath(dirPath);
  if (!state.dirs.has(norm)) return null;
  const prefix = norm === '/' ? '/' : `${norm}/`;
  const entries = new Set<string>();

  for (const d of state.dirs) {
    if (d === norm) continue;
    if (d.startsWith(prefix)) {
      const rest = d.slice(prefix.length);
      const first = rest.split('/')[0];
      if (first) entries.add(first + '/');
    }
  }

  for (const f of Object.keys(state.files)) {
    if (f.startsWith(prefix)) {
      const rest = f.slice(prefix.length);
      if (!rest.includes('/')) {
        entries.add(rest);
      }
    }
  }

  return Array.from(entries).sort((a, b) => a.localeCompare(b));
}

export function createBaseDirs(): Set<string> {
  return new Set<string>([
    '/',
    '/etc',
    '/etc/apt',
    '/etc/ssh',
    '/etc/default',
    '/etc/ufw',
    '/var',
    '/var/log',
    '/var/www',
    '/var/www/html',
    '/usr',
    '/usr/bin',
    '/opt',
    '/home',
    '/home/admin',
    '/root',
    '/tmp',
  ]);
}

export function createBaseFiles(hostname: string, ip: string): Record<string, string> {
  return {
    '/etc/hostname': `${hostname}\n`,
    '/etc/hosts': `127.0.0.1\tlocalhost\n${ip}\t${hostname} www.smk.sch.id portal.smk.sch.id mail.smk.sch.id\n`,
    '/etc/apt/sources.list': `deb http://archive.ubuntu.com/ubuntu noble main universe\ndeb http://security.ubuntu.com/ubuntu noble-security main\n`,
    '/etc/network/interfaces': `auto eth0\niface eth0 inet static\n  address ${ip}\n  netmask 255.255.255.0\n  gateway 192.168.10.1\n`,
    '/home/admin/README.txt':
      'Selamat datang di Vlinux Lab!\nGunakan perintah `misi` untuk melihat tujuan level aktif atau `help` untuk daftar perintah.\n',
    '/var/log/syslog': `Nov 28 06:30:01 ${hostname} systemd[1]: Reached target Multi-User System.\n`,
  };
}
