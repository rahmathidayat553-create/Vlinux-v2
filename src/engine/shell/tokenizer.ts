export interface Redirection {
  type: '>' | '>>';
  target: string;
}

export interface ParsedCommand {
  args: string[];
  redirect?: Redirection;
}

export interface Pipeline {
  commands: ParsedCommand[];
}

export interface ChainItem {
  connector: 'start' | '&&' | ';';
  pipeline: Pipeline;
}

export function tokenizeRaw(input: string): { type: 'word' | 'op'; value: string }[] {
  const tokens: { type: 'word' | 'op'; value: string }[] = [];
  let i = 0;
  const len = input.length;

  while (i < len) {
    while (i < len && /\s/.test(input[i])) i++;
    if (i >= len) break;

    if (input.startsWith('&&', i)) {
      tokens.push({ type: 'op', value: '&&' });
      i += 2;
      continue;
    }
    if (input.startsWith('>>', i)) {
      tokens.push({ type: 'op', value: '>>' });
      i += 2;
      continue;
    }
    if (input[i] === '|' || input[i] === ';' || input[i] === '>') {
      tokens.push({ type: 'op', value: input[i] });
      i++;
      continue;
    }

    let word = '';
    let quote: string | null = null;
    while (i < len) {
      const ch = input[i];
      if (quote) {
        if (ch === '\\' && quote === '"' && i + 1 < len) {
          word += input[i + 1];
          i += 2;
          continue;
        }
        if (ch === quote) {
          quote = null;
          i++;
          continue;
        }
        word += ch;
        i++;
      } else {
        if (/\s/.test(ch)) break;
        if (ch === '|' || ch === ';' || ch === '>' || input.startsWith('&&', i)) break;
        if (ch === '\\' && i + 1 < len) {
          word += input[i + 1];
          i += 2;
          continue;
        }
        if (ch === '\'' || ch === '"') {
          quote = ch;
          i++;
          continue;
        }
        word += ch;
        i++;
      }
    }
    tokens.push({ type: 'word', value: word });
  }

  return tokens;
}

export function parseShellChains(input: string): ChainItem[] {
  const tokens = tokenizeRaw(input);
  const chains: ChainItem[] = [];
  let connector: 'start' | '&&' | ';' = 'start';
  let currentPipeline: ParsedCommand[] = [];
  let currentArgs: string[] = [];
  let currentRedirect: Redirection | undefined;

  const flushCommand = () => {
    if (currentArgs.length > 0 || currentRedirect) {
      currentPipeline.push({ args: currentArgs, redirect: currentRedirect });
    }
    currentArgs = [];
    currentRedirect = undefined;
  };

  const flushPipeline = (nextConnector: '&&' | ';' | 'end') => {
    flushCommand();
    if (currentPipeline.length > 0) {
      chains.push({ connector, pipeline: { commands: currentPipeline } });
    }
    currentPipeline = [];
    if (nextConnector !== 'end') connector = nextConnector;
  };

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if (tok.type === 'op') {
      if (tok.value === '&&' || tok.value === ';') {
        flushPipeline(tok.value);
      } else if (tok.value === '|') {
        flushCommand();
      } else if (tok.value === '>' || tok.value === '>>') {
        const nextTok = tokens[i + 1];
        if (nextTok && nextTok.type === 'word') {
          currentRedirect = { type: tok.value, target: nextTok.value };
          i++;
        }
      }
    } else {
      currentArgs.push(tok.value);
    }
  }
  flushPipeline('end');
  return chains;
}
