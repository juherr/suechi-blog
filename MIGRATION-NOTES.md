# Migration notes

> Kept as a history of the migration. Lines marked **Update** correct what
> changed later; the current state of WordPress parity is in
> `docs/migration/parite.md`.

Converted from https://blog.sue-chi.fr using its public REST API (https://blog.sue-chi.fr/wp-json/).

## What came across

- **Published posts and pages (405 posts, 3 pages).** As Markdown files with title, date, last update, slug, categories, tags, excerpt and featured image in the frontmatter. Blocks that don't convert cleanly are kept as HTML, not dropped.
  **Update:** 354 posts are published; the 51 password-protected ones were removed (see below).
- **Images stored on your site (1421 images).** Downloaded into the project at the same /wp-content/uploads/ path and re-linked. Images hosted on another domain keep loading from there.
- **Your URLs.** Every post and page is built at the path it has today. Plain `?p=123` and `?page_id=45` links are sent to the right post by the home page (GitHub Pages has no server-side redirects).
  **Update:** old comment links (`/post/comment-page-1/#comment-N`) and pages past the end of an archive are sent on by the 404 page; see `docs/migration/redirections.md`.
- **Category and tag archives.** Rebuilt at their current paths, listing the posts in each.
- **RSS feed and sitemap.** Generated on every build. The feed is also written at the old /feed/ address.

## What did not

- **Your WordPress database.** Only what the public REST API shows is read; the database is never copied. Settings, plugin data and anything not published stay in WordPress. Keep a backup before you shut it down.
- **Comments (811 comments).** Comments are not converted. Export them from WordPress (Tools, then Export) if you want to keep them, and add a comment service to the new site if you want new ones.
  **Update:** the 677 public comments were migrated later, read-only and threaded (see "Comments" below); Giscus can take new ones.
- **Drafts, private, scheduled and password-protected posts.** Only what anyone can read publicly comes across. Copy unpublished posts across by hand.
- **Forms, search, shops and logins.** The new site is static: no PHP runs. Contact forms, site search, carts and member areas stop working; replace them with a form or search service, or keep WordPress for those parts.
  **Update:** site search exists, built at build time by Pagefind (`/search/`, and old `/?s=` links go there).
- **Shortcodes and plugin output.** The converter saves the HTML WordPress renders. Shortcodes from inactive plugins show up as plain text like [gallery]; page-builder layouts are kept as HTML and look plainer without the theme.
  **Update:** the 66 `[gallery]` shortcodes are rendered as galleries (380 images), checked by `npm run test:site`.
- **Your theme, menus and widgets.** The REST API does not expose them. The project ships a plain, readable layout and a menu built from your top-level pages; restyle it in src/layouts/Base.astro.
  **Update:** the Spun theme, its menu and widgets were ported (see "Theme and content" below).
- **Secrets, API keys and auth settings.** Nothing from wp-config.php, plugin settings or logins is read. Re-enter any analytics or service keys the new site needs, and users and passwords do not carry over.
- **Your domain and DNS.** Your domain keeps pointing at WordPress until you change the DNS record yourself.

## Notes from this conversion

- 149 blocks did not convert cleanly to Markdown (tables, embeds, galleries, page-builder layouts) and were kept as HTML inside the Markdown files, so nothing is lost. They may look plainer without your theme's styles.
- The 51 password-protected posts are not part of the site (decided 2026-12-19): their old URLs return a 404.

## Comments (added after the first conversion)

- `npm run import:comments -- path/to/export.xml` reads the WordPress XML export
  (Tools, then Export) and writes one JSON file per post in `src/data/comments/`,
  named by the post's `wordpressId`.
- 677 approved comments on 175 published posts. Pingbacks, comments on the 51
  password-protected posts (left out of the site on purpose) and
  the 8 comments on drafts or private posts are left out.
- Email addresses, IPs and user agents are never written: only author name, author
  website, date, content and the reply link.
- The XML export itself is not committed: it holds commenters' emails and the
  content of drafts and password-protected posts.

## Why this converter and not wordpress-export-to-markdown

Both were run on the same export. wordpress-export-to-markdown reads the raw post
source, so the 66 `[gallery]` shortcodes stay as plain text, line breaks inside
paragraphs are merged, categories come out as slugs and there is no permalink. It
also needs the live site to download images. The REST API conversion kept here has
the rendered galleries, the real permalinks and 1421 local images.

## Theme and content (step 2)

- Post and page bodies are rebuilt from the XML export by
  `npm run import:content -- export.xml` (scripts/import-wordpress.mjs): the
  original HTML goes through wpautop, a light wptexturize, smilies and the
  `[gallery]` shortcode, so image sizes, alignment and paragraph styles are the
  ones WordPress showed. The front matter of the first conversion is kept.
- The Spun theme is ported in `src/styles/spun.css` with the blog's settings
  (Overlock font, background picture). No jQuery: the menu, the "+" widgets
  button and the comment counter use a few lines of plain JavaScript.
- Round grid thumbnails are generated before each build by
  `scripts/make-thumbs.mjs` (not committed).
- URLs kept: posts, pages, `/page/N/`, categories, tags and date archives
  (`/2013/`, `/2013/04/`, `/2013/04/14/`), each with its own pages of 20 posts.
- Dates in URLs are read from the permalink: the blog's time zone changed over
  the years, so recomputing them from the post date would move some posts.
- About 400 images used by the posts were not downloaded by the first
  conversion, nor the background picture. `node scripts/fetch-missing-images.mjs`
  fetches them from the old site; it must run on a machine that can reach it.
