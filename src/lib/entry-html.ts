// Small, safe adjustments of the WordPress HTML of a post at render time.
// The Markdown files keep the HTML exactly as WordPress exported it.

const IMAGE_FILE = /\.(jpe?g|png|gif|webp)(?:[?#][^"]*)?$/i;
const attr = (tag: string, name: string) => tag.match(new RegExp(`\\s${name}="([^"]*)"`, 'i'))?.[1];

/**
 * Gives an accessible name to links whose only content is an image without
 * a text alternative (WordPress galleries and "click to enlarge" photos):
 * the link's own title when the author wrote one, otherwise "Agrandir la
 * photo" for a link to an image file. No description of the photo is
 * invented. Links that already have a name are left untouched.
 */
export function labelImageLinks(html: string): string {
  return html.replace(
    /(<a\s[^>]*>)(\s*<img\s[^>]*>\s*)(<\/a>)/gi,
    (match, open: string, img: string, close: string) => {
      if (attr(open, 'aria-label') !== undefined || attr(open, 'aria-labelledby') !== undefined) return match;
      if (attr(img, 'alt')?.trim()) return match;
      const title = attr(open, 'title')?.trim();
      const label = title || (IMAGE_FILE.test(attr(open, 'href') ?? '') ? 'Agrandir la photo' : undefined);
      if (!label) return match;
      return `${open.replace(/^<a/i, `<a aria-label="${label.replace(/"/g, '&quot;')}"`)}${img}${close}`;
    },
  );
}
