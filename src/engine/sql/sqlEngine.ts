import type { OutputSegment, ServerState, SqlState } from '../types';

function formatTable(headers: string[], rows: (string | number | null)[][]): string {
  const widths = headers.map((h, i) =>
    Math.max(h.length, ...rows.map((r) => String(r[i] ?? 'NULL').length)),
  );
  const sep = '+' + widths.map((w) => '-'.repeat(w + 2)).join('+') + '+';
  const rowStr = (vals: (string | number | null)[]) =>
    '| ' + vals.map((v, i) => String(v ?? 'NULL').padEnd(widths[i])).join(' | ') + ' |';
  return [sep, rowStr(headers), sep, ...rows.map(rowStr), sep].join('\n');
}

function splitValues(raw: string): (string | number | null)[] {
  const out: (string | number | null)[] = [];
  let cur = '';
  let quote: string | null = null;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (quote) {
      if (ch === quote) {
        quote = null;
      } else {
        cur += ch;
      }
    } else if (ch === '\'' || ch === '"') {
      quote = ch;
    } else if (ch === ',') {
      out.push(parseLiteral(cur.trim()));
      cur = '';
    } else {
      cur += ch;
    }
  }
  if (cur.trim() !== '') out.push(parseLiteral(cur.trim()));
  return out;
}

function parseLiteral(token: string): string | number | null {
  if (/^null$/i.test(token)) return null;
  if (/^-?\d+(\.\d+)?$/.test(token)) return Number(token);
  return token.replace(/^['"]|['"]$/g, '');
}

function executeSingleSql(sql: SqlState, stmt: string): { sql: SqlState; output: OutputSegment[]; exitCode: number } {
  const clean = stmt.trim().replace(/;+$/, '').trim();
  if (!clean) return { sql, output: [], exitCode: 0 };

  const upper = clean.toUpperCase();

  // SHOW DATABASES
  if (/^SHOW\s+DATABASES$/i.test(clean)) {
    const dbs = Object.keys(sql.databases).map((d) => [d]);
    return {
      sql,
      output: [
        { text: formatTable(['Database'], dbs), kind: 'info' },
        { text: `${dbs.length} rows in set (0.001 sec)`, kind: 'muted' },
      ],
      exitCode: 0,
    };
  }

  // SHOW TABLES
  if (/^SHOW\s+TABLES$/i.test(clean)) {
    if (!sql.currentDb) {
      return {
        sql,
        output: [{ text: 'ERROR 1046 (3D000): No database selected', kind: 'error' }],
        exitCode: 1,
      };
    }
    const db = sql.databases[sql.currentDb];
    const tables = Object.keys(db.tables).map((t) => [t]);
    if (tables.length === 0) {
      return {
        sql,
        output: [{ text: 'Empty set (0.001 sec)', kind: 'muted' }],
        exitCode: 0,
      };
    }
    return {
      sql,
      output: [
        { text: formatTable([`Tables_in_${sql.currentDb}`], tables), kind: 'info' },
        { text: `${tables.length} rows in set (0.001 sec)`, kind: 'muted' },
      ],
      exitCode: 0,
    };
  }

  // SHOW GRANTS
  const showGrantsMatch = clean.match(/^SHOW\s+GRANTS(?:\s+FOR\s+['"]?([^'"@]+)['"]?(?:@['"]?([^'"]+)['"]?)?)?$/i);
  if (showGrantsMatch) {
    const targetUser = showGrantsMatch[1] ?? 'root';
    const targetHost = showGrantsMatch[2] ?? 'localhost';
    const found = sql.users.find((u) => u.user === targetUser && u.host === targetHost);
    if (!found) {
      return {
        sql,
        output: [{ text: `ERROR 1141 (42000): There is no such grant defined for user '${targetUser}' on host '${targetHost}'`, kind: 'error' }],
        exitCode: 1,
      };
    }
    const rows = (found.grants.length > 0 ? found.grants : [`GRANT USAGE ON *.* TO '${found.user}'@'${found.host}'`]).map((g) => [g]);
    return {
      sql,
      output: [{ text: formatTable([`Grants for ${found.user}@${found.host}`], rows), kind: 'info' }],
      exitCode: 0,
    };
  }

  // USE <db>
  const useMatch = clean.match(/^USE\s+`?([a-zA-Z0-9_]+)`?$/i);
  if (useMatch) {
    const dbName = useMatch[1];
    if (!sql.databases[dbName]) {
      return {
        sql,
        output: [{ text: `ERROR 1049 (42000): Unknown database '${dbName}'`, kind: 'error' }],
        exitCode: 1,
      };
    }
    return {
      sql: { ...sql, currentDb: dbName },
      output: [{ text: 'Database changed', kind: 'success' }],
      exitCode: 0,
    };
  }

  // CREATE DATABASE
  const createDbMatch = clean.match(/^CREATE\s+DATABASE\s+(?:IF\s+NOT\s+EXISTS\s+)?`?([a-zA-Z0-9_]+)`?$/i);
  if (createDbMatch) {
    const dbName = createDbMatch[1];
    const ifNotExists = /IF\s+NOT\s+EXISTS/i.test(clean);
    if (sql.databases[dbName]) {
      if (ifNotExists) {
        return { sql, output: [{ text: 'Query OK, 0 rows affected (0.001 sec)', kind: 'info' }], exitCode: 0 };
      }
      return {
        sql,
        output: [{ text: `ERROR 1007 (HY000): Can't create database '${dbName}'; database exists`, kind: 'error' }],
        exitCode: 1,
      };
    }
    return {
      sql: {
        ...sql,
        databases: { ...sql.databases, [dbName]: { tables: {} } },
      },
      output: [{ text: 'Query OK, 1 row affected (0.002 sec)', kind: 'success' }],
      exitCode: 0,
    };
  }

  // DROP DATABASE
  const dropDbMatch = clean.match(/^DROP\s+DATABASE\s+(?:IF\s+EXISTS\s+)?`?([a-zA-Z0-9_]+)`?$/i);
  if (dropDbMatch) {
    const dbName = dropDbMatch[1];
    if (!sql.databases[dbName]) {
      return {
        sql,
        output: [{ text: `ERROR 1008 (HY000): Can't drop database '${dbName}'; database doesn't exist`, kind: 'error' }],
        exitCode: 1,
      };
    }
    const nextDbs = { ...sql.databases };
    delete nextDbs[dbName];
    return {
      sql: {
        ...sql,
        databases: nextDbs,
        currentDb: sql.currentDb === dbName ? null : sql.currentDb,
      },
      output: [{ text: 'Query OK, 0 rows affected (0.002 sec)', kind: 'success' }],
      exitCode: 0,
    };
  }

  // CREATE USER
  const createUserMatch = clean.match(
    /^CREATE\s+USER\s+(?:IF\s+NOT\s+EXISTS\s+)?['"]?([a-zA-Z0-9_]+)['"]?(?:@['"]?([^'"\s]+)['"]?)?(?:\s+IDENTIFIED\s+BY\s+['"]([^'"]*)['"])?$/i,
  );
  if (createUserMatch) {
    const user = createUserMatch[1];
    const host = createUserMatch[2] ?? 'localhost';
    const password = createUserMatch[3] ?? '';
    if (sql.users.some((u) => u.user === user && u.host === host)) {
      return {
        sql,
        output: [{ text: `ERROR 1396 (HY000): Operation CREATE USER failed for '${user}'@'${host}'`, kind: 'error' }],
        exitCode: 1,
      };
    }
    return {
      sql: {
        ...sql,
        users: [...sql.users, { user, host, password, grants: [] }],
      },
      output: [{ text: 'Query OK, 0 rows affected (0.002 sec)', kind: 'success' }],
      exitCode: 0,
    };
  }

  // GRANT
  const grantMatch = clean.match(
    /^GRANT\s+(.+?)\s+ON\s+([^\s]+)\s+TO\s+['"]?([a-zA-Z0-9_]+)['"]?(?:@['"]?([^'"\s]+)['"]?)?(?:\s+IDENTIFIED\s+BY\s+['"]([^'"]*)['"])?$/i,
  );
  if (grantMatch) {
    const priv = grantMatch[1].trim().toUpperCase();
    const target = grantMatch[2].trim();
    const user = grantMatch[3];
    const host = grantMatch[4] ?? 'localhost';
    const password = grantMatch[5];

    const idx = sql.users.findIndex((u) => u.user === user && u.host === host);
    const nextUsers = [...sql.users];
    const grantLine = `GRANT ${priv} ON ${target} TO '${user}'@'${host}'`;
    if (idx === -1) {
      nextUsers.push({ user, host, password, grants: [grantLine] });
    } else {
      nextUsers[idx] = {
        ...nextUsers[idx],
        grants: [...nextUsers[idx].grants, grantLine],
      };
    }
    return {
      sql: { ...sql, users: nextUsers },
      output: [{ text: 'Query OK, 0 rows affected (0.001 sec)', kind: 'success' }],
      exitCode: 0,
    };
  }

  // FLUSH PRIVILEGES
  if (/^FLUSH\s+PRIVILEGES$/i.test(clean)) {
    return {
      sql,
      output: [{ text: 'Query OK, 0 rows affected (0.001 sec)', kind: 'success' }],
      exitCode: 0,
    };
  }

  // CREATE TABLE
  const createTableMatch = clean.match(
    /^CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?`?([a-zA-Z0-9_]+)`?\s*\(([\s\S]+)\)$/i,
  );
  if (createTableMatch) {
    if (!sql.currentDb) {
      return {
        sql,
        output: [{ text: 'ERROR 1046 (3D000): No database selected', kind: 'error' }],
        exitCode: 1,
      };
    }
    const tableName = createTableMatch[1];
    const colsRaw = createTableMatch[2]
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s && !/^PRIMARY\s+KEY/i.test(s));
    const columns = colsRaw.map((c) => c.split(/\s+/)[0].replace(/`/g, ''));
    if (columns.length === 0) {
      return {
        sql,
        output: [{ text: 'ERROR 1064 (42000): You have an error in your SQL syntax near CREATE TABLE', kind: 'error' }],
        exitCode: 1,
      };
    }
    const db = sql.databases[sql.currentDb];
    if (db.tables[tableName]) {
      return {
        sql,
        output: [{ text: `ERROR 1050 (42S01): Table '${tableName}' already exists`, kind: 'error' }],
        exitCode: 1,
      };
    }
    return {
      sql: {
        ...sql,
        databases: {
          ...sql.databases,
          [sql.currentDb]: {
            tables: {
              ...db.tables,
              [tableName]: { columns, rows: [] },
            },
          },
        },
      },
      output: [{ text: 'Query OK, 0 rows affected (0.004 sec)', kind: 'success' }],
      exitCode: 0,
    };
  }

  // DESCRIBE / DESC
  const descMatch = clean.match(/^(?:DESCRIBE|DESC)\s+`?([a-zA-Z0-9_]+)`?$/i);
  if (descMatch) {
    if (!sql.currentDb) {
      return { sql, output: [{ text: 'ERROR 1046 (3D000): No database selected', kind: 'error' }], exitCode: 1 };
    }
    const tbl = sql.databases[sql.currentDb].tables[descMatch[1]];
    if (!tbl) {
      return {
        sql,
        output: [{ text: `ERROR 1146 (42S02): Table '${sql.currentDb}.${descMatch[1]}' doesn't exist`, kind: 'error' }],
        exitCode: 1,
      };
    }
    return {
      sql,
      output: [{ text: formatTable(['Field', 'Type'], tbl.columns.map((c) => [c, 'varchar/int'])), kind: 'info' }],
      exitCode: 0,
    };
  }

  // INSERT INTO
  const insertMatch = clean.match(
    /^INSERT\s+INTO\s+`?([a-zA-Z0-9_]+)`?\s*(?:\(([^)]+)\))?\s*VALUES\s*\(([^)]+)\)$/i,
  );
  if (insertMatch) {
    if (!sql.currentDb) {
      return { sql, output: [{ text: 'ERROR 1046 (3D000): No database selected', kind: 'error' }], exitCode: 1 };
    }
    const tableName = insertMatch[1];
    const db = sql.databases[sql.currentDb];
    const tbl = db.tables[tableName];
    if (!tbl) {
      return {
        sql,
        output: [{ text: `ERROR 1146 (42S02): Table '${sql.currentDb}.${tableName}' doesn't exist`, kind: 'error' }],
        exitCode: 1,
      };
    }
    const targetCols = insertMatch[2]
      ? insertMatch[2].split(',').map((c) => c.trim().replace(/`/g, ''))
      : tbl.columns;
    const vals = splitValues(insertMatch[3]);
    if (targetCols.length !== vals.length) {
      return {
        sql,
        output: [{ text: 'ERROR 1136 (21S01): Column count doesn\'t match value count at row 1', kind: 'error' }],
        exitCode: 1,
      };
    }
    const row: Record<string, string | number | null> = {};
    tbl.columns.forEach((col, i) => {
      const idx = targetCols.indexOf(col);
      if (idx !== -1) {
        row[col] = vals[idx];
      } else if (col.toLowerCase() === 'id') {
        row[col] = tbl.rows.length + 1;
      } else {
        row[col] = null;
      }
    });
    const nextTbl = { ...tbl, rows: [...tbl.rows, row] };
    return {
      sql: {
        ...sql,
        databases: {
          ...sql.databases,
          [sql.currentDb]: { tables: { ...db.tables, [tableName]: nextTbl } },
        },
      },
      output: [{ text: 'Query OK, 1 row affected (0.002 sec)', kind: 'success' }],
      exitCode: 0,
    };
  }

  // SELECT
  const selectMatch = clean.match(
    /^SELECT\s+(.+?)\s+FROM\s+`?([a-zA-Z0-9_]+)`?(?:\s+WHERE\s+(.+?))?(?:\s+LIMIT\s+(\d+))?$/i,
  );
  if (selectMatch) {
    if (!sql.currentDb) {
      return { sql, output: [{ text: 'ERROR 1046 (3D000): No database selected', kind: 'error' }], exitCode: 1 };
    }
    const projRaw = selectMatch[1].trim();
    const tableName = selectMatch[2];
    const whereRaw = selectMatch[3]?.trim();
    const limit = selectMatch[4] ? Number(selectMatch[4]) : undefined;

    const tbl = sql.databases[sql.currentDb].tables[tableName];
    if (!tbl) {
      return {
        sql,
        output: [{ text: `ERROR 1146 (42S02): Table '${sql.currentDb}.${tableName}' doesn't exist`, kind: 'error' }],
        exitCode: 1,
      };
    }

    let rows = tbl.rows;
    if (whereRaw) {
      const eqMatch = whereRaw.match(/^`?([a-zA-Z0-9_]+)`?\s*=\s*(.+)$/);
      if (!eqMatch) {
        return {
          sql,
          output: [{ text: `ERROR 1064 (42000): You have an error in your SQL syntax near '${whereRaw}'`, kind: 'error' }],
          exitCode: 1,
        };
      }
      const wCol = eqMatch[1];
      const wVal = parseLiteral(eqMatch[2].trim());
      rows = rows.filter((r) => String(r[wCol] ?? '') === String(wVal ?? ''));
    }

    if (limit !== undefined) {
      rows = rows.slice(0, limit);
    }

    if (/^COUNT\(\*\)$/i.test(projRaw)) {
      return {
        sql,
        output: [
          { text: formatTable(['COUNT(*)'], [[rows.length]]), kind: 'info' },
          { text: '1 row in set (0.001 sec)', kind: 'muted' },
        ],
        exitCode: 0,
      };
    }

    const cols =
      projRaw === '*'
        ? tbl.columns
        : projRaw.split(',').map((c) => c.trim().replace(/`/g, ''));

    if (rows.length === 0) {
      return {
        sql,
        output: [{ text: 'Empty set (0.001 sec)', kind: 'muted' }],
        exitCode: 0,
      };
    }

    return {
      sql,
      output: [
        {
          text: formatTable(
            cols,
            rows.map((r) => cols.map((c) => r[c] ?? null)),
          ),
          kind: 'info',
        },
        { text: `${rows.length} row(s) in set (0.001 sec)`, kind: 'muted' },
      ],
      exitCode: 0,
    };
  }

  if (upper === 'HELP' || upper === '\\H') {
    return {
      sql,
      output: [
        {
          text: [
            'Perintah SQL yang didukung:',
            '  SHOW DATABASES; / SHOW TABLES; / SHOW GRANTS FOR \'user\'@\'localhost\';',
            '  CREATE DATABASE <nama>; / USE <nama>;',
            '  CREATE USER \'user\'@\'localhost\' IDENTIFIED BY \'sandi\';',
            '  GRANT ALL PRIVILEGES ON db.* TO \'user\'@\'localhost\'; / FLUSH PRIVILEGES;',
            '  CREATE TABLE <tbl> (id INT, nama VARCHAR(50));',
            '  INSERT INTO <tbl> (kolom) VALUES (\'nilai\');',
            '  SELECT * FROM <tbl> [WHERE kolom=\'nilai\'] [LIMIT n];',
            '  exit  (keluar ke shell Linux)',
          ].join('\n'),
          kind: 'info',
        },
      ],
      exitCode: 0,
    };
  }

  return {
    sql,
    output: [
      {
        text: `ERROR 1064 (42000): You have an error in your SQL syntax; check the manual that corresponds to your MariaDB server version for the right syntax to use near '${clean}'`,
        kind: 'error',
      },
    ],
    exitCode: 1,
  };
}

export function executeSqlInput(
  state: ServerState,
  rawInput: string,
): { state: ServerState; output: OutputSegment[]; exitCode: number } {
  const trimmed = rawInput.trim();
  if (/^(exit|quit|\\q);?$/i.test(trimmed)) {
    return {
      state: { ...state, mode: 'sh', sql: { ...state.sql, buffer: '' } },
      output: [{ text: 'Bye', kind: 'muted' }],
      exitCode: 0,
    };
  }

  const combined = state.sql.buffer ? `${state.sql.buffer} ${trimmed}` : trimmed;
  if (!combined) {
    return { state, output: [], exitCode: 0 };
  }

  if (!combined.includes(';')) {
    return {
      state: { ...state, sql: { ...state.sql, buffer: combined } },
      output: [],
      exitCode: 0,
    };
  }

  const parts = combined.split(';');
  const trailing = parts.pop()?.trim() ?? '';
  let curSql: SqlState = { ...state.sql, buffer: trailing };
  const allOutput: OutputSegment[] = [];
  let lastCode = 0;

  for (const part of parts) {
    if (!part.trim()) continue;
    const res = executeSingleSql(curSql, part);
    curSql = res.sql;
    allOutput.push(...res.output);
    lastCode = res.exitCode;
  }

  const lastErr = allOutput.find((o) => o.kind === 'error')?.text ?? state.lastError;
  return {
    state: {
      ...state,
      sql: curSql,
      marks: {
        ...state.marks,
        sql_ran: true,
      },
      lastError: lastErr,
    },
    output: allOutput,
    exitCode: lastCode,
  };
}
