/* Application behavior. Motion is an optional enhancement in motion.js. */
'use strict';
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const cards = $$('.project-card');
let currentProjectIndex = 0;
let projectAnimation;
let lightboxAnimation;
let lightboxOrigin;
const mediaReduced = matchMedia('(prefers-reduced-motion: reduce)');
const canAnimate = () => !!window.gsap && !mediaReduced.matches && !document.body.classList.contains('motion-reduced');
const motion = () => window.PortfolioMotion;
document.addEventListener('portfolio:motionchange', event => {
    if (!event.detail.reduced) return;
    projectAnimation?.progress(1).kill();
    lightboxAnimation?.progress(1).kill();
    $$('.project-gallery-carousel').forEach(gallery => gallery._animation?.progress(1).kill());
});

function setMenu(open, restoreFocus = false) {
    $('#nav').classList.toggle('active', open);
    // Closing can finish visually while its links stop accepting interaction.
    $('#nav').inert = !open && matchMedia('(max-width: 768px)').matches;
    $('#menuToggle').setAttribute('aria-expanded', String(open));
    $('#menuToggle').setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
    if (restoreFocus) $('#menuToggle').focus();
}
$('#menuToggle').addEventListener('click', () => setMenu(!$('#nav').classList.contains('active')));
document.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
        if ($('#lightbox').classList.contains('active')) closeLightbox();
        else if ($('#nav').classList.contains('active')) setMenu(false, true);
    }
});
matchMedia('(min-width: 769px)').addEventListener('change', () => setMenu(false));
document.addEventListener('click', event => { if (!event.target.closest('.header')) setMenu(false); });

function applyTheme(dark) {
    document.body.classList.toggle('dark-mode', dark);
    document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
    $('#themeToggle').setAttribute('aria-pressed', String(dark));
    $('#themeToggle').setAttribute('aria-label', dark ? 'Ativar tema claro' : 'Ativar tema escuro');
}
let savedTheme;
try { savedTheme = localStorage.getItem('theme'); } catch { /* Use system theme. */ }
applyTheme(savedTheme ? savedTheme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches);
$('#themeToggle').addEventListener('click', () => {
    const dark = !document.body.classList.contains('dark-mode');
    applyTheme(dark);
    try { localStorage.setItem('theme', dark ? 'dark' : 'light'); } catch { /* Storage can be denied. */ }
});

function syncProjects() {
    cards.forEach((card, index) => {
        const active = index === currentProjectIndex;
        card.classList.toggle('active', active);
        card.inert = !active;
        card.setAttribute('aria-hidden', String(!active));
    });
    $$('.project-indicator').forEach((indicator, index) => {
        indicator.classList.toggle('active', index === currentProjectIndex);
        indicator.setAttribute('aria-pressed', String(index === currentProjectIndex));
    });
    const indicators = $('#projectIndicators');
    const selected = $$('.project-indicator')[currentProjectIndex];
    if (selected && indicators.scrollWidth > indicators.clientWidth) {
        indicators.scrollTo({ left: selected.offsetLeft - indicators.offsetLeft - indicators.clientWidth / 2 + selected.offsetWidth / 2, behavior: canAnimate() ? 'smooth' : 'instant' });
    }
}
function transitionToProject(index, direction = 1) {
    if (!cards[index] || index === currentProjectIndex) return;
    // Rapid input resolves the previous composition before accepting the latest.
    projectAnimation?.progress(1).kill();
    const outgoing = cards[currentProjectIndex];
    const incoming = cards[index];
    const transferFocus = outgoing.contains(document.activeElement);
    currentProjectIndex = index;
    syncProjects();
    if (transferFocus) $$('.project-indicator')[index]?.focus({ preventScroll: true });
    $('#projectAnnouncement').textContent = `${index + 1} de ${cards.length}: ${$('.project-title', incoming).textContent}`;
    if (!canAnimate()) return;
    const leaving = projectMotionElements(outgoing).reverse();
    const arriving = projectMotionElements(incoming);
    // Each object gets its own beat, including individual tags and buttons.
    // Bound the cascade for denser projects without merging them into a group.
    const exitStep = Math.min(0.03, 0.27 / Math.max(1, leaving.length - 1));
    const enterStep = Math.min(0.065, 0.65 / Math.max(1, arriving.length - 1));
    const swapAt = (leaving.length - 1) * exitStep + 0.22;
    const travel = motion()?.tokens.distance.reveal || 20;
    const restingOpacity = new Map(arriving.map(element => [element, Number(getComputedStyle(element).opacity)]));
    outgoing.classList.add('is-exiting');
    incoming.classList.add('is-entering');
    gsap.set(incoming, { autoAlpha: 0 });
    gsap.set(arriving, {
        autoAlpha: 0, y: travel * 1.5, x: direction * 8,
        scale: 0.94, rotation: direction * 1.5, transformOrigin: '50% 65%'
    });
    projectAnimation = gsap.timeline({
        onComplete: () => {
            outgoing.classList.remove('is-exiting');
            incoming.classList.remove('is-entering');
            gsap.set([outgoing, incoming], { clearProps: 'transform,opacity,visibility,clipPath,zIndex' });
            gsap.set([...leaving, ...arriving], { clearProps: 'transform,opacity,visibility,transformOrigin' });
        }
    });
    leaving.forEach((element, order) => {
        const at = order * exitStep;
        // Anticipation, then a small jump out. The card frame stays still.
        projectAnimation.to(element, {
            y: -7, scale: 1.025, rotation: -direction,
            duration: 0.075, ease: 'power2.out'
        }, at).to(element, {
            y: travel * 1.3, x: -direction * 10, scale: 0.9,
            rotation: direction * 2, opacity: 0,
            duration: 0.145, ease: 'back.in(1.7)'
        }, at + 0.075);
    });
    projectAnimation.set(outgoing, { autoAlpha: 0 }, swapAt)
        .set(incoming, { autoAlpha: 1 }, swapAt)
        .call(() => incoming.classList.remove('is-entering'), [], swapAt);
    arriving.forEach((element, order) => {
        const at = swapAt + order * enterStep;
        // Separate opacity from the spring so text becomes readable promptly
        // while each object overshoots and settles into its final position.
        projectAnimation.to(element, {
            autoAlpha: restingOpacity.get(element), duration: 0.12, ease: 'power2.out'
        }, at).to(element, {
            y: 0, x: 0, scale: 1, rotation: 0,
            duration: 0.55, ease: 'elastic.out(1,0.48)'
        }, at);
    });
}
function changeProject(direction) { transitionToProject((currentProjectIndex + direction + cards.length) % cards.length, direction); }
function setProject(index) { transitionToProject(index, index >= currentProjectIndex ? 1 : -1); }
function projectMotionElements(card) {
    // Hierarchy first, finishing with the smaller labels and each CTA.
    // Never select a wrapper together with its animated descendants.
    return ['.project-count', '.project-title', '.project-status-badge',
        '.project-description', '.project-number-display', '.project-gallery-carousel',
        '.project-info-icon', '.tag', '.project-buttons .btn']
        .flatMap(selector => $$(selector, card));
}
syncProjects();

function transitionGallerySlide(carousel, index, direction = 1) {
    const slides = $$('.gallery-item', carousel);
    const outgoing = $('.gallery-item.active', carousel);
    const incoming = slides[index];
    if (!incoming || incoming === outgoing) return;
    carousel._animation?.progress(1).kill();
    slides.forEach((slide, i) => {
        slide.classList.toggle('active', i === index);
        slide.inert = i !== index;
        slide.setAttribute('aria-hidden', String(i !== index));
    });
    $$('.gallery-dot', carousel).forEach((dot, i) => {
        dot.classList.toggle('active', i === index);
        dot.setAttribute('aria-pressed', String(i === index));
    });
    if (canAnimate()) carousel._animation = gsap.fromTo(incoming,
        { clipPath: direction > 0 ? 'inset(0 0 0 100%)' : 'inset(0 100% 0 0)', x: direction * 12 },
        { clipPath: 'inset(0 0 0 0)', x: 0, duration: 0.4, ease: 'power3.out', clearProps: 'clipPath,transform' });
}
function changeSlide(direction, button) {
    const carousel = button.closest('.project-gallery-carousel');
    const slides = $$('.gallery-item', carousel);
    const index = slides.indexOf($('.gallery-item.active', carousel));
    transitionGallerySlide(carousel, (index + direction + slides.length) % slides.length, direction);
}
function setSlide(index, button) {
    const carousel = button.closest('.project-gallery-carousel');
    transitionGallerySlide(carousel, index, index >= $$('.gallery-item', carousel).indexOf($('.gallery-item.active', carousel)) ? 1 : -1);
}
$$('.gallery-item').forEach(slide => { slide.inert = !slide.classList.contains('active'); });
$$('.gallery-open').forEach(button => button.addEventListener('click', () => {
    const image = $('img', button);
    openLightbox(image.getAttribute('src'), image.alt);
}));

function openLightbox(src, alt) {
    const lightbox = $('#lightbox');
    lightboxAnimation?.progress(1).kill();
    lightboxOrigin = document.activeElement;
    $('#lightboxImage').src = src;
    $('#lightboxImage').alt = alt;
    lightbox.classList.add('active');
    lightbox.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    motion()?.pauseScroll(true);
    $$('body > :not(#lightbox):not(script):not(.motion-cursor):not(.motion-curtain)').forEach(el => { el.inert = true; });
    $('.lightbox-close').focus({ preventScroll: true });
    if (canAnimate()) lightboxAnimation = gsap.timeline()
        .fromTo(lightbox, { opacity: 0 }, { opacity: 1, duration: 0.18 })
        .fromTo($('#lightboxImage'), { y: 20, scale: 0.96, clipPath: 'inset(10% 0 10% 0)' },
            { y: 0, scale: 1, clipPath: 'inset(0 0 0 0)', duration: 0.4, ease: 'power3.out', clearProps: 'transform,clipPath' }, 0);
}
function closeLightbox() {
    const lightbox = $('#lightbox');
    if (!lightbox.classList.contains('active')) return;
    lightboxAnimation?.progress(1).kill();
    const finish = () => {
        lightbox.classList.remove('active');
        lightbox.style.opacity = '';
        lightbox.setAttribute('aria-hidden', 'true');
        document.body.style.overflow = '';
        $$('body > [inert]').forEach(el => { el.inert = false; });
        motion()?.pauseScroll(false);
        lightboxOrigin?.focus({ preventScroll: true });
    };
    if (canAnimate()) lightboxAnimation = gsap.to(lightbox, { opacity: 0, duration: 0.18, onComplete: finish });
    else finish();
}
$('#lightbox').addEventListener('keydown', event => {
    if (event.key === 'Tab') { event.preventDefault(); $('.lightbox-close').focus(); }
});
$('#projectsCarousel').addEventListener('keydown', event => {
    if (event.target.matches('input, textarea, select') || event.altKey || event.ctrlKey || event.metaKey) return;
    const gallery = event.target.closest('.project-gallery-carousel');
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        const direction = event.key === 'ArrowRight' ? 1 : -1;
        if (gallery) changeSlide(direction, $('.gallery-next', gallery));
        else changeProject(direction);
    }
});
// Swipes are local. Vertical scrolling and interactive controls stay native.
let swipeStart;
$('#projectsCarousel').addEventListener('pointerdown', event => {
    if (event.pointerType === 'touch' && !event.target.closest('a,button,.project-content')) swipeStart = { x: event.clientX, y: event.clientY };
}, { passive: true });
$('#projectsCarousel').addEventListener('pointerup', event => {
    if (!swipeStart) return;
    const dx = event.clientX - swipeStart.x;
    const dy = event.clientY - swipeStart.y;
    swipeStart = null;
    if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.5) changeProject(dx < 0 ? 1 : -1);
}, { passive: true });
$('#projectsCarousel').addEventListener('pointercancel', () => { swipeStart = null; });

const form = $('#contactForm');
const submitButton = $('button[type="submit"]', form);
const submitLabel = submitButton.textContent.trim();
const formStatus = $('#formStatus');
form.addEventListener('input', event => {
    if (!event.target.matches('input:not([type="hidden"]), textarea')) return;
    event.target.closest('.form-group')?.classList.toggle('is-filled', !!event.target.value.trim());
    if (event.target.validity.valid) event.target.removeAttribute('aria-invalid');
});
form.addEventListener('invalid', event => {
    event.target.setAttribute('aria-invalid', 'true');
    if (canAnimate()) gsap.fromTo(event.target, { x: -4 }, { x: 0, duration: 0.25, ease: 'elastic.out(1,0.4)', clearProps: 'transform' });
}, true);
form.addEventListener('submit', async event => {
    if (!window.fetch) return; // Keep the native HTML action as fallback.
    event.preventDefault();
    if (submitButton.disabled) return;
    submitButton.disabled = true;
    submitButton.setAttribute('aria-busy', 'true');
    submitButton.dataset.state = 'loading';
    submitButton.textContent = 'Enviando...';
    formStatus.textContent = 'Enviando sua mensagem.';
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);
    try {
        const endpoint = new URL(form.action);
        endpoint.pathname = '/ajax' + endpoint.pathname;
        const data = new FormData(form);
        data.delete('_next');
        const response = await fetch(endpoint, { method: 'POST', body: data, headers: { Accept: 'application/json' }, signal: controller.signal });
        const result = await response.json();
        if (!response.ok || ![true, 'true'].includes(result.success)) throw new Error('Submission not confirmed');
        form.reset();
        $$('.is-filled', form).forEach(group => group.classList.remove('is-filled'));
        submitButton.dataset.state = 'success';
        submitButton.textContent = 'Mensagem enviada ✓';
        formStatus.textContent = 'Mensagem enviada com sucesso. Obrigado pelo contato!';
    } catch {
        submitButton.dataset.state = 'error';
        submitButton.textContent = 'Tentar novamente ↗';
        formStatus.textContent = 'Não foi possível confirmar o envio. Seus dados foram preservados. Tente novamente ou use os outros canais.';
    } finally {
        clearTimeout(timeout);
        submitButton.disabled = false;
        submitButton.removeAttribute('aria-busy');
    }
});
form.addEventListener('input', () => {
    if (submitButton.dataset.state !== 'loading') { submitButton.textContent = submitLabel; delete submitButton.dataset.state; }
});
window.addEventListener('pageshow', () => {
    if (submitButton.dataset.state === 'loading') { submitButton.disabled = false; submitButton.textContent = submitLabel; }
});
document.addEventListener('click', event => { if (event.target.closest('[aria-disabled="true"]')) event.preventDefault(); });
$('[data-footer-year]').textContent = new Date().getFullYear();
document.body.classList.add('portfolio-ready');
try { window.PortfolioMotion?.init(); } catch (error) {
    window.PortfolioMotion?.destroy();
    console.error('Motion enhancement unavailable:', error);
}
