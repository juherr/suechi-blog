import rss from '@astrojs/rss';
import type { APIRoute } from 'astro';
import site from '../data/site.json';
import { allPosts } from '../lib/content';

export const GET: APIRoute = async (context) => {
  const posts = (await allPosts()).slice(0, 50);
  return rss({
    title: site.name,
    description: site.description || site.name,
    site: context.site ?? site.home,
    items: posts.map((post) => ({
      title: post.data.title,
      pubDate: post.data.date,
      description: post.data.excerpt,
      link: post.data.permalink,
      categories: [...post.data.categories, ...post.data.tags],
    })),
  });
};
