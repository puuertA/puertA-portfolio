import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import { renderContent, renderProjects, escapeHTML } from '../scripts/render.mjs';

const html = await readFile('index.html', 'utf8');
const { projects } = JSON.parse(await readFile('projects.json', 'utf8'));
const { techStacks } = JSON.parse(await readFile('technologies.json', 'utf8'));

test('the checked-in static fallback contains the current JSON content', () => {
    assert.equal(renderContent(html, projects, techStacks), html);
    assert.equal((html.match(/data-project-index=/g) || []).length, projects.length);
    for (const project of projects) {
        assert.ok(html.includes(escapeHTML(project.title)));
        assert.ok(html.includes(escapeHTML(project.description)));
    }
    for (const stack of techStacks) for (const tech of stack.technologies) assert.ok(html.includes(`data-tech-name="${escapeHTML(tech.name)}"`));
});
test('project data is escaped in text and attributes', () => {
    const result = renderProjects([{ ...projects[0], title: '<script>alert("x")</script>', description: '<img onerror="alert(1)">', info: '"<&' }]);
    assert.ok(!result.includes('<script>'));
    assert.ok(result.includes('&lt;script&gt;'));
    assert.ok(result.includes('&quot;&lt;&amp;'));
});
test('local runtime scripts and image resources exist', async () => {
    const files = new Set([...html.matchAll(/(?:src|href)="([^"#]+)"/g)].map(match => match[1].split('?')[0]).filter(path => !/^(https?:|mailto:)/.test(path)));
    await Promise.all([...files].map(path => access(path)));
});
test('gallery controls are keyboard buttons; unavailable project links are explicit', () => {
    assert.ok(!html.includes('<span class="gallery-dot'));
    assert.ok(!html.includes('onclick=\'openLightbox'));
    assert.equal((html.match(/aria-disabled="true"/g) || []).length, projects.flatMap(p => p.buttons).filter(b => b.url === '#').length);
    assert.ok(!html.includes('site-booting'));
    assert.ok(!html.includes('id="loadingScreen"'));
});
