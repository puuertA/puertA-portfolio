/* Run in a portfolio preview's console (or with preview_evaluate).
   Uses mocked FormSubmit responses; never sends a real message. */
(async () => {
    const results = [];
    const check = (name, condition, detail = '') => results.push({ name, pass: !!condition, ...(detail ? { detail } : {}) });
    const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
    const $ = s => document.querySelector(s);
    const $$ = s => [...document.querySelectorAll(s)];
    const errors = [];
    const onError = event => errors.push(event.message || String(event.reason));
    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onError);
    const originalFetch = window.fetch;
    const originalMatchMedia = window.matchMedia;
    try {
        check('section titles fit their columns and leave notes unobstructed', $$('.section-masthead').every(header => {
            const title = header.querySelector('.section-title');
            const note = header.querySelector('.section-note');
            const edge = Math.max(...[...title.querySelectorAll('.motion-word-mask')].map(word => word.getBoundingClientRect().right));
            return edge <= title.getBoundingClientRect().right + 1
                && (getComputedStyle(note).display === 'none' || edge < note.getBoundingClientRect().left);
        }));
        if (!document.body.classList.contains('motion-reduced')) {
            const controls = ['.hero-actions .btn', '.sobre-card-footer .btn', '.academic-coursework li', '.project-nav', '.gallery-nav'];
            check('small interactions keep an enabled movement transition', controls.every(selector => {
                const style = getComputedStyle($(selector));
                const properties = style.transitionProperty.split(',').map(value => value.trim());
                const durations = style.transitionDuration.split(',').map(parseFloat);
                const movement = properties.indexOf('translate');
                return movement >= 0 && durations[movement % durations.length] > 0;
            }));
            check('selected project control does not retain an unanimated transform', getComputedStyle($('.project-indicator.active')).transform === 'none');
        }
        for (const id of ['sobre', 'projetos', 'tecnologias', 'contato']) {
            $(`.nav-link[href="#${id}"]`).click();
            if (id === 'sobre' && window.gsap && !document.body.classList.contains('motion-reduced')) {
                const timeline = gsap.getTweensOf($$('.curtain-panel'))[0]?.parent;
                if (timeline) {
                    timeline.pause(0.30, false);
                    check('curtain covers every column before revealing destination', $$('.curtain-panel').every(panel => {
                        const rect = panel.getBoundingClientRect(); return rect.top < 1 && rect.bottom >= innerHeight - 1;
                    }));
                    timeline.play();
                }
            }
            await wait(800);
            check(`navigation / ${id}`, location.hash === `#${id}` && !$('.motion-curtain.is-running') && $(`#${id}`).contains(document.activeElement));
        }
        history.back(); await wait(800);
        check('history back restores technology section', location.hash === '#tecnologias' && Math.abs($('#tecnologias').getBoundingClientRect().top - 110) < 4);
        history.forward(); await wait(800);
        check('history forward restores contact section', location.hash === '#contato' && Math.abs($('#contato').getBoundingClientRect().top - 110) < 4);

        for (const id of ['sobre', 'contato', 'tecnologias', 'projetos']) { $(`.nav-link[href="#${id}"]`).click(); await wait(45); }
        await wait(850);
        check('rapid navigation resolves latest destination', location.hash === '#projetos' && !$('.motion-curtain.is-running'));
        for (const index of [1, 4, 2, 6, 0, 1]) { setProject(index); await wait(35); }
        if (window.gsap && !document.body.classList.contains('motion-reduced')) {
            const targets = $$('.project-card.active .project-title, .project-card.active .tag, .project-card.active .project-description');
            const jumps = gsap.getTweensOf(targets).filter(tween => String(tween.vars.ease).startsWith('elastic'));
            check('project objects bounce on distinct staggered beats', jumps.length > 2 && new Set(jumps.map(tween => tween.startTime())).size === jumps.length);
            check('project frame does not bounce with its contents', getComputedStyle($('.project-card.active')).transform === 'none');
        }
        await wait(900);
        check('rapid project selection has one visible accessible card', $$('.project-card.active').length === 1 && $('.project-card.active').dataset.projectIndex === '02' && $$('.project-card:not(.active)').every(e => e.inert && e.getAttribute('aria-hidden') === 'true'));
        const gallery = $('.project-card.active .project-gallery-carousel');
        setSlide(2, gallery.querySelectorAll('.gallery-dot')[2]); await wait(500);
        check('gallery selection and accessible dot state', gallery.querySelectorAll('.gallery-item')[2].classList.contains('active') && gallery.querySelectorAll('.gallery-dot')[2].getAttribute('aria-pressed') === 'true');
        const imageButton = gallery.querySelector('.gallery-item.active .gallery-open');
        imageButton.focus({ preventScroll: true }); imageButton.click(); await wait(500);
        check('lightbox focus and background isolation', $('#lightbox').classList.contains('active') && document.activeElement === $('.lightbox-close') && $('main').inert);
        $('#lightbox').dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
        check('lightbox traps keyboard focus', document.activeElement === $('.lightbox-close'));
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await wait(250);
        check('lightbox Escape restores focus and scrolling', !$('#lightbox').classList.contains('active') && document.activeElement === imageButton && !$('main').inert && document.body.style.overflow === '');

        $('.nav-link[href="#contato"]').click(); await wait(800);
        const values = { name: 'Motion test', email: 'motion@example.com', subject: 'Automated mock test', message: 'This message must never be sent.' };
        for (const [id, value] of Object.entries(values)) { $(`#${id}`).value = value; $(`#${id}`).dispatchEvent(new Event('input', { bubbles: true })); }
        const indexBeforeTyping = $('.project-card.active').dataset.projectIndex;
        $('#message').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
        check('typing arrow keys does not change project', $('.project-card.active').dataset.projectIndex === indexBeforeTyping);
        let complete;
        let intercepted = 0;
        window.fetch = async url => {
            if (!String(url).includes('formsubmit.co/ajax/')) throw new Error('Unexpected request');
            intercepted++;
            return new Promise(resolve => { complete = resolve; });
        };
        $('#contactForm').requestSubmit();
        check('form pending does not claim success', $('button[type="submit"]').disabled && $('button[type="submit"]').dataset.state === 'loading' && !$('#formStatus').textContent.includes('sucesso'));
        complete({ ok: true, json: async () => ({ success: false }) }); await wait(40);
        check('unconfirmed submission preserves data and reports error', $('button[type="submit"]').dataset.state === 'error' && $('#message').value === values.message && !$('button[type="submit"]').disabled);
        $('#contactForm').requestSubmit();
        complete({ ok: true, json: async () => ({ success: 'true' }) }); await wait(40);
        check('confirmed submission alone produces success', $('button[type="submit"]').dataset.state === 'success' && $('#message').value === '' && intercepted === 2);
        window.fetch = originalFetch;
        $('#formStatus').textContent = ''; $('button[type="submit"]').textContent = 'Enviar mensagem'; delete $('button[type="submit"]').dataset.state;

        // Reinitialize using the same browser APIs with a controlled preference.
        // The real CSS media preference is additionally covered by the stylesheet.
        const source = await (await originalFetch('motion.js')).text();
        PortfolioMotion.destroy();
        const preference = new EventTarget(); preference.matches = true;
        window.matchMedia = query => query === '(prefers-reduced-motion: reduce)' ? preference : originalMatchMedia.call(window, query);
        window.eval(source);
        check('reduced motion disables smoothing, cursor and curtain', document.body.classList.contains('motion-reduced') && !document.documentElement.classList.contains('lenis') && getComputedStyle($('.motion-cursor')).display === 'none');
        $('.nav-link[href="#sobre"]').click();
        check('reduced motion navigation is immediate', location.hash === '#sobre' && !$('.motion-curtain.is-running'));
        setProject(3);
        check('reduced motion project selection is immediate', $('.project-card.active').dataset.projectIndex === '04' && getComputedStyle($('.project-card.active')).clipPath === 'none');
        preference.matches = false; preference.dispatchEvent(new Event('change')); await wait(100);
        check('live preference change recovers motion', !document.body.classList.contains('motion-reduced'));
        PortfolioMotion.destroy(); window.matchMedia = originalMatchMedia; window.eval(source);

        const html = await (await originalFetch('index.html')).text();
        const doc = new DOMParser().parseFromString(html, 'text/html');
        doc.querySelectorAll('script').forEach(script => script.remove());
        const base = doc.createElement('base'); base.href = location.origin + '/'; doc.head.prepend(base);
        const frame = document.createElement('iframe');
        frame.style.cssText = 'position:fixed;left:-2000px;width:390px;height:844px;';
        const loaded = new Promise(resolve => frame.onload = resolve);
        frame.srcdoc = '<!doctype html>' + doc.documentElement.outerHTML; document.body.append(frame);
        await loaded;
        check('no JavaScript fallback exposes all projects', [...frame.contentDocument.querySelectorAll('.project-card')].every(card => frame.contentWindow.getComputedStyle(card).visibility === 'visible' && Number(frame.contentWindow.getComputedStyle(card).opacity) === 1));
        frame.remove();
        check('no horizontal page overflow', document.documentElement.scrollWidth <= innerWidth);
        check('no uncaught browser errors', errors.length === 0, errors.join('; '));
    } catch (error) { check('test execution', false, error.stack); }
    finally {
        window.fetch = originalFetch; window.matchMedia = originalMatchMedia;
        window.removeEventListener('error', onError); window.removeEventListener('unhandledrejection', onError);
    }
    return { viewport: `${innerWidth}×${innerHeight}`, passed: results.filter(r => r.pass).length, total: results.length, results };
})();
