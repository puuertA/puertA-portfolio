// JSON remains the content source. Render at build time so a failed script or CDN
// never removes projects or technologies from the document.
export const escapeHTML = (value) => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));

export function renderProjects(projects) {
  return projects.map((project, index) => {
    const number = String(index + 1).padStart(2, '0');
    const gallery = project.images.length ? `<div class="project-gallery-carousel">
      <button class="gallery-nav gallery-prev" onclick="changeSlide(-1, this)" aria-label="Imagem anterior">‹</button>
      <div class="gallery-slides">${project.images.map((img, i) => `<div class="gallery-item ${i === 0 ? 'active' : ''}"><button type="button" class="gallery-open" data-cursor="VER" aria-label="Ampliar ${escapeHTML(img.alt)}"><img src="${escapeHTML(img.src)}" alt="${escapeHTML(img.alt)}" class="gallery-image" loading="lazy" decoding="async" width="1280" height="720"></button></div>`).join('')}</div>
      <button class="gallery-nav gallery-next" onclick="changeSlide(1, this)" aria-label="Próxima imagem">›</button>
      <div class="gallery-dots">${project.images.map((_, i) => `<button type="button" class="gallery-dot ${i === 0 ? 'active' : ''}" onclick="setSlide(${i}, this)" aria-label="Imagem ${i + 1}" aria-pressed="${i === 0}"></button>`).join('')}</div></div>` : '';
    return `<article class="project-card ${index === 0 ? 'active' : ''} ${gallery ? 'has-gallery' : ''}" data-project-index="${number}" aria-labelledby="project-${escapeHTML(project.id)}">
      ${project.info ? `<div class="project-info-icon" tabindex="0" role="note" aria-label="Informação sobre o projeto" aria-describedby="info-${escapeHTML(project.id)}"><span aria-hidden="true">i</span><div class="project-info-tooltip" role="tooltip" id="info-${escapeHTML(project.id)}">${escapeHTML(project.info)}</div></div>` : ''}
      <div class="project-header"><div class="project-header-left"><span class="project-count">${number} / ${String(projects.length).padStart(2, '0')}</span><h3 class="project-title" id="project-${escapeHTML(project.id)}">${escapeHTML(project.title)}</h3><div class="project-tags">${project.tags.map(tag => `<span class="tag ${escapeHTML(tag.class)}"><span class="tag-label">${escapeHTML(tag.name)}</span></span>`).join('')}</div></div>
      <span class="project-status-badge ${project.status === 'finished' ? 'finished' : 'in-development'}">${project.status === 'finished' ? '✓ Finalizado' : '⚙ Em Desenvolvimento'}</span></div>
      <div class="project-content" data-lenis-prevent><div class="project-copy"><p class="project-description">${escapeHTML(project.description)}</p><span class="project-number-display" aria-hidden="true">${number}</span></div>${gallery}</div>
      <div class="project-buttons">${project.buttons.map(btn => `<a href="${escapeHTML(btn.url)}" ${btn.target ? `target="${escapeHTML(btn.target)}" rel="noopener noreferrer"` : ''} class="btn ${escapeHTML(btn.class)}" ${btn.url === '#' ? 'aria-disabled="true"' : ''}><span class="project-button-label">${escapeHTML(btn.text)}</span><span class="project-button-arrow" aria-hidden="true">→</span></a>`).join('')}</div></article>`;
  }).join('\n').replace(/[\t ]+$/gm, '');
}

export function renderTechnologies(stacks) {
  return stacks.map((stack, index) => `<div class="tech-stack"><div class="tech-stack-header"><span class="tech-stack-index">${String(index + 1).padStart(2, '0')}</span><h3 class="tech-stack-title">${escapeHTML(stack.title)}</h3></div><div class="tech-list">${stack.technologies.map(tech => `<div class="tech-item" title="${escapeHTML(tech.name)} - ${tech.level}/100" data-tech-name="${escapeHTML(tech.name)}"><span class="tech-icon"><i class="${escapeHTML(tech.icon)}" aria-hidden="true"></i></span><span class="tech-name">${escapeHTML(tech.name)}</span><span class="tech-level">${tech.level}/100</span></div>`).join('')}</div></div>`).join('\n');
}

export function renderContent(html, projects, stacks) {
  const regions = {
    projects: renderProjects(projects),
    indicators: projects.map((p, i) => `<button type="button" class="project-indicator ${i === 0 ? 'active' : ''}" onclick="setProject(${i})" aria-label="Abrir projeto ${escapeHTML(p.title)}" aria-pressed="${i === 0}">${String(i + 1).padStart(2, '0')}</button>`).join('\n'),
    technologies: renderTechnologies(stacks)
  };
  for (const [key, value] of Object.entries(regions)) {
    const pattern = new RegExp(`<!-- ${key}:start -->[\\s\\S]*?<!-- ${key}:end -->`);
    if (!pattern.test(html)) throw new Error(`Missing content region: ${key}`);
    html = html.replace(pattern, () => `<!-- ${key}:start -->\n${value}\n<!-- ${key}:end -->`);
  }
  return html.replace(/SELEÇÃO \/ \d+/, `SELEÇÃO / ${String(projects.length).padStart(2, '0')}`)
    .replace(/--project-count: \d+/, `--project-count: ${projects.length}`);
}
