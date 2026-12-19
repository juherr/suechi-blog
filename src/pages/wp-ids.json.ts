// Map of WordPress ids to permalinks, read by the home page to send old
// links such as /?p=123 or /?page_id=45 to the right post.
import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';

export const GET: APIRoute = async () => {
  const entries = [...(await getCollection('posts')), ...(await getCollection('pages'))];
  const map = Object.fromEntries(
    entries.flatMap((e) => (e.data.wordpressId ? [[e.data.wordpressId, e.data.permalink]] : [])),
  );
  return new Response(JSON.stringify(map), { headers: { 'Content-Type': 'application/json' } });
};
