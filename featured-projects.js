/* Reusable scroll exhibition. The existing motion controller owns preferences
 * and lifecycle; this module owns only the featured project stages. */
(() => {
    'use strict';
    let media;
    let exhibition;
    let activeAnchor = null;
    let pendingAnchor = null;
    let restoreFrame = 0;
    const all = (selector, root) => [...root.querySelectorAll(selector)];

    function track(scene, trigger, compact = false) {
        if (!trigger.isActive) return;
        if (!compact) activeAnchor = { id: scene.id, progress: trigger.progress };
        else {
            const top = trigger.start + innerHeight * .9;
            const progress = (scrollY + innerHeight * .5 - top) / Math.max(1, trigger.end - top);
            if (progress >= 0 && progress <= 1) activeAnchor = { id: scene.id, progress };
        }
    }
    function leave(scene) { if (activeAnchor?.id === scene.id) activeAnchor = null; }
    function captureScroll() {
        if (pendingAnchor) return pendingAnchor;
        const pinned = window.ScrollTrigger?.getAll().find(trigger => trigger.vars.id?.startsWith('featured-') && trigger.pin && trigger.isActive);
        if (pinned) return { id: pinned.vars.id, progress: pinned.progress };
        if (!exhibition) return null;
        const middle = innerHeight * .5;
        for (const scene of all('.featured-scene', exhibition)) {
            const rect = scene.getBoundingClientRect();
            if (rect.top <= middle && rect.bottom >= middle) {
                return { id: scene.id, progress: (middle - rect.top) / Math.max(1, rect.height) };
            }
        }
        return null;
    }
    function restore(anchor) {
        if (!anchor) return;
        cancelAnimationFrame(restoreFrame);
        restoreFrame = requestAnimationFrame(() => {
            restoreFrame = 0;
            const scene = document.getElementById(anchor.id);
            if (!scene) return;
            window.ScrollTrigger?.refresh();
            const trigger = window.ScrollTrigger?.getById(anchor.id);
            const top = trigger?.pin
                ? trigger.start + (trigger.end - trigger.start) * anchor.progress
                : scene.getBoundingClientRect().top + scrollY + scene.offsetHeight * anchor.progress - innerHeight * .5;
            if (window.PortfolioMotion?.scrollTo) window.PortfolioMotion.scrollTo(Math.max(0, top));
            else window.scrollTo({ top: Math.max(0, top), behavior: 'instant' });
            window.ScrollTrigger?.update();
            trigger?.getTween()?.progress(1);
            activeAnchor = { id: anchor.id, progress: trigger?.pin ? trigger.progress : anchor.progress };
        });
    }

    function revealFocusedDetails(event) {
        const panel = event.target.closest('.featured-panel');
        if (!panel || exhibition?.dataset.featuredMode !== 'desktop') return;
        const trigger = window.ScrollTrigger?.getById(panel.closest('.featured-scene').id);
        if (!trigger || (trigger.progress >= .78 && trigger.progress <= .85)) return;
        const top = trigger.start + (trigger.end - trigger.start) * .8;
        if (window.PortfolioMotion?.scrollTo) window.PortfolioMotion.scrollTo(top);
        else window.scrollTo({ top, behavior: 'instant' });
        ScrollTrigger.update();
        trigger.getTween()?.progress(1);
    }

    function createDesktopScene(scene, index) {
        const stage = scene.querySelector('.featured-stage');
        const frame = scene.querySelector('.featured-window');
        const image = scene.querySelector('.featured-image');
        const intro = scene.querySelector('.featured-intro');
        const panel = scene.querySelector('.featured-panel');
        const details = all('[data-featured-detail]', scene);
        const next = scene.querySelector('.featured-next');
        const progress = scene.querySelector('.featured-progress > span');
        const detailStep = Math.min(.012, .07 / Math.max(1, details.length - 1));

        gsap.set(frame, { scale: .46, rotation: index % 2 ? .8 : -.8, y: 12, borderWidth: 8, '--featured-shadow-size': '22px' });
        gsap.set(image, { scale: 1.08, yPercent: 2 });
        // Opacity keeps descriptions in the accessibility tree. Keyboard focus
        // reveals the corresponding stage before a project link is activated.
        gsap.set(panel, { opacity: 0, y: 24, pointerEvents: 'none' });
        gsap.set(details, { opacity: 0, y: 20 });
        gsap.set(next, { autoAlpha: 0, yPercent: 100 });

        const timeline = gsap.timeline({ scrollTrigger: {
            id: scene.id, trigger: scene, pin: stage,
            start: 'top top', end: () => `+=${Math.round(innerHeight * 1.45)}`,
            scrub: .28, anticipatePin: 1, invalidateOnRefresh: true,
            onUpdate: self => track(scene, self), onLeave: () => leave(scene), onLeaveBack: () => leave(scene)
        }});
        timeline.fromTo(all('.featured-eyebrow, .featured-title, .featured-category', intro),
            { opacity: .8, y: 10 },
            { opacity: 1, y: 0, duration: .1, stagger: .025, ease: 'power2.out' }, 0)
            .to(intro, { autoAlpha: 0, y: -36, clipPath: 'inset(0 0 100% 0)', duration: .18, ease: 'power2.in' }, .15)
            .to(scene.querySelector('.featured-scroll-cue'), { autoAlpha: 0, y: -12, duration: .12 }, .15)
            .to(frame, { scale: 1, rotation: 0, y: 0, borderWidth: 4, '--featured-shadow-size': '7px', duration: .45, ease: 'power2.inOut' }, .15)
            .to(image, { scale: 1.02, yPercent: -1.5, duration: .7, ease: 'none' }, .15)
            .set(panel, { pointerEvents: 'auto' }, .60)
            .to(panel, { opacity: 1, y: 0, duration: .07, ease: 'power2.out' }, .60)
            .to(details, { opacity: 1, y: 0, duration: .08, stagger: detailStep, ease: 'power2.out' }, .63)
            // The last segment lifts the current image and introduces the next
            // project's solid panel before this stage returns to normal flow.
            .to(frame, { yPercent: -9, scale: .97, duration: .15, ease: 'power2.inOut' }, .85)
            .to(panel, { y: -150, duration: .15, ease: 'power2.inOut' }, .85)
            .to(next, { autoAlpha: 1, yPercent: 0, duration: .15, ease: 'power2.inOut' }, .85)
            .fromTo(progress, { scaleX: 0 }, { scaleX: 1, duration: 1, ease: 'none' }, 0);
        return timeline;
    }

    function createMobileScene(scene) {
        // Native flow, no pin. A short expansion follows the screenshot into view;
        // descriptions and links are always visible and retain their hit areas.
        const timeline = gsap.timeline({ scrollTrigger: {
            id: scene.id, trigger: scene,
            start: 'top 90%', end: 'bottom top', scrub: .18, invalidateOnRefresh: true,
            onUpdate: self => track(scene, self, true), onLeave: () => leave(scene), onLeaveBack: () => leave(scene)
        }});
        timeline.fromTo(scene.querySelector('.featured-window'), { scale: .88, y: 22 },
            { scale: 1, y: 0, duration: .35, ease: 'none' }, 0)
            .to({}, { duration: .65 }, .35);
        return timeline;
    }

    function destroy() {
        cancelAnimationFrame(restoreFrame); restoreFrame = 0;
        exhibition?.removeEventListener('focusin', revealFocusedDetails);
        media?.revert(); media = null;
        exhibition?.removeAttribute('data-featured-mode');
        activeAnchor = pendingAnchor = null;
    }
    function init({ reduced = false, anchor = null } = {}) {
        destroy();
        exhibition = document.querySelector('.featured-exhibition');
        if (!exhibition) return;
        exhibition.addEventListener('focusin', revealFocusedDetails);
        if (reduced || !window.gsap || !window.ScrollTrigger) { restore(anchor); return; }
        gsap.registerPlugin(ScrollTrigger);
        media = gsap.matchMedia();
        media.add({
            desktop: '(min-width: 901px) and (min-height: 650px) and (hover: hover) and (pointer: fine)',
            compact: '(max-width: 900px), (max-height: 649px), (hover: none), (pointer: coarse)'
        }, context => {
            const desktop = context.conditions.desktop;
            exhibition.dataset.featuredMode = desktop ? 'desktop' : 'mobile';
            all('.featured-scene', exhibition).forEach((scene, index) => desktop
                ? createDesktopScene(scene, index) : createMobileScene(scene));
            restore(anchor || pendingAnchor);
            anchor = pendingAnchor = null;
            return () => {
                pendingAnchor = activeAnchor;
                exhibition.removeAttribute('data-featured-mode');
            };
        });
    }
    window.FeaturedProjects = { init, destroy, captureScroll };
})();
