import { createBaseDirs, createBaseFiles, listDirectory, normalizePath, resolvePath } from '../fs';
import type { ServerState, ServiceName } from '../types';

export const SUPPORTED_COMMANDS = [
  'pwd', 'ls', 'cd', 'cat', 'head', 'tail', 'grep', 'echo', 'tee', 'touch',
  'mkdir', 'cp', 'mv', 'rm', 'nano', 'sudo', 'apt', 'apt-get', 'systemctl',
  'service', 'ufw', 'ss', 'ip', 'ifconfig', 'ping', 'ssh', 'ftp', 'curl',
  'nslookup', 'dig', 'mail', 'mysql', 'mariadb', 'dhcpd', 'named-checkconf',
  'named-checkzone', 'a2ensite', 'a2dissite', 'apache2ctl', 'adduser',
  'useradd', 'mysql_secure_installation', 'tanya', 'help', 'hint', 'misi',
  'clear', 'history', 'whoami', 'hostname', 'date', 'uname', 'df', 'free', 'exit',
];

export function createInitialServerState(ip = '192.168.10.10', hostname = 'vlinux'): ServerState {
  const mkSvc = (): { active: boolean; enabled: boolean; failed: boolean; error: string } => ({
    active: false,
    enabled: false,
    failed: false,
    error: '',
  });

  const services: Record<ServiceName, { active: boolean; enabled: boolean; failed: boolean; error: string }> = {
    ssh: mkSvc(),
    vsftpd: mkSvc(),
    'isc-dhcp-server': mkSvc(),
    bind9: mkSvc(),
    postfix: mkSvc(),
    dovecot: mkSvc(),
    apache2: mkSvc(),
    mariadb: mkSvc(),
  };

  return {
    ip,
    hostname,
    cwd: '/home/admin',
    user: 'admin',
    files: createBaseFiles(hostname, ip),
    dirs: createBaseDirs(),
    pkgs: new Set<string>(['ufw', 'curl', 'dnsutils']),
    aptUpdated: false,
    services,
    running: {},
    users: new Set<string>(['admin', 'root']),
    ufw: {
      enabled: false,
      allow: new Set<string>(),
    },
    sql: {
      databases: {
        information_schema: { tables: {} },
        mysql: { tables: {} },
      },
      currentDb: null,
      users: [{ user: 'root', host: 'localhost', grants: ['GRANT ALL PRIVILEGES ON *.* TO \'root\'@\'localhost\''] }],
      secured: false,
      buffer: '',
    },
    marks: {},
    history: [],
    mode: 'sh',
    lastError: '',
    lastStatusOutput: '',
    mailQueue: [],
  };
}

export function getPrompt(state: ServerState): string {
  if (state.mode === 'sql') {
    const dbLabel = state.sql.currentDb ?? '(none)';
    return `MariaDB [${dbLabel}]>`;
  }
  const home = state.user === 'root' ? '/root' : '/home/admin';
  const displayPath = state.cwd === home
    ? '~'
    : state.cwd.startsWith(`${home}/`)
      ? `~${state.cwd.slice(home.length)}`
      : state.cwd;
  const sigil = state.user === 'root' ? '#' : '$';
  return `${state.user}@${state.hostname}:${displayPath}${sigil}`;
}

export function completeTabInput(state: ServerState, rawInput: string): { completed: string; suggestions: string[] } {
  if (state.mode === 'sql') {
    const sqlKw = ['SHOW DATABASES;', 'SHOW TABLES;', 'CREATE DATABASE ', 'USE ', 'CREATE USER ', 'GRANT ALL PRIVILEGES ON ', 'FLUSH PRIVILEGES;', 'CREATE TABLE ', 'INSERT INTO ', 'SELECT * FROM '];
    const upper = rawInput.toUpperCase();
    const matches = sqlKw.filter((k) => k.startsWith(upper));
    if (matches.length === 1) return { completed: matches[0], suggestions: [] };
    return { completed: rawInput, suggestions: matches };
  }

  const parts = rawInput.split(/\s+/);
  const trailingSpace = /\s$/.test(rawInput);
  if (parts.length === 1 && !trailingSpace) {
    const prefix = parts[0];
    const matches = SUPPORTED_COMMANDS.filter((c) => c.startsWith(prefix));
    if (matches.length === 1) {
      return { completed: matches[0] + ' ', suggestions: [] };
    }
    return { completed: rawInput, suggestions: matches };
  }

  const lastToken = trailingSpace ? '' : parts[parts.length - 1];
  const slashIdx = lastToken.lastIndexOf('/');
  const dirPart = slashIdx >= 0 ? lastToken.slice(0, slashIdx + 1) : '';
  const namePrefix = slashIdx >= 0 ? lastToken.slice(slashIdx + 1) : lastToken;

  const baseDirPath = dirPart
    ? resolvePath(state.cwd, dirPart, state.user)
    : state.cwd;
  const entries = listDirectory(state, normalizePath(baseDirPath)) ?? [];
  const matches = entries.filter((e) => e.startsWith(namePrefix));

  if (matches.length === 1) {
    const replacement = dirPart + matches[0];
    const nextParts = trailingSpace ? [...parts, replacement] : [...parts.slice(0, -1), replacement];
    const suffix = matches[0].endsWith('/') ? '' : ' ';
    return { completed: nextParts.join(' ') + suffix, suggestions: [] };
  }

  return { completed: rawInput, suggestions: matches };
}
