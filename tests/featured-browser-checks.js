/* Run in the real portfolio preview. No external messages or requests are made. */
(async () => {
    const results = [];
    const check = (name, pass, detail) => results.push({ name, pass: !!pass, ...(detail ? { detail } : {}) });
    const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
    const scenes = [...document.querySelectorAll('.featured-scene')];
    const exhibition = document.querySelector('.featured-exhibition');
    const triggers = () => ScrollTrigger.getAll().filter(trigger => trigger.vars.id?.startsWith('featured-'));
    const anchor = FeaturedProjects.captureScroll();
    const startY = scrollY;
    const seek = async (trigger, progress) => {
        PortfolioMotion.scrollTo(trigger.start + (trigger.end - trigger.start) * progress);
        ScrollTrigger.update(); await wait(450);
    };
    try {
        check('one scroll controller per featured project', triggers().length === scenes.length && new Set(triggers().map(t => t.vars.id)).size === scenes.length);
        for (const scene of scenes) {
            const trigger = ScrollTrigger.getById(scene.id);
            const frame = scene.querySelector('.featured-window');
            const image = scene.querySelector('.featured-image');
            if (trigger.pin) {
                await seek(trigger, .12);
                const small = Number(gsap.getProperty(frame, 'scaleX'));
                check(`${scene.id}: opening preview is 40–50%`, small >= .4 && small <= .5);
                check(`${scene.id}: initial name is readable`, Number(getComputedStyle(scene.querySelector('.featured-title')).opacity) > .7);
                await seek(trigger, .80);
                const expanded = Number(gsap.getProperty(frame, 'scaleX'));
                check(`${scene.id}: expands to the available viewport`, expanded > .99 && Math.abs(frame.getBoundingClientRect().top - 104) < 2);
                check(`${scene.id}: uniform scale preserves image proportions`, Math.abs(Number(gsap.getProperty(frame, 'scaleX')) - Number(gsap.getProperty(frame, 'scaleY'))) < .001 && getComputedStyle(image).objectFit === 'cover');
                check(`${scene.id}: details and links are visible`, Number(getComputedStyle(scene.querySelector('.featured-panel')).opacity) > .99 && [...scene.querySelectorAll('.featured-link')].every(a => Number(getComputedStyle(a).opacity) > .99));
                await seek(trigger, .12);
                check(`${scene.id}: expansion reverses accurately`, Math.abs(Number(gsap.getProperty(frame, 'scaleX')) - small) < .005 && Number(getComputedStyle(scene.querySelector('.featured-panel')).opacity) < .01);
                const link = scene.querySelector('.featured-link');
                if (link) {
                    link.focus({ preventScroll: true }); await wait(50);
                    check(`${scene.id}: keyboard focus reveals project links`, trigger.progress >= .78 && trigger.progress <= .85 && Number(getComputedStyle(link).opacity) > .99);
                    link.blur();
                }
                await seek(trigger, .99);
                check(`${scene.id}: next panel appears before unpinning`, Number(getComputedStyle(scene.querySelector('.featured-next')).opacity) > .95);
            } else {
                check(`${scene.id}: compact mode has no pin`, !trigger.pin);
                check(`${scene.id}: compact details stay visible`, getComputedStyle(scene.querySelector('.featured-panel')).visibility === 'visible');
            }
            check(`${scene.id}: real image is available`, image.complete && image.naturalWidth > 0);
        }
        check('no horizontal page overflow', document.documentElement.scrollWidth <= innerWidth);
        const saved = FeaturedProjects.captureScroll();
        FeaturedProjects.destroy();
        check('destroy removes pins and exposes static content', triggers().length === 0 && !exhibition.dataset.featuredMode && scenes.every(scene => getComputedStyle(scene.querySelector('.featured-panel')).visibility === 'visible'));
        FeaturedProjects.init({ reduced: true });
        check('reduced motion keeps the exhibition static', triggers().length === 0 && !exhibition.dataset.featuredMode);
        FeaturedProjects.init({ anchor: saved }); await wait(300);
        check('remount creates no duplicate controllers', triggers().length === scenes.length);
    } catch (error) { check('test execution', false, error.stack); }
    finally {
        FeaturedProjects.init({ reduced: document.body.classList.contains('motion-reduced'), anchor });
        if (!anchor) { window.scrollTo({ top: startY, behavior: 'instant' }); ScrollTrigger.update(); }
        await wait(300);
    }
    return { viewport: `${innerWidth}×${innerHeight}`, passed: results.filter(result => result.pass).length, total: results.length, results };
})();
