export type ServiceName =
  | 'ssh'
  | 'vsftpd'
  | 'isc-dhcp-server'
  | 'bind9'
  | 'postfix'
  | 'dovecot'
  | 'apache2'
  | 'mariadb';

export type TopicKey =
  | 'sandbox'
  | 'ssh'
  | 'ftp'
  | 'dhcp'
  | 'dns'
  | 'mail'
  | 'web'
  | 'db';

export type TutorMode = 'belajar' | 'latihan' | 'ujian';

export interface ServiceState {
  active: boolean;
  enabled: boolean;
  failed: boolean;
  error: string;
}

export interface ServiceSnapshot {
  configs: Record<string, string>;
  startedAt: number;
  port?: number;
}

export interface SqlTable {
  columns: string[];
  rows: Record<string, string | number | null>[];
}

export interface SqlDatabase {
  tables: Record<string, SqlTable>;
}

export interface SqlUser {
  user: string;
  host: string;
  password?: string;
  grants: string[];
}

export interface SqlState {
  databases: Record<string, SqlDatabase>;
  currentDb: string | null;
  users: SqlUser[];
  secured: boolean;
  buffer: string;
}

export interface ServerState {
  ip: string;
  hostname: string;
  cwd: string;
  user: 'admin' | 'root';
  files: Record<string, string>;
  dirs: Set<string>;
  pkgs: Set<string>;
  aptUpdated: boolean;
  services: Record<ServiceName, ServiceState>;
  running: Partial<Record<ServiceName, ServiceSnapshot>>;
  users: Set<string>;
  ufw: {
    enabled: boolean;
    allow: Set<string>;
  };
  sql: SqlState;
  marks: Record<string, boolean | string>;
  history: string[];
  mode: 'sh' | 'sql';
  lastError: string;
  lastStatusOutput: string;
  mailQueue: { to: string; subject: string; body: string; timestamp: number }[];
}

export interface OutputSegment {
  text: string;
  kind: 'info' | 'success' | 'error' | 'warn' | 'muted' | 'command';
}

export interface EditorRequest {
  path: string;
  content: string;
}

export interface ExecResult {
  state: ServerState;
  output: OutputSegment[];
  clearScreen?: boolean;
  openEditor?: EditorRequest;
  requestHint?: boolean;
  askTutor?: string;
  exitCode: number;
}

export interface Objective {
  id: string;
  text: string;
  hints: [string, string];
  check: (s: ServerState) => boolean;
}

export interface LevelDef {
  id: number;
  key: TopicKey;
  name: string;
  subtitle: string;
  serviceLabel: string;
  color: string;
  ip: string;
  story: string;
  objectives: Objective[];
  tutorContext: {
    files: string[];
    concepts: string[];
  };
}

export interface LevelScore {
  best: number;
  stars: 0 | 1 | 2 | 3;
  completedAt?: number;
}

export interface AppSettings {
  sound: boolean;
  teacherMode: boolean;
  tutorMode: TutorMode;
  theme: 'dark' | 'light';
  fontSize: number;
}

export interface SaveData {
  schema: 1;
  scores: Record<number, LevelScore>;
  settings: AppSettings;
}

export interface TerminalEntry {
  id: string;
  prompt: string;
  command: string;
  segments: OutputSegment[];
  isError: boolean;
  timestamp: number;
}

export interface TutorMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  level?: 1 | 2 | 3;
  suggestedCommand?: string;
  relatedObjective?: number;
  isFallback?: boolean;
  timestamp: number;
}

export interface TutorContextPayload {
  levelName: string;
  levelStory: string;
  objectives: { index: number; text: string; done: boolean }[];
  currentObjectiveIndex: number;
  recentCommands: { cmd: string; output: string; isError: boolean }[];
  lastError: string;
  lastStatusOutput: string;
  relevantFiles: Record<string, string>;
  supportedCommands: string[];
  hintsUsed: number;
  concepts: string[];
  serverSnapshot: {
    user: string;
    cwd: string;
    pkgs: string[];
    activeServices: string[];
    ufwEnabled: boolean;
    ufwAllow: string[];
  };
}

export interface TutorRequest {
  mode: TutorMode;
  level: number;
  objectiveIndex: number;
  explainOnly?: boolean;
  context: TutorContextPayload;
  messages: { role: 'user' | 'model'; text: string }[];
}

export interface TutorReply {
  reply: string;
  level: 1 | 2 | 3;
  suggestedCommand?: string;
  relatedObjective?: number;
}

export interface QuizQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}
