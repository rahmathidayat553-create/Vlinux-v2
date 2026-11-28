import type { LevelDef } from '../engine/types';
import { level01Ssh } from './01-ssh';
import { level02Ftp } from './02-ftp';
import { level03Dhcp } from './03-dhcp';
import { level04Dns } from './04-dns';
import { level05Mail } from './05-mail';
import { level06Web } from './06-web';
import { level07Db } from './07-db';

export const SANDBOX_LEVEL: LevelDef = {
  id: 0,
  key: 'sandbox',
  name: 'Mode Bebas (Sandbox)',
  subtitle: 'Eksplorasi Penuh · Tanpa Batas Misi',
  serviceLabel: 'Sandbox',
  color: 'slate',
  ip: '192.168.10.99',
  story:
    'Lingkungan bebas untuk bereksperimen dengan seluruh perintah Linux, manajemen paket apt, konfigurasi layanan jaringan, firewall ufw, dan konsol MariaDB tanpa penilaian misi.',
  objectives: [],
  tutorContext: {
    files: [],
    concepts: ['Linux CLI', 'Systemd', 'Networking', 'SQL'],
  },
};

export const LEVELS: LevelDef[] = [
  level01Ssh,
  level02Ftp,
  level03Dhcp,
  level04Dns,
  level05Mail,
  level06Web,
  level07Db,
];

export function getLevelById(id: number): LevelDef {
  if (id === 0) return SANDBOX_LEVEL;
  return LEVELS.find((l) => l.id === id) ?? LEVELS[0];
}
