import type { OutputSegment, ServerState, ServiceName } from './types';
import { validateServiceConfig } from './validators';

export const SERVICE_ALIASES: Record<string, ServiceName> = {
  ssh: 'ssh',
  sshd: 'ssh',
  'ssh.service': 'ssh',
  vsftpd: 'vsftpd',
  'vsftpd.service': 'vsftpd',
  'isc-dhcp-server': 'isc-dhcp-server',
  dhcpd: 'isc-dhcp-server',
  'isc-dhcp-server.service': 'isc-dhcp-server',
  bind9: 'bind9',
  named: 'bind9',
  'bind9.service': 'bind9',
  postfix: 'postfix',
  'postfix.service': 'postfix',
  dovecot: 'dovecot',
  'dovecot-imapd': 'dovecot',
  'dovecot.service': 'dovecot',
  apache2: 'apache2',
  httpd: 'apache2',
  'apache2.service': 'apache2',
  mariadb: 'mariadb',
  mysql: 'mariadb',
  mysqld: 'mariadb',
  'mariadb.service': 'mariadb',
};

const SERVICE_REQUIRED_PKG: Record<ServiceName, string> = {
  ssh: 'openssh-server',
  vsftpd: 'vsftpd',
  'isc-dhcp-server': 'isc-dhcp-server',
  bind9: 'bind9',
  postfix: 'postfix',
  dovecot: 'dovecot-imapd',
  apache2: 'apache2',
  mariadb: 'mariadb-server',
};

export function resolveServiceName(input: string): ServiceName | null {
  return SERVICE_ALIASES[input.trim().toLowerCase()] ?? null;
}

export function formatServiceStatus(state: ServerState, service: ServiceName): string {
  const svc = state.services[service];
  const stateLabel = svc.active
    ? 'active (running)'
    : svc.failed
      ? 'failed (Result: exit-code)'
      : 'inactive (dead)';
  const enabledLabel = svc.enabled ? 'enabled' : 'disabled';
  const lines = [
    `● ${service}.service - ${service} daemon`,
    `     Loaded: loaded (/lib/systemd/system/${service}.service; ${enabledLabel})`,
    `     Active: ${stateLabel}`,
  ];
  if (svc.failed && svc.error) {
    lines.push(`   Main PID: 0 (code=exited, status=1/FAILURE)`);
    lines.push(`      Error: ${svc.error}`);
  } else if (svc.active) {
    const snap = state.running[service];
    lines.push(`   Main PID: ${1200 + service.length * 37} (${service})`);
    if (snap?.port) {
      lines.push(`     Listen: *:${snap.port}`);
    }
  }
  return lines.join('\n');
}

export function runSystemctl(
  state: ServerState,
  action: string,
  unitArg?: string,
): { state: ServerState; output: OutputSegment[]; exitCode: number } {
  if (!unitArg) {
    return {
      state,
      output: [{ text: `Usage: systemctl <start|stop|restart|reload|enable|disable|status|is-active> <service>`, kind: 'error' }],
      exitCode: 1,
    };
  }

  const service = resolveServiceName(unitArg);
  if (!service) {
    return {
      state,
      output: [{ text: `Unit ${unitArg}.service could not be found.`, kind: 'error' }],
      exitCode: 4,
    };
  }

  const reqPkg = SERVICE_REQUIRED_PKG[service];
  if (!state.pkgs.has(reqPkg)) {
    const msg = `Unit ${service}.service could not be found. (Paket '${reqPkg}' belum terinstal — gunakan 'sudo apt install ${reqPkg}')`;
    return {
      state: { ...state, lastError: msg },
      output: [{ text: msg, kind: 'error' }],
      exitCode: 4,
    };
  }

  const curSvc = state.services[service];
  const nextServices = { ...state.services };
  const nextRunning = { ...state.running };

  switch (action) {
    case 'start':
    case 'restart':
    case 'reload': {
      const validation = validateServiceConfig(state, service);
      if (!validation.ok) {
        const errText = validation.error ?? 'Configuration validation failed.';
        nextServices[service] = {
          ...curSvc,
          active: false,
          failed: true,
          error: errText,
        };
        delete nextRunning[service];
        const nextState: ServerState = {
          ...state,
          services: nextServices,
          running: nextRunning,
          lastError: errText,
        };
        const statusOut = formatServiceStatus(nextState, service);
        nextState.lastStatusOutput = statusOut;
        return {
          state: nextState,
          output: [
            {
              text: `Job for ${service}.service failed because the control process exited with error code.`,
              kind: 'error',
            },
            { text: `Detail error: ${errText}`, kind: 'error' },
            { text: `Jalankan "systemctl status ${service}" untuk detail lengkap.`, kind: 'muted' },
          ],
          exitCode: 1,
        };
      }

      nextServices[service] = {
        ...curSvc,
        active: true,
        failed: false,
        error: '',
      };
      nextRunning[service] = {
        configs: validation.configs,
        startedAt: Date.now(),
        port: validation.port,
      };
      const nextState: ServerState = {
        ...state,
        services: nextServices,
        running: nextRunning,
      };
      nextState.lastStatusOutput = formatServiceStatus(nextState, service);
      return {
        state: nextState,
        output: [{ text: `[OK] Layanan ${service}.service berhasil dijalankan (${action}).`, kind: 'success' }],
        exitCode: 0,
      };
    }

    case 'stop': {
      nextServices[service] = { ...curSvc, active: false, failed: false, error: '' };
      delete nextRunning[service];
      return {
        state: { ...state, services: nextServices, running: nextRunning },
        output: [{ text: `Layanan ${service}.service dihentikan.`, kind: 'info' }],
        exitCode: 0,
      };
    }

    case 'enable': {
      nextServices[service] = { ...curSvc, enabled: true };
      return {
        state: { ...state, services: nextServices },
        output: [
          {
            text: `Created symlink /etc/systemd/system/multi-user.target.wants/${service}.service → /lib/systemd/system/${service}.service.`,
            kind: 'success',
          },
        ],
        exitCode: 0,
      };
    }

    case 'disable': {
      nextServices[service] = { ...curSvc, enabled: false };
      return {
        state: { ...state, services: nextServices },
        output: [{ text: `Removed "/etc/systemd/system/multi-user.target.wants/${service}.service".`, kind: 'info' }],
        exitCode: 0,
      };
    }

    case 'status': {
      const statusText = formatServiceStatus(state, service);
      return {
        state: { ...state, lastStatusOutput: statusText },
        output: [
          {
            text: statusText,
            kind: curSvc.failed ? 'error' : curSvc.active ? 'success' : 'warn',
          },
        ],
        exitCode: curSvc.active ? 0 : 3,
      };
    }

    case 'is-active': {
      const text = curSvc.active ? 'active' : curSvc.failed ? 'failed' : 'inactive';
      return {
        state,
        output: [{ text, kind: curSvc.active ? 'success' : 'error' }],
        exitCode: curSvc.active ? 0 : 3,
      };
    }

    default:
      return {
        state,
        output: [{ text: `Unknown command verb '${action}'.`, kind: 'error' }],
        exitCode: 1,
      };
  }
}
