import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const blog = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/blog' }),
  schema: z.object({
    title: z.string(),
    pubDate: z.date(),
    author: z.string().optional(),
    category: z.string().optional(),
    description: z.string().optional(),
    image: z.string().optional(),
    thumbnail: z.string().optional(),
  }),
});

export const collections = { blog };
