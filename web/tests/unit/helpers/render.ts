import type { ReactNode } from 'react';
import { renderToString } from 'react-dom/server';

export interface RenderResult {
  html: string;
  hasRole: (role: string) => boolean;
  hasAria: (name: string, value?: string) => boolean;
  hasClass: (className: string) => boolean;
  hasText: (text: string) => boolean;
}

export function render(node: ReactNode): RenderResult {
  const html = renderToString(node);

  return {
    html,
    hasRole(role: string): boolean {
      const regex = new RegExp(`role=["']${escapeRegExp(role)}["']`, 'i');
      return regex.test(html);
    },
    hasAria(name: string, value?: string): boolean {
      const attr = name.startsWith('aria-') ? name : `aria-${name}`;
      if (value === undefined) {
        return new RegExp(`\\b${escapeRegExp(attr)}=`, 'i').test(html);
      }
      const regex = new RegExp(`${escapeRegExp(attr)}=["']${escapeRegExp(value)}["']`, 'i');
      return regex.test(html);
    },
    hasClass(className: string): boolean {
      const classMatches = html.matchAll(/class=["']([^"']+)["']/g);
      for (const match of classMatches) {
        const classNames = match[1]?.split(/\s+/) ?? [];
        if (classNames.includes(className)) {
          return true;
        }
      }
      return false;
    },
    hasText(text: string): boolean {
      if (html.includes(text)) return true;
      const encoded = text.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
      return html.includes(encoded);
    },
  };
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
