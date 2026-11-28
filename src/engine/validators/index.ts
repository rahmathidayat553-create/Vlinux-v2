import { readVirtualFile } from '../fs';
import type { ServerState, ServiceName } from '../types';

export interface ValidationResult {
  ok: boolean;
  error?: string;
  port?: number;
  configs: Record<string, string>;
}

function activeLines(text: string, commentChars = ['#']): string[] {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => {
      if (!line) return false;
      return !commentChars.some((c) => line.startsWith(c));
    });
}

export function validateSshConfig(state: ServerState): ValidationResult {
  const raw = readVirtualFile(state, '/etc/ssh/sshd_config');
  if (raw === undefined) {
    return {
      ok: false,
      error: '/etc/ssh/sshd_config: No such file or directory',
      configs: {},
    };
  }

  let port = 22;
  const lines = activeLines(raw, ['#']);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const parts = line.split(/\s+/);
    const key = parts[0];
    const val = parts[1];

    if (key === 'Port') {
      const parsed = Number(val);
      if (!Number.isInteger(parsed) || parsed < 1 || parsed > 65535) {
        return {
          ok: false,
          error: `/etc/ssh/sshd_config line ${i + 1}: Badly formatted port number '${val ?? ''}'.`,
          configs: { '/etc/ssh/sshd_config': raw },
        };
      }
      port = parsed;
    } else if (key === 'PermitRootLogin') {
      if (!['yes', 'no', 'prohibit-password', 'forced-commands-only'].includes(val ?? '')) {
        return {
          ok: false,
          error: `/etc/ssh/sshd_config line ${i + 1}: unsupported option '${val ?? ''}' for PermitRootLogin (expected yes/no).`,
          configs: { '/etc/ssh/sshd_config': raw },
        };
      }
    }
  }

  return {
    ok: true,
    port,
    configs: { '/etc/ssh/sshd_config': raw },
  };
}

export function validateVsftpdConfig(state: ServerState): ValidationResult {
  const raw = readVirtualFile(state, '/etc/vsftpd.conf');
  if (raw === undefined) {
    return {
      ok: false,
      error: '500 OOPS: cannot open config file: /etc/vsftpd.conf',
      configs: {},
    };
  }

  const lines = activeLines(raw, ['#']);
  for (const line of lines) {
    if (!line.includes('=')) {
      return {
        ok: false,
        error: `500 OOPS: unrecognised variable in config file: ${line}`,
        configs: { '/etc/vsftpd.conf': raw },
      };
    }
    const [k, v] = line.split('=').map((s) => s.trim());
    if (['anonymous_enable', 'local_enable', 'write_enable'].includes(k)) {
      if (v !== 'YES' && v !== 'NO') {
        return {
          ok: false,
          error: `500 OOPS: bad bool value in config file for: ${k} (expected YES or NO)`,
          configs: { '/etc/vsftpd.conf': raw },
        };
      }
    }
  }

  return {
    ok: true,
    port: 21,
    configs: { '/etc/vsftpd.conf': raw },
  };
}

export function validateDhcpConfig(state: ServerState): ValidationResult {
  const defRaw = readVirtualFile(state, '/etc/default/isc-dhcp-server');
  const confRaw = readVirtualFile(state, '/etc/dhcp/dhcpd.conf');
  const configs: Record<string, string> = {};
  if (defRaw !== undefined) configs['/etc/default/isc-dhcp-server'] = defRaw;
  if (confRaw !== undefined) configs['/etc/dhcp/dhcpd.conf'] = confRaw;

  if (confRaw === undefined) {
    return {
      ok: false,
      error: 'Can\'t open /etc/dhcp/dhcpd.conf: No such file or directory',
      configs,
    };
  }

  const ifaceMatch = defRaw?.match(/INTERFACESv4\s*=\s*"([^"]*)"/);
  const ifaceVal = ifaceMatch ? ifaceMatch[1].trim() : '';

  const lines = activeLines(confRaw, ['#']);
  let openBraces = 0;
  for (let idx = 0; idx < lines.length; idx++) {
    const line = lines[idx];
    for (const ch of line) {
      if (ch === '{') openBraces++;
      if (ch === '}') openBraces--;
    }
    if (openBraces < 0) {
      return {
        ok: false,
        error: `/etc/dhcp/dhcpd.conf line ${idx + 1}: unexpected '}'`,
        configs,
      };
    }
    if (
      !line.endsWith('{') &&
      !line.endsWith('}') &&
      !line.endsWith(';')
    ) {
      return {
        ok: false,
        error: `/etc/dhcp/dhcpd.conf line ${idx + 1}: semicolon expected after '${line}'`,
        configs,
      };
    }
  }

  if (openBraces !== 0) {
    return {
      ok: false,
      error: '/etc/dhcp/dhcpd.conf: unexpected end of file (unclosed { brace)',
      configs,
    };
  }

  const joined = lines.join('\n');
  if (!/subnet\s+\d+\.\d+\.\d+\.\d+\s+netmask\s+\d+\.\d+\.\d+\.\d+\s*\{/.test(joined)) {
    return {
      ok: false,
      error: 'Not configured to listen on any interfaces! No subnet declaration in /etc/dhcp/dhcpd.conf.',
      configs,
    };
  }

  if (!ifaceVal) {
    return {
      ok: false,
      error: 'No interfaces configured in /etc/default/isc-dhcp-server (INTERFACESv4="").',
      configs,
    };
  }

  return {
    ok: true,
    port: 67,
    configs,
  };
}

export function checkNamedConf(state: ServerState): { ok: boolean; error?: string; zones: { name: string; file: string }[] } {
  const localRaw = readVirtualFile(state, '/etc/bind/named.conf.local');
  if (localRaw === undefined) {
    return { ok: false, error: '/etc/bind/named.conf.local: file not found', zones: [] };
  }

  const lines = activeLines(localRaw, ['//', '#', '/*']);
  let depth = 0;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    for (const c of l) {
      if (c === '{') depth++;
      if (c === '}') depth--;
    }
    if (depth < 0) {
      return { ok: false, error: `/etc/bind/named.conf.local:${i + 1}: syntax error near '}'`, zones: [] };
    }
    if (!l.endsWith('{') && !l.endsWith(';') && !l.endsWith('};') && l !== '}') {
      return { ok: false, error: `/etc/bind/named.conf.local:${i + 1}: missing ';' near '${l}'`, zones: [] };
    }
  }
  if (depth !== 0) {
    return { ok: false, error: `/etc/bind/named.conf.local: unexpected end of file (missing '};')`, zones: [] };
  }

  const joined = lines.join(' ');
  const zones: { name: string; file: string }[] = [];
  const zoneRegex = /zone\s+"([^"]+)"\s*\{([^}]*)\}\s*;/g;
  let match: RegExpExecArray | null;
  while ((match = zoneRegex.exec(joined)) !== null) {
    const name = match[1];
    const body = match[2];
    const fileMatch = body.match(/file\s+"([^"]+)"\s*;/);
    if (!fileMatch) {
      return { ok: false, error: `/etc/bind/named.conf.local: zone '${name}' missing 'file "...";' directive`, zones: [] };
    }
    zones.push({ name, file: fileMatch[1] });
  }

  return { ok: true, zones };
}

export function checkNamedZone(state: ServerState, zoneName: string, zonePath: string): { ok: boolean; error?: string } {
  const raw = readVirtualFile(state, zonePath);
  if (raw === undefined) {
    return { ok: false, error: `zone ${zoneName}/IN: loading from master file ${zonePath} failed: file not found` };
  }
  if (!/\bSOA\b/.test(raw)) {
    return { ok: false, error: `zone ${zoneName}/IN: has no SOA records` };
  }
  if (!/\bNS\b/.test(raw)) {
    return { ok: false, error: `zone ${zoneName}/IN: has no NS records` };
  }
  if (!/\bIN\s+A\s+\d+\.\d+\.\d+\.\d+/.test(raw) && !/\bA\s+\d+\.\d+\.\d+\.\d+/.test(raw)) {
    return { ok: false, error: `zone ${zoneName}/IN: no A record found` };
  }
  return { ok: true };
}

export function validateBind9Config(state: ServerState): ValidationResult {
  const confRes = checkNamedConf(state);
  const localRaw = readVirtualFile(state, '/etc/bind/named.conf.local') ?? '';
  const configs: Record<string, string> = {
    '/etc/bind/named.conf.local': localRaw,
  };
  if (!confRes.ok) {
    return { ok: false, error: confRes.error, configs };
  }
  for (const z of confRes.zones) {
    const zRaw = readVirtualFile(state, z.file);
    if (zRaw !== undefined) configs[z.file] = zRaw;
    const zRes = checkNamedZone(state, z.name, z.file);
    if (!zRes.ok) {
      return { ok: false, error: zRes.error, configs };
    }
  }
  return { ok: true, port: 53, configs };
}

export function validatePostfixConfig(state: ServerState): ValidationResult {
  const raw = readVirtualFile(state, '/etc/postfix/main.cf');
  if (raw === undefined) {
    return { ok: false, error: 'fatal: open /etc/postfix/main.cf: No such file or directory', configs: {} };
  }
  const lines = activeLines(raw, ['#']);
  for (let i = 0; i < lines.length; i++) {
    if (!lines[i].includes('=')) {
      return {
        ok: false,
        error: `postfix/main.cf, line ${i + 1}: missing '=' after attribute name: "${lines[i]}"`,
        configs: { '/etc/postfix/main.cf': raw },
      };
    }
  }
  return { ok: true, port: 25, configs: { '/etc/postfix/main.cf': raw } };
}

export function validateDovecotConfig(state: ServerState): ValidationResult {
  const mainRaw = readVirtualFile(state, '/etc/dovecot/dovecot.conf');
  const mailRaw = readVirtualFile(state, '/etc/dovecot/conf.d/10-mail.conf');
  const configs: Record<string, string> = {};
  if (mainRaw !== undefined) configs['/etc/dovecot/dovecot.conf'] = mainRaw;
  if (mailRaw !== undefined) configs['/etc/dovecot/conf.d/10-mail.conf'] = mailRaw;

  if (mainRaw === undefined) {
    return { ok: false, error: 'doveconf: Fatal: open(/etc/dovecot/dovecot.conf) failed: No such file or directory', configs };
  }

  const combined = `${mainRaw}\n${mailRaw ?? ''}`;
  const hasLocation = activeLines(combined, ['#']).some((l) => /^mail_location\s*=/.test(l));
  if (!hasLocation) {
    return {
      ok: false,
      error: 'doveconf: Error: mail_location not set and autodetection failed in /etc/dovecot/dovecot.conf',
      configs,
    };
  }

  return { ok: true, port: 143, configs };
}

export function validateApacheConfig(state: ServerState): ValidationResult {
  const configs: Record<string, string> = {};
  const mainConf = readVirtualFile(state, '/etc/apache2/apache2.conf');
  if (mainConf === undefined) {
    return { ok: false, error: 'apache2: Syntax error: /etc/apache2/apache2.conf not found', configs };
  }
  configs['/etc/apache2/apache2.conf'] = mainConf;

  const enabledSites = Object.keys(state.files).filter((p) =>
    p.startsWith('/etc/apache2/sites-enabled/') && p.endsWith('.conf'),
  );
  if (enabledSites.length === 0) {
    return { ok: false, error: 'AH00558: apache2: no enabled VirtualHosts in sites-enabled/', configs };
  }

  for (const sitePath of enabledSites) {
    const content = readVirtualFile(state, sitePath);
    if (content === undefined) {
      return { ok: false, error: `apache2: Syntax error: broken symlink ${sitePath}`, configs };
    }
    configs[sitePath] = content;

    const openTag = /<VirtualHost\s+[^>]+>/i.test(content);
    const closeTag = /<\/VirtualHost>/i.test(content);
    if (!openTag || !closeTag) {
      return {
        ok: false,
        error: `AH00526: Syntax error in ${sitePath}: <VirtualHost> block not properly closed.`,
        configs,
      };
    }
    const docMatch = content.match(/DocumentRoot\s+([^\s]+)/i);
    if (!docMatch) {
      return {
        ok: false,
        error: `AH00526: Syntax error in ${sitePath}: DocumentRoot directive is required.`,
        configs,
      };
    }
    const docRoot = docMatch[1].replace(/\/+$/, '') || '/';
    if (!state.dirs.has(docRoot)) {
      return {
        ok: false,
        error: `AH00112: Warning: DocumentRoot [${docRoot}] does not exist (${sitePath})`,
        configs,
      };
    }
  }

  return { ok: true, port: 80, configs };
}

export function validateMariadbConfig(state: ServerState): ValidationResult {
  const raw = readVirtualFile(state, '/etc/mysql/mariadb.conf.d/50-server.cnf') ?? '';
  return {
    ok: true,
    port: 3306,
    configs: { '/etc/mysql/mariadb.conf.d/50-server.cnf': raw },
  };
}

export function validateServiceConfig(state: ServerState, service: ServiceName): ValidationResult {
  switch (service) {
    case 'ssh':
      return validateSshConfig(state);
    case 'vsftpd':
      return validateVsftpdConfig(state);
    case 'isc-dhcp-server':
      return validateDhcpConfig(state);
    case 'bind9':
      return validateBind9Config(state);
    case 'postfix':
      return validatePostfixConfig(state);
    case 'dovecot':
      return validateDovecotConfig(state);
    case 'apache2':
      return validateApacheConfig(state);
    case 'mariadb':
      return validateMariadbConfig(state);
  }
}
