import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { glob } from 'astro/loaders';

// One schema for posts and pages. These are the frontmatter fields the
// converter writes; add your own as you need them.
const entry = z.object({
  title: z.string(),
  date: z.coerce.date(),
  updated: z.coerce.date().optional(),
  slug: z.string(),
  // The URL this entry is built at. It matches the WordPress URL.
  permalink: z.string(),
  categories: z.array(z.string()).default([]),
  tags: z.array(z.string()).default([]),
  excerpt: z.string().optional(),
  featuredImage: z.string().optional(),
  featuredImageAlt: z.string().optional(),
  wordpressId: z.number().optional(),
  // Set on the page WordPress used as the blog index: it lists the posts.
  postsIndex: z.boolean().optional(),
});

// Entries are keyed by file name, so two pages may share a WordPress slug.
const folder = (name: string) =>
  glob({
    pattern: '**/*.md',
    base: './src/content/' + name,
    generateId: ({ entry }) => entry.replace(/\.md$/, ''),
  });

export const collections = {
  posts: defineCollection({ loader: folder('posts'), schema: entry }),
  pages: defineCollection({ loader: folder('pages'), schema: entry }),
};
