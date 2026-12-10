import { readFile, writeFile, mkdir, cp } from 'node:fs/promises';
import { renderContent } from './render.mjs';
const html = await readFile('index.html', 'utf8');
const { projects } = JSON.parse(await readFile('projects.json', 'utf8'));
const { techStacks } = JSON.parse(await readFile('technologies.json', 'utf8'));
const result = renderContent(html, projects, techStacks);
if (process.argv.includes('--source')) await writeFile('index.html', result);
await mkdir('dist', { recursive: true });
await writeFile('dist/index.html', result);
for (const file of ['styles.css', 'motion.css', 'featured-projects.css', 'script.js', 'motion.js', 'featured-projects.js', 'projects.json', 'technologies.json', 'resources']) {
  await cp(file, `dist/${file}`, { recursive: true });
}
console.log(`Built static portfolio: ${projects.length} projects, ${techStacks.length} technology groups → dist/`);
