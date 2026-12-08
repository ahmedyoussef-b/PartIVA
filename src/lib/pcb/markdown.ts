/**
 * Markdown helpers for CDC compiled display and CDC2 -> structured requirements projection.
 * - markdownToHtml: safe minimal renderer for UI.
 * - parseCompiledBlocks / COMPILED_BLOC_CATEGORY: parse "### Bloc N" sections.
 */

export const COMPILED_BLOC_CATEGORY: Record<number, string> = {
  1: 'usage',
  2: 'functional',
  3: 'electronic',
  4: 'mechanical',
  5: 'manufacturing',
  6: 'quality',
  7: 'cost',
};

export interface CompiledBlockItem {
  label: string;
  value: string;
}

export interface CompiledBlock {
  bloc: number;
  title: string;
  items: CompiledBlockItem[];
}

export function parseCompiledBlocks(md: string): CompiledBlock[] {
  if (!md) return [];
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  const blocks: CompiledBlock[] = [];
  let current: CompiledBlock | null = null;

  const pushCurrent = () => {
    if (current) blocks.push(current);
  };

  for (const raw of lines) {
    const line = raw.trim();
    const m = line.match(/^###\s+Bloc\s+(\d+)\s*[—-]\s*(.+)$/i) || line.match(/^###\s+Bloc\s+(\d+)\s*:?\s*(.+)?$/i);
    if (m) {
      pushCurrent();
      const blocNum = Number(m[1] || 0);
      current = { bloc: blocNum, title: (m[2] || '').trim(), items: [] };
      continue;
    }
    if (!current) continue;
    if (!line || line.startsWith('**Extrait client') || line.startsWith('**Propositions ingénieur')) continue;

    const bullet = line.match(/^[-*]\s+(.*)$/);
    if (bullet) {
      const text = (bullet[1] || '').trim();
      if (!text) continue;
      const kv = text.match(/^([^:]{1,80})\s*:\s*(.+)$/);
      if (kv) {
        current.items.push({ label: (kv[1] || '').trim(), value: (kv[2] || '').trim() });
      } else {
        current.items.push({ label: current.title || `Bloc ${current.bloc}`, value: text });
      }
    }
  }
  pushCurrent();
  return blocks.filter((b) => b.bloc >= 1 && b.bloc <= 7);
}

export function markdownToHtml(md: string): string {
  if (!md) return '';

  const escape = (s: string) =>
    s
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  const lines = escape(md).split(/\r?\n/);
  const out: string[] = [];
  let inUl = false;
  let inOl = false;

  const closeLists = () => {
    if (inUl) {
      out.push('</ul>');
      inUl = false;
    }
    if (inOl) {
      out.push('</ol>');
      inOl = false;
    }
  };

  const inline = (s: string) =>
    s
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>')
      .replace(/`(.+?)`/g, '<code>$1</code>');

  for (const raw of lines) {
    const line = raw.trimEnd();
    const h = line.match(/^(#{1,4})\s+(.*)$/);
    if (h) {
      closeLists();
      const level = h[1]?.length ?? 1;
      out.push(`<h${level}>${inline((h[2] ?? '').trim())}</h${level}>`);
      continue;
    }

    const ul = line.match(/^\s*[-*]\s+(.*)$/);
    if (ul) {
      if (inOl) {
        out.push('</ol>');
        inOl = false;
      }
      if (!inUl) {
        out.push('<ul>');
        inUl = true;
      }
      out.push(`<li>${inline(ul[1] ?? '')}</li>`);
      continue;
    }

    const ol = line.match(/^\s*\d+\.\s+(.*)$/);
    if (ol) {
      if (inUl) {
        out.push('</ul>');
        inUl = false;
      }
      if (!inOl) {
        out.push('<ol>');
        inOl = true;
      }
      out.push(`<li>${inline(ol[1] ?? '')}</li>`);
      continue;
    }

    if (line.trim() === '') {
      closeLists();
      out.push('<br />');
      continue;
    }

    closeLists();
    out.push(`<p>${inline(line)}</p>`);
  }

  closeLists();
  return out.join('\n');
}
