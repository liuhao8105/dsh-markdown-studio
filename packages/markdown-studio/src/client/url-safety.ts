import { sanitizeLinkHref } from '@milkdown/preset-commonmark'

// Milkdown 7.25.0 ships the fix for CVE-2026-57530. Reuse that allowlist
// (http/https/mailto/tel/ftp plus relative links) instead of maintaining a
// second, subtly different URL parser in this plugin.
export function isSafeMarkdownLink(href: unknown): boolean {
  return typeof href === 'string' && sanitizeLinkHref(href) !== ''
}
