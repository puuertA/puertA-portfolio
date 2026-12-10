/* One optional motion controller: CSS owns hover/press, WAAPI owns one-shot
 * reveals, GSAP owns curtains/scroll compositions. Each uses a separate layer. */
(() => {
    'use strict';
    const one = (s, root = document) => root.querySelector(s);
    const all = (s, root = document) => [...root.querySelectorAll(s)];
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const desktop = matchMedia('(min-width: 901px) and (hover: hover) and (pointer: fine)');
    const fine = matchMedia('(hover: hover) and (pointer: fine)');
    const animations = new Set();
    const seen = new WeakSet();
    let controller, observer, scrollContext, lenis, raf = 0, scrollFrame = 0, initialFrame = 0;
    let curtain, panels, label, routeTimeline, routeVersion = 0;
    let cursor, progress, active = false, isReduced = reduced.matches;
    let magnetic, magneticRect, previousTime = 0, pointerVisible = false;
    let layoutDirty = true, sectionOffsets = [], documentHeight = 1;
    const pointer = { x: -100, y: -100, tx: -100, ty: -100 };
    const tokens = { duration: {}, ease: {}, distance: {}, stagger: 0.045 };

    // Evaluate the CSS cubic curve, rather than maintaining a second set of eases.
    function cubicBezier(x1, y1, x2, y2) {
        const sample = (t, a, b) => 3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t * t * b + t ** 3;
        return x => {
            if (x <= 0 || x >= 1) return x;
            let low = 0, high = 1, t = x;
            for (let i = 0; i < 14; i++) {
                const value = sample(t, x1, x2);
                if (Math.abs(value - x) < 0.00001) break;
                if (value < x) low = t; else high = t;
                t = (low + high) / 2;
            }
            return sample(t, y1, y2);
        };
    }
    function readTokens() {
        const styles = getComputedStyle(document.documentElement);
        for (const key of ['instant', 'fast', 'normal', 'medium', 'slow', 'cinematic']) {
            tokens.duration[key] = parseFloat(styles.getPropertyValue(`--motion-${key}`)) / 1000;
        }
        for (const key of ['reveal', 'page', 'bounce', 'hover']) {
            const css = styles.getPropertyValue(`--ease-${key}`).trim();
            tokens.ease[key] = cubicBezier(...css.match(/[\d.]+/g).map(Number));
            tokens.ease[`${key}CSS`] = css;
        }
        for (const key of ['small', 'reveal', 'card']) tokens.distance[key] = parseFloat(styles.getPropertyValue(`--motion-distance-${key}`));
        tokens.stagger = parseFloat(styles.getPropertyValue('--motion-stagger')) / 1000;
        tokens.characterStagger = parseFloat(styles.getPropertyValue('--motion-character-stagger')) / 1000 || 0.028;
    }
    function listen(target, type, callback, options = {}) {
        target.addEventListener(type, callback, { ...options, signal: controller.signal });
    }
    function animate(element, frames, options = {}) {
        if (isReduced || !element.animate) return;
        const animation = element.animate(frames, {
            duration: tokens.duration.slow * 1000,
            easing: tokens.ease.revealCSS,
            ...options
        });
        animations.add(animation);
        animation.finished.catch(() => {}).finally(() => animations.delete(animation));
        return animation;
    }

    function splitTitle(title) {
        if (one('.motion-text', title)) return;
        const text = title.textContent.trim();
        const accessible = document.createElement('span');
        accessible.className = 'sr-only'; accessible.textContent = text;
        const visual = document.createElement('span');
        visual.className = 'motion-text'; visual.setAttribute('aria-hidden', 'true');
        const segmenter = typeof Intl.Segmenter === 'function'
            ? new Intl.Segmenter('pt-BR', { granularity: 'grapheme' }) : null;
        text.split(/(\s+)/).forEach(word => {
            if (/^\s+$/.test(word)) visual.append(document.createTextNode(word));
            else {
                const mask = document.createElement('span'); mask.className = 'motion-word-mask';
                const inner = document.createElement('span'); inner.className = 'motion-word';
                // Keep words intact for wrapping and accented letters intact for
                // animation. Only the visual copy is split for screen readers.
                const characters = segmenter ? [...segmenter.segment(word)].map(part => part.segment) : Array.from(word);
                characters.forEach(character => {
                    const letter = document.createElement('span');
                    letter.className = 'motion-character'; letter.textContent = character;
                    inner.append(letter);
                });
                mask.append(inner); visual.append(mask);
            }
        });
        title.replaceChildren(accessible, visual);
    }
    function fitTitleCharacters(title) {
        const size = parseFloat(getComputedStyle(title).fontSize);
        const measurements = all('.motion-word', title).map(word => {
            const sample = document.createElement('span');
            sample.className = 'motion-type-measure'; sample.textContent = word.textContent;
            sample.setAttribute('aria-hidden', 'true'); title.append(sample);
            return { sample, characters: all('.motion-character', word) };
        });
        const widths = [];
        let longestWord = 0;
        // Native caret positions retain the font's kerning. Independent inline
        // blocks otherwise widen words and can push a final letter to a new line.
        measurements.forEach(({ sample, characters }) => {
            const range = document.createRange();
            let offset = 0;
            range.setStart(sample.firstChild, 0); range.collapse(true);
            let left = range.getBoundingClientRect().left;
            const start = left;
            characters.forEach(character => {
                offset += character.textContent.length;
                range.setStart(sample.firstChild, offset); range.collapse(true);
                const right = range.getBoundingClientRect().left;
                widths.push({ character, width: (right - left) / size });
                left = right;
            });
            longestWord = Math.max(longestWord, (left - start) / size);
        });
        measurements.forEach(({ sample }) => sample.remove());
        title.style.setProperty('--motion-title-em-width', String(longestWord));
        widths.forEach(({ character, width }) => { character.style.inlineSize = `${width}em`; });
    }
    function reveal(element) {
        if (seen.has(element)) return;
        seen.add(element);
        const variant = element.dataset.reveal;
        const delay = Number(element.dataset.revealDelay || 0);
        if (variant === 'title') {
            const characters = all('.motion-character', element);
            const step = Math.min(tokens.characterStagger, 0.55 / Math.max(1, characters.length - 1));
            const afterCurtain = curtain?.classList.contains('is-running') ? 180 : 0;
            characters.forEach((character, i) => animate(character,
                [{ opacity: 0, transform: 'translateY(115%) rotate(6deg)' }, { opacity: 1, transform: 'translateY(0) rotate(0)' }],
                { duration: tokens.duration.medium * 1000, delay: afterCurtain + delay + i * step * 1000, fill: 'backwards' }));
        } else if (variant === 'image') {
            animate(element, [{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0 0)' }], { delay, duration: 650 });
        } else if (variant === 'sticker') {
            animate(element, [{ opacity: 0, transform: 'translateY(12px) rotate(-5deg) scale(.94)' }, { opacity: 1, transform: 'none' }], { delay, duration: 400, fill: 'backwards' });
        } else if (variant === 'rule') {
            animate(element, [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { delay, duration: 500 });
        } else {
            animate(element, [{ opacity: 0, transform: `translateY(${tokens.distance.reveal}px)` }, { opacity: 1, transform: 'none' }], { delay, fill: 'backwards', duration: variant === 'copy' ? 400 : 550 });
        }
    }
    function initReveals() {
        const titles = all('.section-title, .camera-title-line');
        titles.forEach(title => { splitTitle(title); fitTitleCharacters(title); title.dataset.reveal = 'title'; });
        document.fonts?.ready.then(() => { if (active) titles.forEach(fitTitleCharacters); });
        all('.camera-title-line').forEach((line, i) => { line.dataset.revealDelay = String(i * 100); });
        const groups = [
            ['.section-index, .section-note, .sobre-eyebrow, .academic-label, .academic-semester', 'sticker'],
            ['.sobre-content, .sobre-academic, .contato-form-container, .contato-social-container, .tech-stack, .projetos-carousel-wrapper', 'panel'],
            // Only the bitmap is masked. Clipping the wrapper cuts off stickers
            // and their shadows if hover starts before the entrance finishes.
            ['.sobre-image img', 'image'],
            ['.sobre-text p, .form-group, .social-card', 'copy'],
            ['.tech-item, .sobre-tags > span, .academic-coursework li', 'sticker'],
            ['.camera-topbar, .footer-grid', 'rule'],
            ['.camera-kicker', 'copy'],
            ['.camera-card', 'sticker']
        ];
        groups.forEach(([selector, type]) => all(selector).forEach((el, i) => {
            el.dataset.reveal = type;
            el.dataset.revealDelay = String(type === 'sticker' ? (i % 4) * 40 : 0);
        }));
        observer = new IntersectionObserver(entries => entries.forEach(entry => {
            if (!entry.isIntersecting) return;
            observer.unobserve(entry.target);
            reveal(entry.target);
        }), { threshold: 0.08, rootMargin: '0px 0px -5% 0px' });
        all('[data-reveal]').forEach(el => observer.observe(el));
    }
    function initRollingLinks() {
        all('.nav-link, .footer-meta a').forEach(link => {
            if (one('.rolling-mask', link)) return;
            const text = link.textContent.trim();
            const mask = document.createElement('span'); mask.className = 'rolling-mask';
            const original = document.createElement('span'); original.className = 'rolling-original'; original.textContent = text;
            const clone = document.createElement('span'); clone.className = 'rolling-clone'; clone.textContent = text; clone.setAttribute('aria-hidden', 'true');
            mask.append(original, clone); link.replaceChildren(mask);
        });
        all('.hero-actions .btn, .sobre-card-footer .btn, .btn-linkedin').forEach(button => {
            if (one('.magnetic-content', button)) return;
            const inner = document.createElement('span'); inner.className = 'magnetic-content';
            inner.append(...button.childNodes); button.append(inner);
            button.dataset.magnetic = '';
        });
    }

    function tick(time) {
        raf = 0;
        if (!active || document.hidden) return;
        const dt = previousTime ? Math.min(time - previousTime, 64) : 1000 / 60;
        previousTime = time;
        lenis?.raf(time);
        let moving = false;
        if (pointerVisible && desktop.matches && !isReduced) {
            const alpha = 1 - Math.pow(1 - 0.22, dt / (1000 / 60));
            pointer.x += (pointer.tx - pointer.x) * alpha;
            pointer.y += (pointer.ty - pointer.y) * alpha;
            cursor.style.transform = `translate3d(${pointer.x + 16}px, ${pointer.y + 16}px, 0)`;
            moving = Math.abs(pointer.tx - pointer.x) + Math.abs(pointer.ty - pointer.y) > 0.08;
        }
        if (lenis || moving) raf = requestAnimationFrame(tick);
    }
    function scheduleFrame() { if (!raf && !document.hidden) raf = requestAnimationFrame(tick); }
    function configureScroll() {
        lenis?.destroy(); lenis = null;
        if (!isReduced && desktop.matches && window.Lenis) {
            lenis = new Lenis({ lerp: 0.2, smoothWheel: true, syncTouch: false, wheelMultiplier: 1 });
            if (one('#lightbox.active')) lenis.stop();
            if (window.ScrollTrigger) lenis.on('scroll', ScrollTrigger.update);
            scheduleFrame();
        }
    }
    function clearMagnet() {
        if (magnetic) {
            magnetic.classList.remove('is-magnetized');
            magnetic.style.removeProperty('--magnet-x'); magnetic.style.removeProperty('--magnet-y');
        }
        magnetic = null;
    }
    function hideCursor() { pointerVisible = false; cursor?.classList.remove('is-visible'); clearMagnet(); }
    function initPointer() {
        cursor = document.createElement('div'); cursor.className = 'motion-cursor'; cursor.setAttribute('aria-hidden', 'true');
        document.body.append(cursor);
        listen(document, 'pointermove', event => {
            if (event.pointerType === 'touch' || !desktop.matches || isReduced || event.buttons || getSelection()?.isCollapsed === false) { hideCursor(); return; }
            pointer.tx = event.clientX; pointer.ty = event.clientY;
            if (!pointerVisible) { pointer.x = pointer.tx; pointer.y = pointer.ty; }
            pointerVisible = true; cursor.classList.add('is-visible');
            const target = event.target.closest('a, button, [data-cursor]');
            const state = target?.dataset.cursor || (target?.href?.includes('github.com') ? 'GITHUB' : target?.matches('.project-indicator, .project-nav') ? 'EXPLORAR' : target?.matches('a') ? 'ABRIR' : '');
            if (cursor.textContent !== state) { cursor.textContent = state; cursor.classList.toggle('has-label', !!state); }
            const button = event.target.closest('[data-magnetic]');
            if (button !== magnetic) {
                clearMagnet(); magnetic = button;
                if (magnetic) {
                    magneticRect = magnetic.getBoundingClientRect();
                    magnetic.classList.add('is-magnetized');
                }
            }
            if (magnetic) {
                magnetic.style.setProperty('--magnet-x', `${Math.max(-5, Math.min(5, (event.clientX - magneticRect.left - magneticRect.width / 2) * 0.09))}px`);
                magnetic.style.setProperty('--magnet-y', `${Math.max(-4, Math.min(4, (event.clientY - magneticRect.top - magneticRect.height / 2) * 0.09))}px`);
            }
            scheduleFrame();
        }, { passive: true });
        listen(document, 'pointerdown', hideCursor, { passive: true });
        listen(document.documentElement, 'pointerleave', hideCursor);
        listen(window, 'blur', hideCursor);
        listen(window, 'scroll', clearMagnet, { passive: true });
        listen(window, 'resize', hideCursor, { passive: true });
    }

    function initScrollComposition(refreshFeatured = true) {
        const featuredAnchor = refreshFeatured ? window.FeaturedProjects?.captureScroll() : null;
        scrollContext?.revert(); scrollContext = null;
        if (refreshFeatured) window.FeaturedProjects?.destroy();
        if (isReduced || !window.gsap || !window.ScrollTrigger) {
            if (refreshFeatured) window.FeaturedProjects?.init({ reduced: true, anchor: featuredAnchor });
            return;
        }
        gsap.registerPlugin(ScrollTrigger);
        scrollContext = gsap.context(() => {
            gsap.to('.hero-stage', { yPercent: -5, ease: 'none', scrollTrigger: { trigger: '#inicio', start: 'top top', end: 'bottom top', scrub: 0.25 } });
            if (desktop.matches) {
                // A short, optional desktop pin: all text stays present throughout.
                const timeline = gsap.timeline({ scrollTrigger: {
                    trigger: '#processo', start: 'top top', end: () => `+=${innerHeight * 0.65}`,
                    pin: '.camera-pin', scrub: 0.3, anticipatePin: 1, invalidateOnRefresh: true
                }});
                timeline.to('.camera-grid', { yPercent: -4, ease: 'none' }, 0)
                    .fromTo('.camera-progress-fill', { scaleY: 0, transformOrigin: 'bottom' }, { scaleY: 1, ease: 'none' }, 0)
                    .to('.camera-orbit-a', { y: -22, rotation: 10, ease: 'none' }, 0)
                    .to('.camera-orbit-b', { y: 18, rotation: 10, ease: 'none' }, 0);
            }
        });
        if (refreshFeatured) window.FeaturedProjects?.init({ reduced: isReduced, anchor: featuredAnchor });
    }

    const sections = () => all('section.section[id]');
    function updateScrollState() {
        scrollFrame = 0;
        const y = scrollY;
        // Measure geometry only when layout changes; scroll frames just compare
        // cached offsets and update compositor-friendly state.
        if (layoutDirty) {
            sectionOffsets = sections().map(element => ({ element, top: element.getBoundingClientRect().top + y }));
            documentHeight = document.documentElement.scrollHeight;
            layoutDirty = false;
        }
        const header = one('.header');
        header.classList.toggle('is-scrolled', y > 24);
        let current = sectionOffsets[0]?.element;
        sectionOffsets.forEach(section => { if (section.top <= y + 132) current = section.element; });
        if (innerHeight + y >= documentHeight - 4) current = one('#contato');
        all('.nav-link[href^="#"]').forEach(link => {
            const selected = link.hash === `#${current?.id}`;
            link.classList.toggle('active', selected);
            if (selected) link.setAttribute('aria-current', 'location'); else link.removeAttribute('aria-current');
        });
        progress.style.transform = `scaleX(${Math.max(0, Math.min(1, y / Math.max(1, documentHeight - innerHeight)))})`;
    }
    function savePosition() {
        history.replaceState({ ...history.state, portfolioScroll: scrollY }, '', location.href);
    }
    function destinationTop(element) {
        const top = element.getBoundingClientRect().top + scrollY;
        const offset = element.id === 'inicio' || element.id === 'processo' ? 0 : 110;
        return Math.max(0, top - offset);
    }
    function scrollToPosition(top, smooth = false) {
        if (lenis) lenis.scrollTo(top, { immediate: !smooth, duration: 0.5, force: true });
        else window.scrollTo({ top, behavior: smooth && !isReduced ? 'smooth' : 'instant' });
    }
    function focusSection(element) {
        const heading = one('h2', element) || element;
        heading.setAttribute('tabindex', '-1'); heading.focus({ preventScroll: true });
    }
    function navigate(element, options = {}) {
        if (!element) return;
        const version = ++routeVersion;
        const alreadyRunning = !!routeTimeline?.isActive();
        routeTimeline?.kill();
        const commit = () => {
            if (version !== routeVersion) return;
            if (!options.pop) {
                savePosition();
                if (location.hash !== `#${element.id}`) history.pushState({ portfolioScroll: destinationTop(element) }, '', `#${element.id}`);
            }
            scrollToPosition(Number.isFinite(options.top) ? options.top : destinationTop(element), options.smooth);
            focusSection(element);
            updateScrollState();
        };
        if (isReduced || !window.gsap || options.smooth) {
            curtain.classList.remove('is-running'); commit(); return;
        }
        curtain.classList.add('is-running');
        const title = one('.section-title, .camera-title, .hero-title', element);
        label.textContent = element.id === 'inicio' ? 'puertA' : element.id === 'processo' ? 'Processo' : title?.textContent.trim().replace(/\s+/g, ' ') || element.id;
        // Split headings contain an accessible copy; use that exact text once.
        if (title && element.id !== 'processo' && one('.sr-only', title)) label.textContent = one('.sr-only', title).textContent;
        // Reset the pixel translation parsed from CSS before using percentages;
        // otherwise GSAP can add both offsets and leave the old page uncovered.
        if (!alreadyRunning) gsap.set(panels, { y: 0, yPercent: 102 });
        const curtainText = [label, one('.curtain-index', curtain)];
        routeTimeline = gsap.timeline({ onComplete: () => {
            curtain.classList.remove('is-running');
            gsap.set(panels, { clearProps: 'transform' });
        }});
        routeTimeline.to(panels, { y: 0, yPercent: 0, duration: tokens.duration.normal, stagger: 0.025, ease: tokens.ease.page }, 0)
            .fromTo(curtainText, { y: 12, opacity: 0 }, { y: 0, opacity: 1, duration: 0.12 }, 0.24)
            .call(commit, [], 0.30)
            .to(panels, { yPercent: -102, duration: 0.28, stagger: 0.025, ease: tokens.ease.page }, 0.31)
            .to(curtainText, { y: -12, opacity: 0, duration: 0.12 }, 0.38);
    }
    function initNavigation() {
        curtain = document.createElement('div'); curtain.className = 'motion-curtain'; curtain.setAttribute('aria-hidden', 'true');
        curtain.innerHTML = '<div class="curtain-panel"></div><div class="curtain-panel"></div><div class="curtain-panel"></div><span class="curtain-index">puertA / PORTFÓLIO</span><span class="curtain-label"></span>';
        document.body.append(curtain); panels = all('.curtain-panel', curtain); label = one('.curtain-label', curtain);
        listen(document, 'click', event => {
            const link = event.target.closest('a[href^="#"]');
            if (!link || link.getAttribute('href') === '#' || link.hasAttribute('download') || link.target || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            const target = document.getElementById(decodeURIComponent(link.hash.slice(1)));
            if (!target) return;
            event.preventDefault();
            window.setMenu?.(false);
            navigate(target, { smooth: link.classList.contains('hero-scroll-indicator') || link.hasAttribute('data-skip-motion') });
        });
        listen(window, 'popstate', event => {
            const target = document.getElementById(location.hash.slice(1)) || one('#inicio');
            navigate(target, { pop: true, top: event.state?.portfolioScroll });
        });
        history.scrollRestoration = 'manual';
        listen(window, 'pagehide', savePosition);
        listen(window, 'pageshow', event => { if (event.persisted) { lenis?.resize(); updateScrollState(); } });
    }
    function configureMotion(event) {
        isReduced = event?.matches ?? reduced.matches;
        document.body.classList.toggle('motion-reduced', isReduced);
        document.dispatchEvent(new CustomEvent('portfolio:motionchange', { detail: { reduced: isReduced } }));
        if (isReduced) {
            animations.forEach(animation => animation.cancel());
            routeTimeline?.progress(1).kill();
            curtain?.classList.remove('is-running');
            hideCursor();
        }
        configureScroll(); initScrollComposition();
    }
    function initVideo() {
        const video = one('.hero-video');
        if (!video) return;
        const visibility = new IntersectionObserver(entries => entries.forEach(entry => {
            video.dataset.inView = String(entry.isIntersecting);
            playback();
        }));
        const playback = () => {
            if (isReduced || document.hidden || video.dataset.inView === 'false') video.pause();
            else { video.muted = true; video.play()?.catch(() => {}); }
        };
        visibility.observe(video);
        listen(document, 'visibilitychange', playback);
        listen(reduced, 'change', playback);
        controller.signal.addEventListener('abort', () => { visibility.disconnect(); video.pause(); }, { once: true });
        playback();
    }
    function init() {
        if (active) return;
        active = true; layoutDirty = true; controller = new AbortController();
        readTokens(); initRollingLinks(); initNavigation(); initPointer();
        progress = document.createElement('div'); progress.className = 'motion-reading-progress'; progress.setAttribute('aria-hidden', 'true'); document.body.append(progress);
        configureMotion(); initReveals(); initVideo();
        listen(reduced, 'change', configureMotion);
        // FeaturedProjects owns its responsive matchMedia lifecycle. Rebuilding it
        // here as well races its cleanup and loses the current project on resize.
        listen(desktop, 'change', () => { hideCursor(); configureScroll(); initScrollComposition(false); layoutDirty = true; });
        listen(fine, 'change', hideCursor);
        listen(window, 'scroll', () => { if (!scrollFrame) scrollFrame = requestAnimationFrame(updateScrollState); }, { passive: true });
        const invalidateLayout = () => { layoutDirty = true; if (!scrollFrame) scrollFrame = requestAnimationFrame(updateScrollState); };
        listen(window, 'resize', invalidateLayout, { passive: true });
        const resizeObserver = new ResizeObserver(invalidateLayout);
        resizeObserver.observe(one('main'));
        window.ScrollTrigger?.addEventListener('refresh', invalidateLayout);
        controller.signal.addEventListener('abort', () => {
            resizeObserver.disconnect(); window.ScrollTrigger?.removeEventListener('refresh', invalidateLayout);
        }, { once: true });
        listen(document, 'visibilitychange', () => {
            if (document.hidden) { cancelAnimationFrame(raf); raf = 0; previousTime = 0; hideCursor(); }
            else scheduleFrame();
        });
        listen(window, 'pagehide', () => { cancelAnimationFrame(raf); raf = 0; });
        listen(window, 'pageshow', scheduleFrame);
        const initial = document.getElementById(location.hash.slice(1));
        const navigation = performance.getEntriesByType('navigation')[0];
        if (navigation?.type === 'back_forward' && Number.isFinite(history.state?.portfolioScroll)) {
            initialFrame = requestAnimationFrame(() => scrollToPosition(history.state.portfolioScroll));
        } else if (initial) initialFrame = requestAnimationFrame(() => scrollToPosition(destinationTop(initial)));
        updateScrollState();
    }
    function destroy() {
        active = false;
        controller?.abort(); observer?.disconnect(); lenis?.destroy(); lenis = null;
        scrollContext?.revert(); routeTimeline?.kill();
        window.FeaturedProjects?.destroy();
        animations.forEach(animation => animation.cancel()); animations.clear();
        cancelAnimationFrame(raf); cancelAnimationFrame(scrollFrame); cancelAnimationFrame(initialFrame); raf = scrollFrame = initialFrame = 0;
        cursor?.remove(); curtain?.remove(); progress?.remove(); clearMagnet(); pointerVisible = false; previousTime = 0;
        history.scrollRestoration = 'auto';
    }
    window.PortfolioMotion = { init, destroy, tokens, scrollTo: scrollToPosition, pauseScroll(paused) { if (paused) lenis?.stop(); else lenis?.start(); } };
    if (document.body.classList.contains('portfolio-ready')) {
        try { init(); } catch (error) { destroy(); console.error('Motion enhancement unavailable:', error); }
    }
})();
