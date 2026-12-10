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

export function renderFeaturedProjects(projects) {
  const featured = projects.filter(project => project.featured && (project.cover || project.images?.length));
  return featured.map((project, index) => {
    const cover = project.cover || project.images[0];
    const number = String(index + 1).padStart(2, '0');
    const next = featured[index + 1];
    const links = project.buttons.filter(button => button.url && button.url !== '#');
    return `<article class="featured-scene ${index % 2 ? 'featured-scene--reverse' : ''}" id="featured-${escapeHTML(project.id)}" aria-labelledby="featured-title-${escapeHTML(project.id)}" data-featured-project="${escapeHTML(project.id)}">
      <h3 class="sr-only" id="featured-title-${escapeHTML(project.id)}">${escapeHTML(project.title)}</h3>
      <div class="featured-stage">
        <span class="featured-ordinal" aria-hidden="true">${number}</span>
        <div class="featured-intro" aria-hidden="true">
          <span class="featured-eyebrow">${number} / ${String(featured.length).padStart(2, '0')} — EM DESTAQUE</span>
          <p class="featured-title">${escapeHTML(project.title)}</p>
          <span class="featured-category">${project.tags.slice(0, 3).map(tag => escapeHTML(tag.name)).join(' / ')}</span>
        </div>
        <div class="featured-window">
          <button type="button" class="featured-image-action" data-cursor="VER" aria-label="Ampliar ${escapeHTML(cover.alt)}" onclick="openLightbox(this.querySelector('img').src, this.querySelector('img').alt)">
            <img class="featured-image" src="${escapeHTML(cover.src)}" alt="${escapeHTML(cover.alt)}" width="${cover.width || 1280}" height="${cover.height || 800}" loading="lazy" decoding="async">
            <span class="featured-image-index" aria-hidden="true">${number} / ${escapeHTML(project.title)} ↗</span>
          </button>
        </div>
        <div class="featured-panel">
          <span class="featured-detail-index" data-featured-detail>${number} / ${String(featured.length).padStart(2, '0')}</span>
          <div class="featured-detail-mask"><p class="featured-panel-title" data-featured-detail aria-hidden="true">${escapeHTML(project.title)}</p></div>
          <p class="featured-description" data-featured-detail>${escapeHTML(project.description)}</p>
          <div class="featured-tags" aria-label="Tecnologias">${project.tags.map(tag => `<span class="featured-tag ${escapeHTML(tag.class)}" data-featured-detail>${escapeHTML(tag.name)}</span>`).join('')}</div>
          ${project.info ? `<p class="featured-project-note" data-featured-detail>${escapeHTML(project.info)}</p>` : ''}
          ${links.length ? `<div class="featured-links">${links.map(button => `<a class="featured-link" href="${escapeHTML(button.url)}" ${button.target ? `target="${escapeHTML(button.target)}" rel="noopener noreferrer"` : ''} data-featured-detail>${escapeHTML(button.text)} <span aria-hidden="true">↗</span></a>`).join('')}</div>` : ''}
        </div>
        <div class="featured-scroll-cue" aria-hidden="true"><span>ROLE PARA EXPLORAR</span><span>↓</span></div>
        <div class="featured-progress" aria-hidden="true"><span></span></div>
        <a class="featured-next" href="${next ? `#featured-${escapeHTML(next.id)}` : '#lista-projetos'}" data-skip-motion>
          <span>${next ? 'A SEGUIR' : 'CONTINUE EXPLORANDO'}</span><strong>${next ? escapeHTML(next.title) : 'Todos os projetos'}</strong><span aria-hidden="true">↘</span>
        </a>
      </div>
    </article>`;
  }).join('\n').replace(/[\t ]+$/gm, '');
}

export function renderContent(html, projects, stacks) {
  const regions = {
    featured: renderFeaturedProjects(projects),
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
