import {
  baseName,
  ensureParentDirs,
  isProtectedPath,
  listDirectory,
  normalizePath,
  parentDir,
  readVirtualFile,
  resolvePath,
} from '../fs';
import { PACKAGE_SPECS, resolvePackageName } from '../packages';
import { runSystemctl } from '../services';
import { executeSqlInput } from '../sql/sqlEngine';
import type { ExecResult, OutputSegment, ServerState } from '../types';
import { checkNamedConf, checkNamedZone, validateDhcpConfig, validateApacheConfig } from '../validators';
import { parseShellChains } from './tokenizer';

function cloneState(s: ServerState): ServerState {
  return {
    ...s,
    files: { ...s.files },
    dirs: new Set(s.dirs),
    pkgs: new Set(s.pkgs),
    services: {
      ssh: { ...s.services.ssh },
      vsftpd: { ...s.services.vsftpd },
      'isc-dhcp-server': { ...s.services['isc-dhcp-server'] },
      bind9: { ...s.services.bind9 },
      postfix: { ...s.services.postfix },
      dovecot: { ...s.services.dovecot },
      apache2: { ...s.services.apache2 },
      mariadb: { ...s.services.mariadb },
    },
    running: { ...s.running },
    users: new Set(s.users),
    ufw: { enabled: s.ufw.enabled, allow: new Set(s.ufw.allow) },
    sql: {
      ...s.sql,
      databases: { ...s.sql.databases },
      users: [...s.sql.users],
    },
    marks: { ...s.marks },
    history: [...s.history],
    mailQueue: [...s.mailQueue],
  };
}

function needSudo(state: ServerState, absPath: string, isRootCtx: boolean): boolean {
  return !isRootCtx && state.user !== 'root' && isProtectedPath(absPath);
}

function permDeniedOutput(cmdName: string, absPath: string): OutputSegment[] {
  return [
    {
      text: `${cmdName}: ${absPath}: Permission denied. Path sistem butuh hak administrator — tambahkan 'sudo' di depan perintah.`,
      kind: 'error',
    },
  ];
}

function runSingleCommand(
  state: ServerState,
  args: string[],
  stdinText: string | null,
  forceRoot: boolean,
): {
  state: ServerState;
  output: OutputSegment[];
  stdoutText: string;
  exitCode: number;
  clearScreen?: boolean;
  openEditor?: { path: string; content: string };
  requestHint?: boolean;
  askTutor?: string;
} {
  if (args.length === 0) {
    return { state, output: [], stdoutText: '', exitCode: 0 };
  }

  let isRoot = forceRoot || state.user === 'root';
  let cmd = args[0];
  let rest = args.slice(1);

  if (cmd === 'sudo') {
    if (rest.length === 0) {
      return {
        state,
        output: [{ text: 'usage: sudo <command> [args...]', kind: 'error' }],
        stdoutText: '',
        exitCode: 1,
      };
    }
    if (rest[0] === '-i' || rest[0] === 'su' || (rest[0] === 'su' && rest[1] === '-')) {
      return {
        state: { ...state, user: 'root', cwd: '/root' },
        output: [{ text: 'Beralih ke sesi root (#). Ketik `exit` untuk kembali ke user admin.', kind: 'info' }],
        stdoutText: '',
        exitCode: 0,
      };
    }
    isRoot = true;
    cmd = rest[0];
    rest = rest.slice(1);
  }

  const outLines = (segs: OutputSegment[]) => segs.map((s) => s.text).join('\n');

  switch (cmd) {
    case 'pwd': {
      const segs: OutputSegment[] = [{ text: state.cwd, kind: 'info' }];
      return { state, output: segs, stdoutText: state.cwd, exitCode: 0 };
    }

    case 'whoami': {
      const who = isRoot ? 'root' : state.user;
      const segs: OutputSegment[] = [{ text: who, kind: 'info' }];
      return { state, output: segs, stdoutText: who, exitCode: 0 };
    }

    case 'hostname': {
      const segs: OutputSegment[] = [{ text: state.hostname, kind: 'info' }];
      return { state, output: segs, stdoutText: state.hostname, exitCode: 0 };
    }

    case 'date': {
      const now = new Date().toUTCString();
      return { state, output: [{ text: now, kind: 'info' }], stdoutText: now, exitCode: 0 };
    }

    case 'uname': {
      const info = rest.includes('-a')
        ? `Linux ${state.hostname} 6.8.0-45-generic #45-Ubuntu SMP x86_64 GNU/Linux`
        : 'Linux';
      return { state, output: [{ text: info, kind: 'info' }], stdoutText: info, exitCode: 0 };
    }

    case 'df': {
      const txt = [
        'Filesystem      Size  Used Avail Use% Mounted on',
        '/dev/sda1        40G  6.2G   32G  17% /',
        'tmpfs           1.9G     0  1.9G   0% /dev/shm',
      ].join('\n');
      return { state, output: [{ text: txt, kind: 'info' }], stdoutText: txt, exitCode: 0 };
    }

    case 'free': {
      const txt = [
        '               total        used        free      shared  buff/cache   available',
        'Mem:           3.8Gi       620Mi       2.4Gi        18Mi       820Mi       3.0Gi',
        'Swap:          2.0Gi          0B       2.0Gi',
      ].join('\n');
      return { state, output: [{ text: txt, kind: 'info' }], stdoutText: txt, exitCode: 0 };
    }

    case 'clear': {
      return { state, output: [], stdoutText: '', exitCode: 0, clearScreen: true };
    }

    case 'exit': {
      if (state.user === 'root') {
        return {
          state: { ...state, user: 'admin', cwd: '/home/admin' },
          output: [{ text: 'logout — kembali ke user admin ($)', kind: 'muted' }],
          stdoutText: '',
          exitCode: 0,
        };
      }
      return { state, output: [{ text: 'Sesi utama terminal tidak bisa ditutup.', kind: 'muted' }], stdoutText: '', exitCode: 0 };
    }

    case 'history': {
      const lines = state.history.map((h, i) => `${String(i + 1).padStart(4)}  ${h}`).join('\n');
      return {
        state,
        output: [{ text: lines || '(riwayat masih kosong)', kind: 'info' }],
        stdoutText: lines,
        exitCode: 0,
      };
    }

    case 'cd': {
      const target = rest[0] ?? '~';
      const resolved = resolvePath(state.cwd, target, state.user);
      if (!state.dirs.has(resolved)) {
        const msg = `bash: cd: ${target}: No such file or directory`;
        return { state: { ...state, lastError: msg }, output: [{ text: msg, kind: 'error' }], stdoutText: '', exitCode: 1 };
      }
      return { state: { ...state, cwd: resolved }, output: [], stdoutText: '', exitCode: 0 };
    }

    case 'ls': {
      const flags = rest.filter((a) => a.startsWith('-'));
      const longMode = flags.some((f) => f.includes('l'));
      const showAll = flags.some((f) => f.includes('a'));
      const targets = rest.filter((a) => !a.startsWith('-'));
      const targetPath = resolvePath(state.cwd, targets[0] ?? '.', state.user);

      if (state.dirs.has(targetPath)) {
        const entries = listDirectory(state, targetPath) ?? [];
        const allEntries = showAll ? ['.', '..', ...entries] : entries;
        if (allEntries.length === 0) {
          return { state, output: [], stdoutText: '', exitCode: 0 };
        }
        const text = longMode
          ? allEntries
              .map((e) => {
                const isD = e.endsWith('/') || e === '.' || e === '..';
                const mode = isD ? 'drwxr-xr-x' : '-rw-r--r--';
                return `${mode}  1 root root  4096 Nov 28 06:35 ${e}`;
              })
              .join('\n')
          : allEntries.join('  ');
        return { state, output: [{ text, kind: 'info' }], stdoutText: text, exitCode: 0 };
      }

      if (state.files[targetPath] !== undefined) {
        const name = baseName(targetPath);
        const text = longMode ? `-rw-r--r--  1 root root  1024 Nov 28 06:35 ${name}` : name;
        return { state, output: [{ text, kind: 'info' }], stdoutText: text, exitCode: 0 };
      }

      const msg = `ls: cannot access '${targets[0] ?? '.'}': No such file or directory`;
      return { state: { ...state, lastError: msg }, output: [{ text: msg, kind: 'error' }], stdoutText: '', exitCode: 2 };
    }

    case 'cat': {
      const files = rest.filter((a) => !a.startsWith('-'));
      if (files.length === 0) {
        const txt = stdinText ?? '';
        return { state, output: [{ text: txt, kind: 'info' }], stdoutText: txt, exitCode: 0 };
      }
      const chunks: string[] = [];
      for (const f of files) {
        const abs = resolvePath(state.cwd, f, state.user);
        if (state.dirs.has(abs)) {
          const msg = `cat: ${f}: Is a directory`;
          return { state: { ...state, lastError: msg }, output: [{ text: msg, kind: 'error' }], stdoutText: '', exitCode: 1 };
        }
        const content = readVirtualFile(state, abs);
        if (content === undefined) {
          const msg = `cat: ${f}: No such file or directory`;
          return { state: { ...state, lastError: msg }, output: [{ text: msg, kind: 'error' }], stdoutText: '', exitCode: 1 };
        }
        chunks.push(content);
      }
      const combined = chunks.join('\n');
      return { state, output: [{ text: combined, kind: 'info' }], stdoutText: combined, exitCode: 0 };
    }

    case 'head':
    case 'tail': {
      let count = 10;
      const files: string[] = [];
      for (let i = 0; i < rest.length; i++) {
        if (rest[i] === '-n' && rest[i + 1]) {
          count = Math.max(1, Number(rest[i + 1]) || 10);
          i++;
        } else if (/^-\d+$/.test(rest[i])) {
          count = Math.max(1, Number(rest[i].slice(1)) || 10);
        } else if (!rest[i].startsWith('-')) {
          files.push(rest[i]);
        }
      }
      let content = stdinText ?? '';
      if (files[0]) {
        const abs = resolvePath(state.cwd, files[0], state.user);
        const found = readVirtualFile(state, abs);
        if (found === undefined) {
          const msg = `${cmd}: cannot open '${files[0]}' for reading: No such file or directory`;
          return { state: { ...state, lastError: msg }, output: [{ text: msg, kind: 'error' }], stdoutText: '', exitCode: 1 };
        }
        content = found;
      }
      const lines = content.split('\n');
      const sliced = cmd === 'head' ? lines.slice(0, count) : lines.slice(-count);
      const text = sliced.join('\n');
      return { state, output: [{ text, kind: 'info' }], stdoutText: text, exitCode: 0 };
    }

    case 'grep': {
      const flags = rest.filter((a) => a.startsWith('-'));
      const ignoreCase = flags.some((f) => f.includes('i'));
      const invert = flags.some((f) => f.includes('v'));
      const positional = rest.filter((a) => !a.startsWith('-'));
      const pattern = positional[0];
      if (!pattern) {
        return { state, output: [{ text: 'Usage: grep [OPTION]... PATTERNS [FILE]...', kind: 'error' }], stdoutText: '', exitCode: 2 };
      }

      let source = stdinText ?? '';
      if (positional[1]) {
        const abs = resolvePath(state.cwd, positional[1], state.user);
        const found = readVirtualFile(state, abs);
        if (found === undefined) {
          const msg = `grep: ${positional[1]}: No such file or directory`;
          return { state: { ...state, lastError: msg }, output: [{ text: msg, kind: 'error' }], stdoutText: '', exitCode: 2 };
        }
        source = found;
      }

      const re = new RegExp(pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), ignoreCase ? 'i' : '');
      const matched = source.split('\n').filter((line) => (invert ? !re.test(line) : re.test(line)));
      const text = matched.join('\n');
      return {
        state,
        output: text ? [{ text, kind: 'info' }] : [],
        stdoutText: text,
        exitCode: matched.length > 0 ? 0 : 1,
      };
    }

    case 'echo': {
      const text = rest.join(' ');
      return { state, output: [{ text, kind: 'info' }], stdoutText: text, exitCode: 0 };
    }

    case 'tee': {
      const append = rest.includes('-a');
      const target = rest.find((a) => !a.startsWith('-'));
      const content = stdinText ?? '';
      if (!target) {
        return { state, output: [{ text: content, kind: 'info' }], stdoutText: content, exitCode: 0 };
      }
      const abs = resolvePath(state.cwd, target, state.user);
      if (needSudo(state, abs, isRoot)) {
        return { state, output: permDeniedOutput('tee', abs), stdoutText: '', exitCode: 1 };
      }
      const next = cloneState(state);
      next.dirs = ensureParentDirs(next.dirs, abs);
      const prev = next.files[abs] ?? '';
      next.files[abs] = append && prev ? `${prev.replace(/\n$/, '')}\n${content}` : content;
      return { state: next, output: [{ text: content, kind: 'info' }], stdoutText: content, exitCode: 0 };
    }

    case 'touch': {
      const target = rest[0];
      if (!target) {
        return { state, output: [{ text: 'touch: missing file operand', kind: 'error' }], stdoutText: '', exitCode: 1 };
      }
      const abs = resolvePath(state.cwd, target, state.user);
      if (needSudo(state, abs, isRoot)) {
        return { state, output: permDeniedOutput('touch', abs), stdoutText: '', exitCode: 1 };
      }
      const next = cloneState(state);
      if (!next.dirs.has(parentDir(abs))) {
        const msg = `touch: cannot touch '${target}': No such file or directory`;
        return { state: { ...state, lastError: msg }, output: [{ text: msg, kind: 'error' }], stdoutText: '', exitCode: 1 };
      }
      if (next.files[abs] === undefined) next.files[abs] = '';
      return { state: next, output: [], stdoutText: '', exitCode: 0 };
    }

    case 'mkdir': {
      const recursive = rest.includes('-p');
      const targets = rest.filter((a) => !a.startsWith('-'));
      if (targets.length === 0) {
        return { state, output: [{ text: 'mkdir: missing operand', kind: 'error' }], stdoutText: '', exitCode: 1 };
      }
      const next = cloneState(state);
      for (const t of targets) {
        const abs = resolvePath(state.cwd, t, state.user);
        if (needSudo(state, abs, isRoot)) {
          return { state, output: permDeniedOutput('mkdir', abs), stdoutText: '', exitCode: 1 };
        }
        if (recursive) {
          const parts = abs.split('/').filter(Boolean);
          let cur = '';
          for (const p of parts) {
            cur += '/' + p;
            next.dirs.add(cur);
          }
        } else {
          if (!next.dirs.has(parentDir(abs))) {
            const msg = `mkdir: cannot create directory '${t}': No such file or directory`;
            return { state: { ...state, lastError: msg }, output: [{ text: msg, kind: 'error' }], stdoutText: '', exitCode: 1 };
          }
          next.dirs.add(abs);
        }
      }
      return { state: next, output: [], stdoutText: '', exitCode: 0 };
    }

    case 'cp': {
      const positional = rest.filter((a) => !a.startsWith('-'));
      if (positional.length < 2) {
        return { state, output: [{ text: 'cp: missing destination file operand', kind: 'error' }], stdoutText: '', exitCode: 1 };
      }
      const src = resolvePath(state.cwd, positional[0], state.user);
      let dst = resolvePath(state.cwd, positional[1], state.user);
      const srcContent = readVirtualFile(state, src);
      if (srcContent === undefined) {
        const msg = `cp: cannot stat '${positional[0]}': No such file or directory`;
        return { state: { ...state, lastError: msg }, output: [{ text: msg, kind: 'error' }], stdoutText: '', exitCode: 1 };
      }
      if (state.dirs.has(dst)) {
        dst = normalizePath(`${dst}/${baseName(src)}`);
      }
      if (needSudo(state, dst, isRoot)) {
        return { state, output: permDeniedOutput('cp', dst), stdoutText: '', exitCode: 1 };
      }
      const next = cloneState(state);
      next.dirs = ensureParentDirs(next.dirs, dst);
      next.files[dst] = srcContent;
      return { state: next, output: [], stdoutText: '', exitCode: 0 };
    }

    case 'mv': {
      const positional = rest.filter((a) => !a.startsWith('-'));
      if (positional.length < 2) {
        return { state, output: [{ text: 'mv: missing destination file operand', kind: 'error' }], stdoutText: '', exitCode: 1 };
      }
      const src = resolvePath(state.cwd, positional[0], state.user);
      let dst = resolvePath(state.cwd, positional[1], state.user);
      if (state.files[src] === undefined) {
        const msg = `mv: cannot stat '${positional[0]}': No such file or directory`;
        return { state: { ...state, lastError: msg }, output: [{ text: msg, kind: 'error' }], stdoutText: '', exitCode: 1 };
      }
      if (state.dirs.has(dst)) {
        dst = normalizePath(`${dst}/${baseName(src)}`);
      }
      if (needSudo(state, src, isRoot) || needSudo(state, dst, isRoot)) {
        return { state, output: permDeniedOutput('mv', dst), stdoutText: '', exitCode: 1 };
      }
      const next = cloneState(state);
      next.files[dst] = next.files[src];
      delete next.files[src];
      return { state: next, output: [], stdoutText: '', exitCode: 0 };
    }

    case 'rm': {
      const recursive = rest.some((a) => a.includes('r') || a.includes('R'));
      const targets = rest.filter((a) => !a.startsWith('-'));
      if (targets.length === 0) {
        return { state, output: [{ text: 'rm: missing operand', kind: 'error' }], stdoutText: '', exitCode: 1 };
      }
      const next = cloneState(state);
      for (const t of targets) {
        const abs = resolvePath(state.cwd, t, state.user);
        if (abs === '/' || abs === '/etc' || abs === '/home' || abs === '/home/admin' || abs === '/var') {
          const msg = `PERINGATAN KEAMANAN: Penghapusan direktori sistem '${abs}' diblokir di simulator demi mencegah kerusakan sistem.`;
          return { state: { ...state, lastError: msg }, output: [{ text: msg, kind: 'error' }], stdoutText: '', exitCode: 1 };
        }
        if (needSudo(state, abs, isRoot)) {
          return { state, output: permDeniedOutput('rm', abs), stdoutText: '', exitCode: 1 };
        }
        if (next.dirs.has(abs)) {
          if (!recursive) {
            return { state, output: [{ text: `rm: cannot remove '${t}': Is a directory`, kind: 'error' }], stdoutText: '', exitCode: 1 };
          }
          next.dirs.delete(abs);
          for (const d of Array.from(next.dirs)) {
            if (d.startsWith(`${abs}/`)) next.dirs.delete(d);
          }
          for (const f of Object.keys(next.files)) {
            if (f.startsWith(`${abs}/`)) delete next.files[f];
          }
        } else if (next.files[abs] !== undefined) {
          delete next.files[abs];
        } else {
          const msg = `rm: cannot remove '${t}': No such file or directory`;
          return { state: { ...state, lastError: msg }, output: [{ text: msg, kind: 'error' }], stdoutText: '', exitCode: 1 };
        }
      }
      return { state: next, output: [], stdoutText: '', exitCode: 0 };
    }

    case 'nano': {
      const target = rest[0];
      if (!target) {
        return { state, output: [{ text: 'Usage: nano <file_path>', kind: 'error' }], stdoutText: '', exitCode: 1 };
      }
      const abs = resolvePath(state.cwd, target, state.user);
      if (needSudo(state, abs, isRoot)) {
        const msg = `nano: ${abs}: Permission denied. Edit file konfigurasi sistem membutuhkan 'sudo nano ${abs}'.`;
        return { state: { ...state, lastError: msg }, output: [{ text: msg, kind: 'error' }], stdoutText: '', exitCode: 1 };
      }
      const existing = readVirtualFile(state, abs) ?? '';
      return {
        state,
        output: [{ text: `Membuka editor nano untuk ${abs}...`, kind: 'muted' }],
        stdoutText: '',
        exitCode: 0,
        openEditor: { path: abs, content: existing },
      };
    }

    case 'apt':
    case 'apt-get': {
      if (!isRoot) {
        const msg = `E: Could not open lock file /var/lib/dpkg/lock-frontend - open (13: Permission denied). Gunakan 'sudo ${cmd} ...'`;
        return { state: { ...state, lastError: msg }, output: [{ text: msg, kind: 'error' }], stdoutText: '', exitCode: 100 };
      }
      const sub = rest[0];
      if (sub === 'update') {
        const next = cloneState(state);
        next.aptUpdated = true;
        const txt = [
          'Hit:1 http://archive.ubuntu.com/ubuntu noble InRelease',
          'Get:2 http://security.ubuntu.com/ubuntu noble-security InRelease [126 kB]',
          'Reading package lists... Done',
          'All packages are up to date.',
        ].join('\n');
        return { state: next, output: [{ text: txt, kind: 'success' }], stdoutText: txt, exitCode: 0 };
      }
      if (sub === 'install') {
        const reqPkgs = rest.slice(1).filter((a) => !a.startsWith('-'));
        if (reqPkgs.length === 0) {
          return { state, output: [{ text: 'E: Specify package name(s) to install.', kind: 'error' }], stdoutText: '', exitCode: 1 };
        }
        const next = cloneState(state);
        const segs: OutputSegment[] = [];
        for (const p of reqPkgs) {
          const canonical = resolvePackageName(p);
          if (!canonical) {
            const msg = `E: Unable to locate package ${p}`;
            return { state: { ...state, lastError: msg }, output: [{ text: msg, kind: 'error' }], stdoutText: '', exitCode: 100 };
          }
          const spec = PACKAGE_SPECS[canonical];
          if (next.pkgs.has(canonical)) {
            segs.push({ text: `${canonical} is already the newest version.`, kind: 'muted' });
            continue;
          }
          next.pkgs.add(canonical);
          for (const d of spec.dirs) next.dirs.add(d);
          for (const [fp, fc] of Object.entries(spec.files)) {
            if (next.files[fp] === undefined) {
              next.dirs = ensureParentDirs(next.dirs, fp);
              next.files[fp] = fc;
            }
          }
          segs.push({ text: `Setting up ${canonical} ... done.`, kind: 'success' });
        }
        return { state: next, output: segs, stdoutText: outLines(segs), exitCode: 0 };
      }
      if (sub === 'list') {
        const installed = Array.from(state.pkgs).sort().join('\n');
        return { state, output: [{ text: installed, kind: 'info' }], stdoutText: installed, exitCode: 0 };
      }
      return { state, output: [{ text: `Usage: sudo apt <update|install|list> [package]`, kind: 'info' }], stdoutText: '', exitCode: 0 };
    }

    case 'systemctl': {
      const action = rest[0] ?? '';
      const unit = rest[1];
      if (!isRoot && !['status', 'is-active'].includes(action)) {
        const msg = `Interactive authentication required. Gunakan 'sudo systemctl ${rest.join(' ')}'.`;
        return { state: { ...state, lastError: msg }, output: [{ text: msg, kind: 'error' }], stdoutText: '', exitCode: 1 };
      }
      const res = runSystemctl(state, action, unit);
      return { ...res, stdoutText: outLines(res.output) };
    }

    case 'service': {
      const unit = rest[0];
      const action = rest[1] ?? 'status';
      if (!isRoot && action !== 'status') {
        const msg = `Permission denied. Gunakan 'sudo service ${rest.join(' ')}'.`;
        return { state: { ...state, lastError: msg }, output: [{ text: msg, kind: 'error' }], stdoutText: '', exitCode: 1 };
      }
      const res = runSystemctl(state, action, unit);
      return { ...res, stdoutText: outLines(res.output) };
    }

    case 'ufw': {
      if (!isRoot && rest[0] !== 'status') {
        return { state, output: [{ text: `ERROR: You need to be root to run this script. Gunakan 'sudo ufw ...'`, kind: 'error' }], stdoutText: '', exitCode: 1 };
      }
      const sub = rest[0];
      const next = cloneState(state);
      if (sub === 'enable') {
        next.ufw.enabled = true;
        return { state: next, output: [{ text: 'Firewall is active and enabled on system startup', kind: 'success' }], stdoutText: 'Firewall active', exitCode: 0 };
      }
      if (sub === 'disable') {
        next.ufw.enabled = false;
        return { state: next, output: [{ text: 'Firewall stopped and disabled on system startup', kind: 'info' }], stdoutText: 'Firewall stopped', exitCode: 0 };
      }
      if (sub === 'allow' && rest[1]) {
        next.ufw.allow.add(rest[1]);
        return { state: next, output: [{ text: `Rule added: allow ${rest[1]}`, kind: 'success' }], stdoutText: `Rule added`, exitCode: 0 };
      }
      if (sub === 'status') {
        const rules = Array.from(state.ufw.allow).map((r) => `  ${r.padEnd(16)} ALLOW       Anywhere`).join('\n');
        const txt = `Status: ${state.ufw.enabled ? 'active' : 'inactive'}${rules ? '\n\nTo                         Action      From\n--                         ------      ----\n' + rules : ''}`;
        return { state, output: [{ text: txt, kind: 'info' }], stdoutText: txt, exitCode: 0 };
      }
      return { state, output: [{ text: 'Usage: sudo ufw <enable|disable|allow <port>|status>', kind: 'info' }], stdoutText: '', exitCode: 0 };
    }

    case 'ss': {
      const listening: string[] = ['Netid  State   Local Address:Port   Process'];
      for (const [svc, snap] of Object.entries(state.running)) {
        if (state.services[svc as keyof typeof state.services]?.active && snap?.port) {
          listening.push(`tcp    LISTEN  0.0.0.0:${String(snap.port).padEnd(11)} users:(("${svc}",pid=1240,fd=3))`);
        }
      }
      const txt = listening.join('\n');
      return { state, output: [{ text: txt, kind: 'info' }], stdoutText: txt, exitCode: 0 };
    }

    case 'ip':
    case 'ifconfig': {
      const txt = [
        `1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536`,
        `    inet 127.0.0.1/8 scope host lo`,
        `2: eth0: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500`,
        `    inet ${state.ip}/24 brd 192.168.10.255 scope global eth0`,
      ].join('\n');
      return { state, output: [{ text: txt, kind: 'info' }], stdoutText: txt, exitCode: 0 };
    }

    case 'ping': {
      const target = rest.find((a) => !a.startsWith('-')) ?? 'localhost';
      const txt = [
        `PING ${target} (${target === 'localhost' ? '127.0.0.1' : state.ip}) 56(84) bytes of data.`,
        `64 bytes from ${target}: icmp_seq=1 ttl=64 time=0.32 ms`,
        `64 bytes from ${target}: icmp_seq=2 ttl=64 time=0.28 ms`,
        `--- ${target} ping statistics ---`,
        `2 packets transmitted, 2 received, 0% packet loss`,
      ].join('\n');
      return { state, output: [{ text: txt, kind: 'success' }], stdoutText: txt, exitCode: 0 };
    }

    case 'ssh': {
      let port = 22;
      let target = '';
      for (let i = 0; i < rest.length; i++) {
        if (rest[i] === '-p' && rest[i + 1]) {
          port = Number(rest[i + 1]);
          i++;
        } else if (!rest[i].startsWith('-')) {
          target = rest[i];
        }
      }
      if (!target) {
        return { state, output: [{ text: 'usage: ssh [-p port] user@host', kind: 'error' }], stdoutText: '', exitCode: 255 };
      }
      if (!state.services.ssh.active || !state.running.ssh) {
        const msg = `ssh: connect to host ${target} port ${port}: Connection refused`;
        return { state: { ...state, lastError: msg }, output: [{ text: msg, kind: 'error' }], stdoutText: '', exitCode: 255 };
      }
      const runningPort = state.running.ssh.port ?? 22;
      if (port !== runningPort) {
        const msg = `ssh: connect to host ${target} port ${port}: Connection refused (sshd aktif di port ${runningPort})`;
        return { state: { ...state, lastError: msg }, output: [{ text: msg, kind: 'error' }], stdoutText: '', exitCode: 255 };
      }
      const [userPart] = target.includes('@') ? target.split('@') : [state.user];
      const sshCfg = state.running.ssh.configs['/etc/ssh/sshd_config'] ?? '';
      if (userPart === 'root' && /\n\s*PermitRootLogin\s+no/i.test('\n' + sshCfg)) {
        const msg = `root@${target}: Permission denied (publickey,password). PermitRootLogin dinonaktifkan.`;
        return { state: { ...state, lastError: msg }, output: [{ text: msg, kind: 'error' }], stdoutText: '', exitCode: 255 };
      }
      const next = cloneState(state);
      next.marks.ssh_tested = `${userPart}:${port}`;
      const txt = `Welcome to Ubuntu 24.04 LTS (Vlinux SSH Verified on port ${port} as ${userPart})\nConnection test succeeded.`;
      return { state: next, output: [{ text: txt, kind: 'success' }], stdoutText: txt, exitCode: 0 };
    }

    case 'ftp': {
      const host = rest[0] ?? 'localhost';
      if (!state.services.vsftpd.active || !state.running.vsftpd) {
        const msg = `ftp: connect to address ${host}: Connection refused`;
        return { state: { ...state, lastError: msg }, output: [{ text: msg, kind: 'error' }], stdoutText: '', exitCode: 1 };
      }
      const next = cloneState(state);
      next.marks.ftp_tested = true;
      const txt = [
        `Connected to ${host}.`,
        `220 (vsFTPd 3.0.5) — Vlinux FTP Server`,
        `230 Login successful.`,
        `ftp> bye — 221 Goodbye.`,
      ].join('\n');
      return { state: next, output: [{ text: txt, kind: 'success' }], stdoutText: txt, exitCode: 0 };
    }

    case 'dhcpd': {
      if (rest.includes('-t')) {
        const res = validateDhcpConfig(state);
        if (!res.ok) {
          return {
            state: { ...state, lastError: res.error ?? 'dhcpd syntax error' },
            output: [{ text: `Configuration file errors encountered:\n${res.error}`, kind: 'error' }],
            stdoutText: '',
            exitCode: 1,
          };
        }
        const next = cloneState(state);
        next.marks.dhcpd_checked = true;
        return { state: next, output: [{ text: 'Internet Systems Consortium DHCP Server — Syntax check OK.', kind: 'success' }], stdoutText: 'Syntax OK', exitCode: 0 };
      }
      return { state, output: [{ text: 'Gunakan `sudo dhcpd -t` untuk menguji sintaks /etc/dhcp/dhcpd.conf.', kind: 'info' }], stdoutText: '', exitCode: 0 };
    }

    case 'named-checkconf': {
      const res = checkNamedConf(state);
      if (!res.ok) {
        return {
          state: { ...state, lastError: res.error ?? 'named-checkconf error' },
          output: [{ text: res.error ?? 'named-checkconf failed', kind: 'error' }],
          stdoutText: '',
          exitCode: 1,
        };
      }
      const next = cloneState(state);
      next.marks.named_checkconf = true;
      return { state: next, output: [{ text: 'named-checkconf: konfigurasi valid (0 error).', kind: 'success' }], stdoutText: 'OK', exitCode: 0 };
    }

    case 'named-checkzone': {
      const zoneName = rest[0];
      const zoneFile = rest[1] ? resolvePath(state.cwd, rest[1], state.user) : '';
      if (!zoneName || !zoneFile) {
        return { state, output: [{ text: 'usage: named-checkzone <zone> <file>', kind: 'error' }], stdoutText: '', exitCode: 1 };
      }
      const res = checkNamedZone(state, zoneName, zoneFile);
      if (!res.ok) {
        return {
          state: { ...state, lastError: res.error ?? 'named-checkzone error' },
          output: [{ text: res.error ?? 'zone error', kind: 'error' }],
          stdoutText: '',
          exitCode: 1,
        };
      }
      const next = cloneState(state);
      next.marks.named_checkzone = zoneName;
      return { state: next, output: [{ text: `zone ${zoneName}/IN: loaded serial 2\nOK`, kind: 'success' }], stdoutText: 'OK', exitCode: 0 };
    }

    case 'nslookup':
    case 'dig': {
      const query = rest.find((a) => !a.startsWith('-') && !a.startsWith('@')) ?? 'www.smk.sch.id';
      if (!state.services.bind9.active || !state.running.bind9) {
        const msg = `;; connection timed out; no servers could be reached (bind9 belum active)`;
        return { state: { ...state, lastError: msg }, output: [{ text: msg, kind: 'error' }], stdoutText: '', exitCode: 1 };
      }
      const zoneFile = Object.entries(state.running.bind9.configs).find(([k]) => k.includes('db.'))?.[1] ?? '';
      const aMatch = zoneFile.match(/(?:www|@)\s+(?:IN\s+)?A\s+(\d+\.\d+\.\d+\.\d+)/);
      const resolvedIp = aMatch ? aMatch[1] : state.ip;
      const next = cloneState(state);
      next.marks.dns_tested = query;
      const txt =
        cmd === 'nslookup'
          ? `Server:\t\t127.0.0.1\nAddress:\t127.0.0.1#53\n\nName:\t${query}\nAddress: ${resolvedIp}`
          : `; <<>> DiG 9.18 <<>> ${query}\n;; ANSWER SECTION:\n${query}.\t\t604800\tIN\tA\t${resolvedIp}\n;; Query time: 1 msec`;
      return { state: next, output: [{ text: txt, kind: 'success' }], stdoutText: txt, exitCode: 0 };
    }

    case 'mail': {
      const recipient = rest.find((a) => !a.startsWith('-') && a.includes('@')) ?? rest[0];
      if (!recipient) {
        return { state, output: [{ text: 'Usage: mail <alamat@domain>', kind: 'error' }], stdoutText: '', exitCode: 1 };
      }
      if (!state.services.postfix.active) {
        const msg = `mail: cannot send message: Postfix SMTP service is not active`;
        return { state: { ...state, lastError: msg }, output: [{ text: msg, kind: 'error' }], stdoutText: '', exitCode: 1 };
      }
      const next = cloneState(state);
      next.mailQueue.push({ to: recipient, subject: 'Test Mail Vlinux', body: 'Uji pengiriman email berhasil.', timestamp: Date.now() });
      next.marks.mail_sent = recipient;
      return {
        state: next,
        output: [{ text: `[OK] Email uji coba dikirim ke ${recipient} via Postfix Maildir.`, kind: 'success' }],
        stdoutText: 'Mail queued',
        exitCode: 0,
      };
    }

    case 'a2ensite': {
      if (!isRoot) return { state, output: permDeniedOutput('a2ensite', '/etc/apache2/sites-enabled'), stdoutText: '', exitCode: 1 };
      const site = rest[0];
      if (!site) return { state, output: [{ text: 'Usage: sudo a2ensite <site.conf>', kind: 'error' }], stdoutText: '', exitCode: 1 };
      const fname = site.endsWith('.conf') ? site : `${site}.conf`;
      const avail = `/etc/apache2/sites-available/${fname}`;
      if (state.files[avail] === undefined) {
        const msg = `ERROR: Site ${fname} does not exist!`;
        return { state: { ...state, lastError: msg }, output: [{ text: msg, kind: 'error' }], stdoutText: '', exitCode: 1 };
      }
      const next = cloneState(state);
      next.dirs.add('/etc/apache2/sites-enabled');
      next.files[`/etc/apache2/sites-enabled/${fname}`] = `@link:${avail}`;
      return { state: next, output: [{ text: `Enabling site ${fname}.\nTo activate the new configuration, you need to run:\n  sudo systemctl reload apache2`, kind: 'success' }], stdoutText: 'Site enabled', exitCode: 0 };
    }

    case 'a2dissite': {
      if (!isRoot) return { state, output: permDeniedOutput('a2dissite', '/etc/apache2/sites-enabled'), stdoutText: '', exitCode: 1 };
      const site = rest[0];
      if (!site) return { state, output: [{ text: 'Usage: sudo a2dissite <site.conf>', kind: 'error' }], stdoutText: '', exitCode: 1 };
      const fname = site.endsWith('.conf') ? site : `${site}.conf`;
      const enabled = `/etc/apache2/sites-enabled/${fname}`;
      const next = cloneState(state);
      delete next.files[enabled];
      return { state: next, output: [{ text: `Site ${fname} disabled.`, kind: 'info' }], stdoutText: 'Site disabled', exitCode: 0 };
    }

    case 'apache2ctl': {
      const sub = rest[0] ?? 'configtest';
      if (sub === 'configtest' || sub === '-t') {
        const res = validateApacheConfig(state);
        if (!res.ok) {
          return { state: { ...state, lastError: res.error ?? 'apache syntax error' }, output: [{ text: res.error ?? 'Syntax error', kind: 'error' }], stdoutText: '', exitCode: 1 };
        }
        return { state, output: [{ text: 'Syntax OK', kind: 'success' }], stdoutText: 'Syntax OK', exitCode: 0 };
      }
      return { state, output: [{ text: 'Usage: sudo apache2ctl configtest', kind: 'info' }], stdoutText: '', exitCode: 0 };
    }

    case 'curl': {
      const url = rest.find((a) => !a.startsWith('-')) ?? 'http://localhost';
      if (!state.services.apache2.active || !state.running.apache2) {
        const msg = `curl: (7) Failed to connect to ${url} port 80: Connection refused`;
        return { state: { ...state, lastError: msg }, output: [{ text: msg, kind: 'error' }], stdoutText: '', exitCode: 7 };
      }
      const configs = state.running.apache2.configs;
      let docRoot = '/var/www/html';
      for (const [k, v] of Object.entries(configs)) {
        if (k.includes('sites-enabled') && (!url.includes('portal.smk.sch.id') || v.includes('portal.smk.sch.id'))) {
          const m = v.match(/DocumentRoot\s+([^\s]+)/i);
          if (m) docRoot = m[1].replace(/\/+$/, '');
        }
      }
      const html = readVirtualFile(state, `${docRoot}/index.html`) ?? '<html><body><h1>404 Not Found</h1></body></html>';
      const next = cloneState(state);
      next.marks.web_tested = url;
      return { state: next, output: [{ text: html, kind: 'success' }], stdoutText: html, exitCode: 0 };
    }

    case 'adduser':
    case 'useradd': {
      if (!isRoot) return { state, output: permDeniedOutput(cmd, '/etc/passwd'), stdoutText: '', exitCode: 1 };
      const uname = rest.find((a) => !a.startsWith('-'));
      if (!uname) return { state, output: [{ text: `Usage: sudo ${cmd} <username>`, kind: 'error' }], stdoutText: '', exitCode: 1 };
      const next = cloneState(state);
      next.users.add(uname);
      next.dirs.add(`/home/${uname}`);
      return {
        state: next,
        output: [{ text: `Adding user '${uname}' ...\nCreating home directory '/home/${uname}' ...\nDone.`, kind: 'success' }],
        stdoutText: `User ${uname} created`,
        exitCode: 0,
      };
    }

    case 'mysql_secure_installation': {
      if (!state.services.mariadb.active) {
        const msg = `ERROR 2002 (HY000): Can't connect to local server through socket '/run/mysqld/mysqld.sock' (mariadb belum berjalan)`;
        return { state: { ...state, lastError: msg }, output: [{ text: msg, kind: 'error' }], stdoutText: '', exitCode: 1 };
      }
      const next = cloneState(state);
      next.sql.secured = true;
      return {
        state: next,
        output: [
          {
            text: [
              'NOTE: RUNNING ALL PARTS OF THIS SCRIPT IS RECOMMENDED FOR ALL MariaDB SERVERS!',
              'Set root password? [Y/n] Y',
              'Remove anonymous users? [Y/n] Y ... Success!',
              'Disallow root login remotely? [Y/n] Y ... Success!',
              'Remove test database? [Y/n] Y ... Success!',
              'Reload privilege tables now? [Y/n] Y ... All done!',
            ].join('\n'),
            kind: 'success',
          },
        ],
        stdoutText: 'MariaDB secured',
        exitCode: 0,
      };
    }

    case 'mysql':
    case 'mariadb': {
      if (!state.pkgs.has('mariadb-server')) {
        return { state, output: [{ text: `${cmd}: command not found (instal paket mariadb-server terlebih dahulu)`, kind: 'error' }], stdoutText: '', exitCode: 127 };
      }
      if (!state.services.mariadb.active) {
        const msg = `ERROR 2002 (HY000): Can't connect to local MariaDB server through socket '/run/mysqld/mysqld.sock' (2)`;
        return { state: { ...state, lastError: msg }, output: [{ text: msg, kind: 'error' }], stdoutText: '', exitCode: 1 };
      }
      const next = cloneState(state);
      next.mode = 'sql';
      return {
        state: next,
        output: [
          {
            text: `Welcome to the MariaDB monitor. Commands end with ; or \\g.\nServer version: 10.11.8-MariaDB Vlinux\nKetik 'HELP;' untuk daftar SQL atau 'exit' untuk kembali ke shell.`,
            kind: 'success',
          },
        ],
        stdoutText: '',
        exitCode: 0,
      };
    }

    case 'tanya': {
      const question = rest.join(' ').trim();
      if (!question) {
        return { state, output: [{ text: 'Gunakan: tanya <pertanyaan kamu untuk AI Tutor>', kind: 'info' }], stdoutText: '', exitCode: 0 };
      }
      return {
        state,
        output: [{ text: `Mengirim pertanyaan ke AI Tutor: "${question}"`, kind: 'muted' }],
        stdoutText: '',
        exitCode: 0,
        askTutor: question,
      };
    }

    case 'hint': {
      return { state, output: [], stdoutText: '', exitCode: 0, requestHint: true };
    }

    case 'misi': {
      return { state, output: [{ text: 'Lihat panel Misi di sebelah kiri (atau tab Misi di mobile) untuk daftar tujuan level ini.', kind: 'info' }], stdoutText: '', exitCode: 0 };
    }

    case 'help': {
      const txt = [
        'Perintah yang tersedia di Vlinux:',
        '  File & Direktori : pwd, ls, cd, cat, head, tail, grep, echo, tee, touch, mkdir, cp, mv, rm, nano',
        '  Sistem & Paket   : sudo, apt update, apt install <paket>, systemctl <aksi> <layanan>, adduser',
        '  Jaringan & Uji   : ufw, ss, ip, ping, ssh, ftp, curl, nslookup, dig, mail',
        '  Validasi & Web   : dhcpd -t, named-checkconf, named-checkzone, a2ensite, a2dissite, apache2ctl',
        '  Database         : mysql_secure_installation, mysql',
        '  Utilitas & Tutor : tanya <pesan>, hint, misi, clear, history, whoami, hostname, df, free, exit',
      ].join('\n');
      return { state, output: [{ text: txt, kind: 'info' }], stdoutText: txt, exitCode: 0 };
    }

    default: {
      const msg = `${cmd}: command not found. Ketik 'help' untuk melihat daftar perintah.`;
      return { state: { ...state, lastError: msg }, output: [{ text: msg, kind: 'error' }], stdoutText: '', exitCode: 127 };
    }
  }
}

export function executeCommand(prevState: ServerState, rawInput: string): ExecResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { state: prevState, output: [], exitCode: 0 };
  }

  if (prevState.mode === 'sql') {
    const nextHist = [...prevState.history, trimmed].slice(-100);
    const sqlRes = executeSqlInput({ ...prevState, history: nextHist }, trimmed);
    return {
      state: sqlRes.state,
      output: sqlRes.output,
      exitCode: sqlRes.exitCode,
    };
  }

  let curState = cloneState(prevState);
  curState.history = [...curState.history, trimmed].slice(-100);

  const chains = parseShellChains(trimmed);
  const allOutput: OutputSegment[] = [];
  let lastExitCode = 0;
  let clearScreen = false;
  let openEditor: { path: string; content: string } | undefined;
  let requestHint = false;
  let askTutor: string | undefined;

  for (const chain of chains) {
    if (chain.connector === '&&' && lastExitCode !== 0) {
      continue;
    }

    let pipeInput: string | null = null;
    for (let idx = 0; idx < chain.pipeline.commands.length; idx++) {
      const part = chain.pipeline.commands[idx];
      const isLastInPipe = idx === chain.pipeline.commands.length - 1;
      const res = runSingleCommand(curState, part.args, pipeInput, false);
      curState = res.state;
      lastExitCode = res.exitCode;
      pipeInput = res.stdoutText;

      if (res.clearScreen) clearScreen = true;
      if (res.openEditor) openEditor = res.openEditor;
      if (res.requestHint) requestHint = true;
      if (res.askTutor) askTutor = res.askTutor;

      if (part.redirect) {
        const isSudoCmd = part.args[0] === 'sudo';
        const targetAbs = resolvePath(curState.cwd, part.redirect.target, curState.user);
        if (needSudo(curState, targetAbs, isSudoCmd)) {
          allOutput.push(...permDeniedOutput('bash', targetAbs));
          lastExitCode = 1;
        } else {
          curState.dirs = ensureParentDirs(curState.dirs, targetAbs);
          if (part.redirect.type === '>>' && curState.files[targetAbs]) {
            curState.files[targetAbs] = `${curState.files[targetAbs].replace(/\n$/, '')}\n${res.stdoutText}`;
          } else {
            curState.files[targetAbs] = res.stdoutText;
          }
        }
      } else if (isLastInPipe) {
        allOutput.push(...res.output);
      } else if (res.exitCode !== 0) {
        allOutput.push(...res.output);
        break;
      }
    }
  }

  return {
    state: curState,
    output: allOutput,
    clearScreen,
    openEditor,
    requestHint,
    askTutor,
    exitCode: lastExitCode,
  };
}
