/**
 * Prétraitement RST (Sphinx) -> texte/Markdown simplifié pour ingestion RAG.
 * Objectif: supprimer les directives Sphinx et rendre le contenu lisible pour le chunking/retrieval.
 */
export function looksLikeRst(sourceUrl?: string, content?: string): boolean {
  if (sourceUrl && /\.rst($|\?)/i.test(sourceUrl)) return true;
  const c = content || '';
  if (!c) return false;
  const rstSignals = [/\n={3,}\n/, /\n-{3,}\n/, /\n\^{3,}\n/, /^\.\.\s+[a-z-]+::/m, /:ref:`/, /:doc:`/];
  let hits = 0;
  for (const r of rstSignals) if (r.test(c)) hits++;
  return hits >= 2;
}

function replaceIdfTargetVars(text: string): string {
  // Remplacements sûrs (génériques ESP32) pour rendre les phrases lisibles.
  return text
    .replace(/\{IDF_TARGET_NAME\}/g, 'ESP32')
    .replace(/\{IDF_TARGET_SPI_BOOT_DIG_PIN\}/g, 'GPIO')
    .replace(/\{IDF_TARGET_SPI_BOOT_DIG_PIN_VOL\}/g, 'VDD')
    .replace(/\{IDF_TARGET_STRAP_PIN\}/g, 'Strapping pin')
    .replace(/\{IDF_TARGET_BOOT_PIN\}/g, 'GPIO0')
    .replace(/\{IDF_TARGET_VDD_POWER_PIN\}/g, 'VDD')
    .replace(/\{IDF_TARGET_VDD_POWER_CAP\}/g, 'capacitor')
    .replace(/\{IDF_TARGET_ANA_POWER_PIN\}/g, 'VDDA/analog power pin')
    .replace(/\{IDF_TARGET_ANA_POWER_PIN_CAP\}/g, '0.1 µF decoupling capacitor')
    .replace(/\{IDF_TARGET_RC_CAL_PIN\}/g, 'RC calibration pin')
    .replace(/\{IDF_TARGET_RC_CAL_CAP\}/g, '0.1 µF capacitor')
    .replace(/\{IDF_TARGET_CRYSTAL_32K\}/g, '32.768 kHz crystal')
    .replace(/\{IDF_TARGET_RF_CAP\}/g, 'RF matching capacitor')
    // placeholders with inline options, e.g. {IDF_TARGET_ELEC_COMP_NUM: default="20", esp32h2="17"}
    .replace(/\{IDF_TARGET_[A-Z0-9_]+:[^}]+\}/g, (m) => {
      const def = m.match(/default\s*=\s*"([^"]+)"/i)?.[1];
      return def || 'ESP32 target value';
    })
    .replace(/\{IDF_TARGET_[A-Z0-9_]+\}/g, 'ESP32 target value');
}

export function rstToMarkdown(input: string): string {
  const lines = input.replace(/\r\n/g, '\n').split('\n');
  const out: string[] = [];
  let i = 0;

  const pushBlank = () => {
    if (out.length === 0) return;
    if (out[out.length - 1]?.trim() === '') return;
    out.push('');
  };

  while (i < lines.length) {
    const line = lines[i] ?? '';
    const trimmed = line.trimEnd();
    const t = trimmed.trim();

    // Skip Sphinx target anchors and comments
    if (/^\.\.\s+_[^:]+:\s*$/.test(t) || /^\.\.\s*$/.test(t)) { i++; continue; }

    // Handle block directives: .. only::, .. figure::, .. note::, .. attention::, .. list-table:: etc.
    const dir = /^\.\.\s+([a-z-]+)::\s*(.*)$/.exec(t);
    if (dir) {
      const name = (dir[1] || '').toLowerCase();
      const arg = (dir[2] || '').trim();
      i++;
      // consume indented block
      const block: string[] = [];
      while (i < lines.length) {
        const l = lines[i] ?? '';
        if (l.trim() === '') { block.push(''); i++; continue; }
        if (/^\s+/.test(l)) { block.push(l.replace(/^\s{1,3}/, '')); i++; continue; }
        break;
      }

      if (['figure', 'image', 'include', 'raw', 'toctree', 'index', 'meta', 'highlight'].includes(name)) {
        // drop mostly non-content directives
        pushBlank();
        continue;
      }

      if (name === 'only') {
        // Keep content inside target-specific blocks; flatten labels lightly.
        const body = rstInlineToText(block.join('\n')).trim();
        if (arg) out.push(`Target: ${rstInlineToText(arg)}`);
        if (body) out.push(body);
        pushBlank();
        continue;
      }

      if (name === 'note' || name === 'attention' || name === 'warning' || name === 'important' || name === 'tip') {
        const label = name.toUpperCase();
        const body = rstInlineToText(block.join('\n')).trim();
        if (body) {
          pushBlank();
          out.push(`> **${label}:** ${body.split('\n').join('\n> ')}`);
          pushBlank();
        }
        continue;
      }

      if (name === 'list-table') {
        pushBlank();
        out.push(arg ? `Table: ${rstInlineToText(arg)}` : 'Table:');
        // very lightweight flattening of list-table rows
        for (const b of block) {
          const bt = b.trim();
          if (!bt) continue;
          if (bt.startsWith(':')) continue; // options
          if (bt.startsWith('* -')) { out.push(`- ${rstInlineToText(bt.replace(/^\*\s*-\s*/, ''))}`); continue; }
          if (bt.startsWith('-')) { out.push(`  - ${rstInlineToText(bt.replace(/^-\s*/, ''))}`); continue; }
          out.push(`  ${rstInlineToText(bt)}`);
        }
        pushBlank();
        continue;
      }

      // generic directive: keep arg and flattened body as text
      const body = rstInlineToText(block.join('\n')).trim();
      if (arg || body) {
        pushBlank();
        if (arg) out.push(rstInlineToText(arg));
        if (body) out.push(body);
        pushBlank();
      }
      continue;
    }

    // Convert RST headings to Markdown headings (Title + underline)
    const next = lines[i + 1];
    if (typeof next === 'string' && t && !/^\s/.test(line) && /^[=~^"'\-+:#*_`]+$/.test(next.trim()) && next.trim().length >= 3) {
      const underline = next.trim()[0] || '=';
      const levelMap: Record<string, number> = { '=': 1, '-': 2, '^': 3, '"': 4, '+': 5, '~': 6, '#': 1, '*': 2 };
      const level = levelMap[underline] ?? 2;
      out.push(`${'#'.repeat(level)} ${rstInlineToText(t)}`);
      i += 2;
      continue;
    }

    // Field lists like :orphan:
    if (/^:[a-z-]+:\s*$/i.test(t)) { i++; continue; }

    // Replace simple list markers/keep text
    if (/^[-*+]\s+/.test(t)) {
      out.push(`- ${rstInlineToText(t.replace(/^[-*+]\s+/, ''))}`);
      i++; continue;
    }
    if (/^\d+[.)]\s+/.test(t)) {
      const m = t.match(/^(\d+[.)])\s+(.*)$/);
      out.push(`${m?.[1] || '1.'} ${rstInlineToText(m?.[2] || t)}`);
      i++; continue;
    }

    out.push(rstInlineToText(trimmed));
    i++;
  }

  let md = out.join('\n');
  md = replaceIdfTargetVars(md);
  md = md
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{4,}/g, '\n\n\n')
    .replace(/^\s+$/gm, '')
    .trim();
  return md + '\n';
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- keep for potential reuse
function hasRstResidues(content: string): boolean {
  const t = content || '';
  const residues = ['.. ', ':: ', 'Target:', ':ref:', ':link_to_translation:', ':doc:', ':download:'];
  return residues.some(r => t.includes(r));
}

function rstInlineToText(text: string): string {
  return text
    .replace(/``([^`]+)``/g, '`$1`')
    .replace(/:ref:`([^`<]+?)\s*<[^`>]+>`/g, '$1')
    .replace(/:ref:`([^`]+)`/g, '$1')
    .replace(/:doc:`([^`<]+?)\s*<[^`>]+>`/g, '$1')
    .replace(/:doc:`([^`]+)`/g, '$1')
    .replace(/:download:`([^`<]+?)\s*<[^`>]+>`/g, '$1')
    .replace(/:download:`([^`]+)`/g, '$1')
    .replace(/:link_to_translation:`[^`]*`/g, '')
    .replace(/:[a-zA-Z0-9_-]+:`([^`<]+?)\s*<[^`>]+>`/g, '$1')
    .replace(/:[a-zA-Z0-9_-]+:`([^`]+)`/g, '$1')
    .replace(/`([^`<]+?)\s*<https?:\/\/[^`>]+>`_/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '**$1**')
    .replace(/\*([^*\n]+)\*/g, '$1')
    .replace(/\|([A-Za-z0-9_]+)\|/g, '$1')
    .replace(/\\_/g, '_');
}
