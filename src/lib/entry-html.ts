// Small, safe adjustments of the WordPress HTML of a post at render time.
// The Markdown files keep the HTML exactly as WordPress exported it.
//
// The HTML is parsed with parse5 (the WHATWG parsing algorithm, as in a
// browser) only to find the links to change. The output is the original
// string with an attribute inserted at the recorded source offsets, so
// everything else stays byte for byte as WordPress wrote it.
import { parseFragment, type DefaultTreeAdapterMap } from 'parse5';

type Node = DefaultTreeAdapterMap['node'];
type ParentNode = DefaultTreeAdapterMap['parentNode'];
type Element = DefaultTreeAdapterMap['element'];

const IMAGE_FILE = /\.(jpe?g|png|gif|webp)(?:[?#].*)?$/i;

const isElement = (node: Node | ParentNode): node is Element => 'tagName' in node;
const attr = (el: Element, name: string) => el.attrs.find((a) => a.name === name)?.value;

/** The only <img> a link holds, ignoring whitespace and wrappers such as <b>, or undefined. */
function soleImage(link: Element): Element | undefined {
  const images: Element[] = [];
  const visit = (node: Node): boolean => {
    if (node.nodeName === '#text') return !('value' in node) || node.value.trim() === '';
    if (node.nodeName === '#comment') return true;
    if (!isElement(node)) return false;
    if (node.tagName === 'img') {
      images.push(node);
      return true;
    }
    // Anything else that can carry a name or content (text, svg, iframe...) disqualifies the link.
    if (!['b', 'strong', 'em', 'i', 'span', 'br'].includes(node.tagName)) return false;
    return node.childNodes.every(visit);
  };
  return link.childNodes.every(visit) && images.length === 1 ? images[0] : undefined;
}

/** The attribute value as written in the source, ready to sit between double quotes. */
function rawValue(html: string, el: Element, name: string, value: string): string {
  const loc = el.sourceCodeLocation?.attrs?.[name];
  const source = loc ? html.slice(loc.startOffset, loc.endOffset) : '';
  const quoted = source.match(/^[^=]+=\s*"([\s\S]*)"$/);
  if (quoted) return quoted[1].trim();
  return value.trim().replace(/&/g, '&amp;').replace(/"/g, '&quot;');
}

/**
 * Gives an accessible name to links whose only content is an image without
 * a text alternative (WordPress galleries and "click to enlarge" photos):
 * the link's own title when the author wrote one, otherwise "Agrandir la
 * photo" for a link to an image file. No description of the photo is
 * invented. Links that already have a name are left untouched.
 */
export function labelImageLinks(html: string): string {
  const inserts: { at: number; text: string }[] = [];
  const walk = (node: Node | ParentNode) => {
    if (isElement(node) && node.tagName === 'a' && node.sourceCodeLocation?.startTag) {
      const img = soleImage(node);
      const hasName = attr(node, 'aria-label') !== undefined || attr(node, 'aria-labelledby') !== undefined;
      if (img && !hasName && !attr(img, 'alt')?.trim()) {
        const title = attr(node, 'title')?.trim();
        const label = title
          ? rawValue(html, node, 'title', title)
          : IMAGE_FILE.test(attr(node, 'href') ?? '')
            ? 'Agrandir la photo'
            : undefined;
        if (label)
          inserts.push({ at: node.sourceCodeLocation.startTag.startOffset + 2, text: ` aria-label="${label}"` });
      }
    }
    if ('childNodes' in node) node.childNodes.forEach(walk);
  };
  walk(parseFragment(html, { sourceCodeLocationInfo: true }));
  let out = html;
  for (const { at, text } of inserts.sort((a, b) => b.at - a.at)) out = out.slice(0, at) + text + out.slice(at);
  return out;
}

// Players that old posts embed, by host: their name gives the frame a title.
const PLAYERS: Record<string, string> = {
  'www.youtube.com': 'Vidéo YouTube',
  'youtube.com': 'Vidéo YouTube',
  'www.deezer.com': 'Lecteur Deezer',
};

// Attribute of one start tag written as a string (the <iframe> tags matched below).
const tagAttr = (tag: string, name: string) => tag.match(new RegExp(`\\s${name}="([^"]*)"`, 'i'))?.[1];

// YouTube's privacy-enhanced mode: less tracking before the video is played,
// but the player still loads from Google and talks to it.
const YOUTUBE_NOCOOKIE = 'www.youtube-nocookie.com';

/**
 * Embedded players of old posts (YouTube, Deezer): loads them over HTTPS,
 * which browsers require on an HTTPS site, only when they come into view,
 * and gives an untitled frame the name of its player. YouTube videos go
 * through youtube-nocookie.com. Other frames are left as they are.
 */
export function secureEmbeds(html: string): string {
  return html.replace(/<iframe\s[^>]*>/gi, (tag) => {
    const src = tagAttr(tag, 'src');
    if (!src) return tag;
    let url: URL;
    try {
      url = new URL(src.replace(/&amp;/g, '&'), 'https://blog.sue-chi.fr');
    } catch {
      return tag;
    }
    const player = PLAYERS[url.hostname];
    if (!player) return tag;
    let out = tag.replace(/(\ssrc=")http:\/\//i, '$1https://');
    if (player === PLAYERS['youtube.com'] && url.pathname.startsWith('/embed/'))
      out = out.replace(/(\ssrc="https:\/\/)(?:www\.)?youtube\.com\//i, `$1${YOUTUBE_NOCOOKIE}/`);
    if (tagAttr(out, 'title') === undefined) out = out.replace(/^<iframe/i, `<iframe title="${player}"`);
    if (tagAttr(out, 'loading') === undefined) out = out.replace(/^<iframe/i, '<iframe loading="lazy"');
    return out;
  });
}
