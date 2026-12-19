// Read-only comment history extracted from the WordPress export by
// scripts/extract-comments.mjs.

export interface WpComment {
  id: number;
  parent: number | null;
  author: string;
  authorUrl: string | null;
  avatar: string | null;
  isOwner: boolean;
  date: string;
  localDate: string;
  content: string;
}

export interface CommentNode extends WpComment {
  children: CommentNode[];
}

const files = import.meta.glob<WpComment[]>('../data/comments/*.json', { eager: true, import: 'default' });
const byPost = new Map<number, WpComment[]>();
for (const [path, list] of Object.entries(files)) {
  byPost.set(Number(path.match(/(\d+)\.json$/)?.[1]), list);
}

export function commentsFor(wordpressId?: number): WpComment[] {
  return wordpressId ? (byPost.get(wordpressId) ?? []) : [];
}

/** Nests replies under their parent, oldest first, like WordPress threaded comments. */
export function threaded(comments: WpComment[]): CommentNode[] {
  const nodes = new Map<number, CommentNode>(comments.map((c) => [c.id, { ...c, children: [] }]));
  const roots: CommentNode[] = [];
  for (const node of nodes.values()) {
    const parent = node.parent ? nodes.get(node.parent) : undefined;
    (parent ? parent.children : roots).push(node);
  }
  return roots;
}

/** The commenter's website, or null. Like WordPress, a bare "http://" (the form's placeholder) is no website. */
export function authorLink(url: string | null): string | null {
  return url && !/^https?:\/\/$/.test(url.trim()) ? url : null;
}

const escape = (s: string) =>
  s
    .replace(/&(?!(?:#\d+|#x[\da-f]+|[a-z]+);)/gi, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const SIMPLE_TAGS = ['b', 'strong', 'i', 'em', 'u', 'strike', 'del', 'blockquote', 'code', 'q', 'cite'];

// WordPress's default smiley conversion (convert_smilies).
const SMILIES: Record<string, string> = {
  ':)': '🙂',
  ':-)': '🙂',
  ':smile:': '🙂',
  ';)': '😉',
  ';-)': '😉',
  ':wink:': '😉',
  ':D': '😀',
  ':-D': '😀',
  ':grin:': '😀',
  ':(': '🙁',
  ':-(': '🙁',
  ':sad:': '🙁',
  ':P': '😛',
  ':-P': '😛',
  ':razz:': '😛',
  ':o': '😮',
  ':-o': '😮',
  ':eek:': '😮',
  ':lol:': '😆',
  ':x': '😡',
  ':-x': '😡',
  ':mad:': '😡',
  ':oops:': '😳',
  ':cry:': '😥',
  '8)': '😎',
  '8-)': '😎',
  ':cool:': '😎',
  ':?': '😕',
  ':-?': '😕',
  ':|': '😐',
  ':-|': '😐',
};
const SMILEY_RE = new RegExp(
  `(^|\\s)(${Object.keys(SMILIES)
    .map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('|')})(?=\\s|$)`,
  'g',
);

/**
 * Turns a comment into safe HTML: everything is escaped, then the few tags
 * WordPress allowed in comments are restored (links only to http(s) URLs).
 * Blank lines make paragraphs and single line breaks become <br>, as wpautop did.
 */
export function commentHtml(text: string): string {
  let html = escape(text.replace(/\r\n/g, '\n'));
  html = html.replace(/&lt;(\/?)(\w+)&gt;/g, (match, slash, tag) =>
    SIMPLE_TAGS.includes(tag.toLowerCase()) ? `<${slash}${tag.toLowerCase()}>` : match,
  );
  html = html.replace(/&lt;br\s*\/?&gt;/gi, '<br>');
  html = html.replace(
    /&lt;a\s+[^&]*?href=&quot;(https?:\/\/[^&]*?)&quot;[^]*?&gt;([^]*?)&lt;\/a&gt;/gi,
    (_m, href, label) => `<a href="${href}" rel="nofollow ugc external">${label}</a>`,
  );
  html = html.replace(SMILEY_RE, (_m, before, code) => before + SMILIES[code]);
  return html
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p>${p.replace(/\n/g, '<br>\n')}</p>`)
    .join('\n');
}

const MONTHS = [
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre',
];

/** "14 avril 2013 à 21 h 34 min", from the blog's local time of the comment. */
export function commentDate(localDate: string) {
  const [, y, mo, d, h, mi] = localDate.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/) ?? [];
  return y ? `${Number(d)} ${MONTHS[Number(mo) - 1]} ${y} à ${Number(h)} h ${mi} min` : localDate;
}
