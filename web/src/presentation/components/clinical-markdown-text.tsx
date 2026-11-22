import type { ReactNode } from 'react';
import { AlertTriangleIcon, CheckIcon } from './icons';

export interface ClinicalMarkdownTextProps {
  content: string;
  className?: string;
}

const CITATION_REGEX = /\[((?:KMK|BPOM|Kemenkes|Permenkes|WHO|PIONAS)[^\]]*)\]/g;
const BOLD_REGEX = /\*\*([^*]+)\*\*/g;
const ITALIC_REGEX = /(?<!\*)\*([^*]+)\*(?!\*)/g;

function parseInline(text: string): ReactNode[] {
  // Tokenize string into components: citations, bold, italic, and plain text
  const tokens: ReactNode[] = [];
  let remaining = text;
  let keyCounter = 0;

  // We can scan token matches sequentially
  const combinedRegex = /(\[((?:KMK|BPOM|Kemenkes|Permenkes|WHO|PIONAS)[^\]]*)\])|(\*\*([^*]+)\*\*)|((?<!\*)\*([^*]+)\*(?!\*))/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = combinedRegex.exec(remaining)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(remaining.substring(lastIndex, match.index));
    }

    if (match[1] && match[2]) {
      // Citation match
      const citationText = match[2];
      tokens.push(
        <span
          key={`cit-${keyCounter++}`}
          data-citation="true"
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-sky-100 text-navy-800 border border-sky-300 mx-1 align-baseline select-none"
        >
          <CheckIcon size={12} className="text-sky-700 shrink-0" />
          <span>{citationText}</span>
        </span>
      );
    } else if (match[3] && match[4]) {
      // Bold match
      tokens.push(
        <strong key={`b-${keyCounter++}`} className="font-bold text-text-main">
          {match[4]}
        </strong>
      );
    } else if (match[5] && match[6]) {
      // Italic match
      tokens.push(
        <em key={`i-${keyCounter++}`} className="italic">
          {match[6]}
        </em>
      );
    }

    lastIndex = combinedRegex.lastIndex;
  }

  if (lastIndex < remaining.length) {
    tokens.push(remaining.substring(lastIndex));
  }

  return tokens.length > 0 ? tokens : [text];
}

export function ClinicalMarkdownText({
  content,
  className = '',
}: ClinicalMarkdownTextProps) {
  const lines = content.trim().split('\n');
  const elements: ReactNode[] = [];
  let index = 0;
  let keyIndex = 0;

  while (index < lines.length) {
    const rawLine = lines[index] ?? '';
    const line = rawLine.trim();

    if (!line) {
      index++;
      continue;
    }

    // 1. Red Flag / Callout Block: > [!RED_FLAG] or > [!PERHATIAN]
    if (/^>\s*\[!(RED_FLAG|PERHATIAN|BAHAYA|EMERGENCY)\]/i.test(line)) {
      index++;
      const alertLines: string[] = [];
      while (index < lines.length && (lines[index]?.trim().startsWith('>') || lines[index]?.trim() === '')) {
        const al = lines[index]?.trim() ?? '';
        if (al.startsWith('>')) {
          alertLines.push(al.replace(/^>\s*/, ''));
        }
        index++;
      }

      elements.push(
        <div
          key={`alert-${keyIndex++}`}
          role="alert"
          data-red-flag="true"
          className="my-3 p-3.5 rounded-[16px] bg-rose-50 border border-rose-300 text-rose-900 flex items-start gap-2.5 shadow-sm"
        >
          <AlertTriangleIcon size={20} className="text-rose-600 shrink-0 mt-0.5" />
          <div className="text-[13.5px] leading-relaxed font-medium">
            {alertLines.map((al, ai) => (
              <p key={ai} className={ai > 0 ? 'mt-1' : ''}>
                {parseInline(al)}
              </p>
            ))}
          </div>
        </div>
      );
      continue;
    }

    // 2. Headings: #, ##, ###
    if (line.startsWith('### ')) {
      elements.push(
        <h4
          key={`h4-${keyIndex++}`}
          className="text-[15px] font-bold text-text-main mt-3 mb-1.5 leading-snug"
        >
          {parseInline(line.replace(/^###\s+/, ''))}
        </h4>
      );
      index++;
      continue;
    }

    if (line.startsWith('## ')) {
      elements.push(
        <h3
          key={`h3-${keyIndex++}`}
          className="text-[17px] font-bold text-text-main mt-4 mb-2 leading-snug"
        >
          {parseInline(line.replace(/^##\s+/, ''))}
        </h3>
      );
      index++;
      continue;
    }

    if (line.startsWith('# ')) {
      elements.push(
        <h2
          key={`h2-${keyIndex++}`}
          className="text-[20px] font-extrabold text-text-main mt-5 mb-2.5 leading-tight"
        >
          {parseInline(line.replace(/^#\s+/, ''))}
        </h2>
      );
      index++;
      continue;
    }

    // 3. Unordered Lists: lines starting with - or *
    if (/^[-*]\s+/.test(line)) {
      const listItems: string[] = [];
      while (index < lines.length && /^[-*]\s+/.test(lines[index]?.trim() ?? '')) {
        listItems.push(lines[index]!.trim().replace(/^[-*]\s+/, ''));
        index++;
      }

      elements.push(
        <ul
          key={`ul-${keyIndex++}`}
          className="my-2 list-disc pl-5 space-y-1 text-[13.5px] text-text-body"
        >
          {listItems.map((item, itemIdx) => (
            <li key={itemIdx}>{parseInline(item)}</li>
          ))}
        </ul>
      );
      continue;
    }

    // 4. Ordered Lists: lines starting with 1. , 2. , etc.
    if (/^\d+\.\s+/.test(line)) {
      const listItems: string[] = [];
      while (index < lines.length && /^\d+\.\s+/.test(lines[index]?.trim() ?? '')) {
        listItems.push(lines[index]!.trim().replace(/^\d+\.\s+/, ''));
        index++;
      }

      elements.push(
        <ol
          key={`ol-${keyIndex++}`}
          className="my-2 list-decimal pl-5 space-y-1 text-[13.5px] text-text-body"
        >
          {listItems.map((item, itemIdx) => (
            <li key={itemIdx}>{parseInline(item)}</li>
          ))}
        </ol>
      );
      continue;
    }

    // 5. Normal Paragraph
    elements.push(
      <p
        key={`p-${keyIndex++}`}
        className="my-1.5 leading-relaxed text-[14px] text-text-body"
      >
        {parseInline(line)}
      </p>
    );
    index++;
  }

  return (
    <div className={`clinical-markdown select-text ${className}`}>
      {elements}
    </div>
  );
}
