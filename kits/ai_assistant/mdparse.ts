// AI assistant kit: a small Markdown parser for answers (no markdown package is available in the app runtime).
// Pure logic, unit tested; Markdown.tsx draws the result. Handles what chat models write: headings, paragraphs,
// bullet and numbered lists (one nesting level), code blocks (also while still open), quotes, rules, simple tables,
// and inline bold, italic, strikethrough, code and links. Anything else stays plain text.

export type Inline =
  | { t: 'text'; v: string }
  | { t: 'bold'; c: Inline[] }
  | { t: 'italic'; c: Inline[] }
  | { t: 'strike'; c: Inline[] }
  | { t: 'code'; v: string }
  | { t: 'link'; href: string; c: Inline[] };

export interface ListItem {
  c: Inline[];
  /** Nested items (one level). */
  sub: ListItem[];
  /** Task list state, when the item starts with [ ] or [x]. */
  checked?: boolean;
}

export type Block =
  | { t: 'heading'; level: 1 | 2 | 3; c: Inline[] }
  | { t: 'paragraph'; c: Inline[] }
  | { t: 'list'; ordered: boolean; start: number; items: ListItem[] }
  | { t: 'code'; lang: string; v: string }
  | { t: 'quote'; c: Inline[] }
  | { t: 'rule' }
  | { t: 'table'; head: Inline[][]; rows: Inline[][][] };

const SAFE_LINK = /^(https?:\/\/|mailto:|tel:)/i;

/** Inline Markdown to tokens. */
export function parseInline(src: string): Inline[] {
  const out: Inline[] = [];
  let buf = '';
  const flush = () => {
    if (buf) out.push({ t: 'text', v: buf });
    buf = '';
  };
  let i = 0;
  const s = String(src || '');
  while (i < s.length) {
    const ch = s[i];
    // Escaped character.
    if (ch === '\\' && i + 1 < s.length && /[\\`*_~\[\]()#>!|-]/.test(s[i + 1])) {
      buf += s[i + 1];
      i += 2;
      continue;
    }
    if (ch === '`') {
      const end = s.indexOf('`', i + 1);
      if (end > i) {
        flush();
        out.push({ t: 'code', v: s.slice(i + 1, end) });
        i = end + 1;
        continue;
      }
    }
    if ((ch === '*' || ch === '_') && s[i + 1] === ch) {
      const marker = ch + ch;
      const end = s.indexOf(marker, i + 2);
      if (end > i + 2) {
        flush();
        out.push({ t: 'bold', c: parseInline(s.slice(i + 2, end)) });
        i = end + 2;
        continue;
      }
    }
    if (ch === '~' && s[i + 1] === '~') {
      const end = s.indexOf('~~', i + 2);
      if (end > i + 2) {
        flush();
        out.push({ t: 'strike', c: parseInline(s.slice(i + 2, end)) });
        i = end + 2;
        continue;
      }
    }
    if ((ch === '*' || ch === '_') && s[i + 1] !== ch && s[i + 1] && s[i + 1] !== ' ') {
      // Single marker: italic, but not inside a word for underscores (snake_case stays as is).
      const prev = i > 0 ? s[i - 1] : ' ';
      if (!(ch === '_' && /\w/.test(prev))) {
        let end = i + 1;
        while (end < s.length) {
          end = s.indexOf(ch, end);
          if (end < 0) break;
          if (s[end - 1] !== ' ' && s[end + 1] !== ch && !(ch === '_' && /\w/.test(s[end + 1] || ''))) break;
          end++;
        }
        if (end > i + 1) {
          flush();
          out.push({ t: 'italic', c: parseInline(s.slice(i + 1, end)) });
          i = end + 1;
          continue;
        }
      }
    }
    if (ch === '[') {
      const close = s.indexOf(']', i + 1);
      if (close > i && s[close + 1] === '(') {
        const end = s.indexOf(')', close + 2);
        if (end > close) {
          const href = s.slice(close + 2, end).trim().split(/\s+/)[0];
          flush();
          const label = parseInline(s.slice(i + 1, close));
          if (SAFE_LINK.test(href)) out.push({ t: 'link', href, c: label });
          else out.push(...label);
          i = end + 1;
          continue;
        }
      }
    }
    if ((ch === 'h' || ch === 'w') && /^(https?:\/\/|www\.)/i.test(s.slice(i, i + 8)) && (i === 0 || /[\s(]/.test(s[i - 1]))) {
      const m = s.slice(i).match(/^(https?:\/\/|www\.)[^\s<>()]+[^\s<>().,;:!?'"]/i);
      if (m) {
        flush();
        const href = /^www\./i.test(m[0]) ? `https://${m[0]}` : m[0];
        out.push({ t: 'link', href, c: [{ t: 'text', v: m[0] }] });
        i += m[0].length;
        continue;
      }
    }
    buf += ch;
    i++;
  }
  flush();
  return out;
}

const BULLET = /^(\s*)([-*+•])\s+(.*)$/;
const ORDERED = /^(\s*)(\d{1,4})[.)]\s+(.*)$/;
const FENCE = /^\s*(```|~~~)\s*([\w+#.-]*)\s*$/;
const HEADING = /^\s{0,3}(#{1,6})\s+(.*?)\s*#*\s*$/;
const RULE = /^\s{0,3}([-*_])(\s*\1){2,}\s*$/;
const TABLE_SEP = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/;

function cells(line: string): string[] {
  let l = line.trim();
  if (l.startsWith('|')) l = l.slice(1);
  if (l.endsWith('|')) l = l.slice(0, -1);
  return l.split('|').map((c) => c.trim());
}

function taskOf(text: string): { text: string; checked?: boolean } {
  const m = text.match(/^\[( |x|X)\]\s+(.*)$/);
  return m ? { text: m[2], checked: m[1].toLowerCase() === 'x' } : { text };
}

/** Markdown to blocks. An unclosed code fence (an answer still being revealed) is a code block to the end. */
export function parseMarkdown(src: string): Block[] {
  const lines = String(src || '').replace(/\r\n?/g, '\n').split('\n');
  const blocks: Block[] = [];
  let para: string[] = [];
  const flushPara = () => {
    if (para.length) blocks.push({ t: 'paragraph', c: parseInline(para.join(' ').replace(/\s+/g, ' ').trim()) });
    para = [];
  };

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];

    const fence = line.match(FENCE);
    if (fence) {
      flushPara();
      const marker = fence[1];
      const body: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith(marker)) body.push(lines[i++]);
      i++; // closing fence (or past the end)
      blocks.push({ t: 'code', lang: fence[2] || '', v: body.join('\n').replace(/\s+$/, '') });
      continue;
    }

    if (!line.trim()) {
      flushPara();
      i++;
      continue;
    }

    const heading = line.match(HEADING);
    if (heading) {
      flushPara();
      const level = Math.min(3, heading[1].length) as 1 | 2 | 3;
      blocks.push({ t: 'heading', level, c: parseInline(heading[2]) });
      i++;
      continue;
    }

    if (RULE.test(line)) {
      flushPara();
      blocks.push({ t: 'rule' });
      i++;
      continue;
    }

    if (line.includes('|') && i + 1 < lines.length && TABLE_SEP.test(lines[i + 1]) && cells(line).length > 1) {
      flushPara();
      const head = cells(line).map(parseInline);
      i += 2;
      const rows: Inline[][][] = [];
      while (i < lines.length && lines[i].includes('|') && lines[i].trim()) rows.push(cells(lines[i++]).map(parseInline));
      blocks.push({ t: 'table', head, rows });
      continue;
    }

    if (/^\s{0,3}>/.test(line)) {
      flushPara();
      const body: string[] = [];
      while (i < lines.length && /^\s{0,3}>/.test(lines[i])) body.push(lines[i++].replace(/^\s{0,3}>\s?/, ''));
      blocks.push({ t: 'quote', c: parseInline(body.join(' ').trim()) });
      continue;
    }

    const bullet = line.match(BULLET);
    const ordered = line.match(ORDERED);
    if (bullet || ordered) {
      flushPara();
      const isOrdered = !bullet;
      const start = ordered ? parseInt(ordered[2], 10) : 1;
      const items: ListItem[] = [];
      const baseIndent = (bullet || ordered)![1].length;
      while (i < lines.length) {
        const l = lines[i];
        if (!l.trim()) {
          // A blank line ends the list unless the next line continues it.
          const next = lines[i + 1] || '';
          if ((isOrdered ? ORDERED : BULLET).test(next) && items.length) { i++; continue; }
          break;
        }
        const b = l.match(BULLET);
        const o = l.match(ORDERED);
        const m = b || o;
        if (m) {
          const indent = m[1].length;
          const t = taskOf(m[3]);
          const item: ListItem = { c: parseInline(t.text), sub: [], ...(t.checked !== undefined ? { checked: t.checked } : {}) };
          if (indent > baseIndent + 1 && items.length) items[items.length - 1].sub.push(item);
          else if (!!b === !isOrdered) items.push(item);
          else break; // a list of the other kind starts
          i++;
          continue;
        }
        if (/^\s{2,}\S/.test(l) && items.length) {
          // Continuation of the previous item.
          const last = items[items.length - 1];
          const target = last.sub.length ? last.sub[last.sub.length - 1] : last;
          target.c = parseInline(`${inlineText(target.c)} ${l.trim()}`);
          i++;
          continue;
        }
        break;
      }
      blocks.push({ t: 'list', ordered: isOrdered, start, items });
      continue;
    }

    para.push(line.trim());
    i++;
  }
  flushPara();
  return blocks;
}

/** Plain text of inline tokens. */
export function inlineText(c: Inline[]): string {
  return c.map((x) => (x.t === 'text' || x.t === 'code' ? x.v : inlineText(x.c))).join('');
}

/** An answer as plain text: for copying into other apps and for reading aloud. */
export function toPlainText(src: string, opts: { forSpeech?: boolean } = {}): string {
  const out: string[] = [];
  for (const b of parseMarkdown(src)) {
    if (b.t === 'heading' || b.t === 'paragraph' || b.t === 'quote') out.push(inlineText(b.c));
    else if (b.t === 'list') {
      b.items.forEach((it, n) => {
        out.push(`${b.ordered ? `${b.start + n}.` : '-'} ${inlineText(it.c)}`);
        it.sub.forEach((s) => out.push(`  - ${inlineText(s.c)}`));
      });
    } else if (b.t === 'code') {
      if (!opts.forSpeech) out.push(b.v);
    } else if (b.t === 'table') {
      out.push(b.head.map(inlineText).join(' | '));
      b.rows.forEach((r) => out.push(r.map(inlineText).join(' | ')));
    }
  }
  const text = out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  return opts.forSpeech ? text.replace(/^- /gm, '').replace(/https?:\/\/\S+/g, '') : text;
}
