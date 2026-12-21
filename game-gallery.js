(function () {
    'use strict';

    var root = document.querySelector('[data-steam-gallery]');
    if (!root) return;

    var thumbButtons = Array.prototype.slice.call(
        root.querySelectorAll('[data-gallery-thumb]')
    );

    var stage = root.querySelector('[data-gallery-stage]');
    var mainImage = root.querySelector('[data-gallery-main]');
    var counter = root.querySelector('[data-gallery-counter]');
    var strip = root.querySelector('[data-gallery-strip]');
    var lightbox = root.querySelector('[data-gallery-lightbox]');
    var lightboxImage = root.querySelector('[data-lightbox-image]');
    var lightboxCounter = root.querySelector('[data-lightbox-counter]');
    var closeButton = root.querySelector('[data-gallery-close]');
    var fullscreenButton = root.querySelector('[data-gallery-fullscreen]');

    if (
        thumbButtons.length !== 9 ||
        !stage || !mainImage || !strip ||
        !lightbox || !lightboxImage
    ) return;

    var slides = thumbButtons.map(function (button) {
        return {
            src: button.getAttribute('data-src'),
            alt: button.getAttribute('data-alt'),
            width: button.getAttribute('data-width'),
            height: button.getAttribute('data-height')
        };
    });

    var activeIndex = 0;
    var previousFocus = null;
    var previousOverflow = '';
    var ignoreThumbClickUntil = 0;
    var mouseDrag = null;
    var stageTouchStart = null;

    function pad(value) {
        return String(value).padStart(2, '0');
    }

    function updateLightbox() {
        if (lightbox.hidden) return;

        var slide = slides[activeIndex];

        lightboxImage.src = slide.src;
        lightboxImage.alt = slide.alt;

        lightboxCounter.textContent =
            pad(activeIndex + 1) + ' / ' + pad(slides.length);
    }

    function activate(index, centerThumb) {
        activeIndex = (index + slides.length) % slides.length;

        var slide = slides[activeIndex];

        mainImage.src = slide.src;
        mainImage.alt = slide.alt;
        mainImage.width = Number(slide.width);
        mainImage.height = Number(slide.height);

        counter.textContent =
            pad(activeIndex + 1) + ' / ' + pad(slides.length);

        thumbButtons.forEach(function (button, i) {
            button.setAttribute(
                'aria-pressed',
                i === activeIndex ? 'true' : 'false'
            );
        });

        if (centerThumb) {
            var selected = thumbButtons[activeIndex];

            var left = selected.offsetLeft -
                (strip.clientWidth - selected.offsetWidth) / 2;

            strip.scrollTo({
                left: Math.max(0, left),
                behavior: window.matchMedia(
                    '(prefers-reduced-motion: reduce)'
                ).matches ? 'auto' : 'smooth'
            });
        }

        updateLightbox();

        var preload = new Image();
        preload.src = slides[(activeIndex + 1) % slides.length].src;
    }

    function goNext() {
        activate(activeIndex + 1, true);
    }

    function goPrevious() {
        activate(activeIndex - 1, true);
    }

    root.querySelectorAll('[data-gallery-next]').forEach(function (button) {
        button.addEventListener('click', goNext);
    });

    root.querySelectorAll('[data-gallery-prev]').forEach(function (button) {
        button.addEventListener('click', goPrevious);
    });

    thumbButtons.forEach(function (button, index) {
        button.addEventListener('click', function (event) {
            if (Date.now() < ignoreThumbClickUntil) {
                event.preventDefault();
                return;
            }

            activate(index, true);
        });
    });

    function scrollStrip(direction) {
        strip.scrollBy({
            left: direction * strip.clientWidth * 0.78,
            behavior: 'smooth'
        });
    }

    var stripPrevious = root.querySelector('[data-strip-prev]');
    var stripNext = root.querySelector('[data-strip-next]');

    if (stripPrevious) {
        stripPrevious.addEventListener('click', function () {
            scrollStrip(-1);
        });
    }

    if (stripNext) {
        stripNext.addEventListener('click', function () {
            scrollStrip(1);
        });
    }

    // Desktop mouse drag for the thumbnail strip.
    strip.addEventListener('pointerdown', function (event) {
        if (event.pointerType !== 'mouse' || event.button !== 0) return;

        mouseDrag = {
            id: event.pointerId,
            startX: event.clientX,
            startLeft: strip.scrollLeft,
            moved: false
        };

        strip.classList.add('is-dragging');

        try {
            strip.setPointerCapture(event.pointerId);
        } catch (error) {}
    });

    strip.addEventListener('pointermove', function (event) {
        if (!mouseDrag || event.pointerId !== mouseDrag.id) return;

        var distance = event.clientX - mouseDrag.startX;

        if (Math.abs(distance) > 5) {
            mouseDrag.moved = true;
        }

        if (mouseDrag.moved) {
            strip.scrollLeft = mouseDrag.startLeft - distance;
            event.preventDefault();
        }
    });

    function finishMouseDrag(event) {
        if (!mouseDrag) return;

        var dragged = mouseDrag.moved;
        mouseDrag = null;

        strip.classList.remove('is-dragging');

        if (dragged) {
            ignoreThumbClickUntil = Date.now() + 300;
        }
    }

    strip.addEventListener('pointerup', finishMouseDrag);
    strip.addEventListener('pointercancel', finishMouseDrag);
    strip.addEventListener('lostpointercapture', finishMouseDrag);

    // Touch and pen swipes on the main screenshot.
    stage.addEventListener('pointerdown', function (event) {
        if (event.pointerType === 'mouse') return;
        if (event.target.closest('button')) return;

        stageTouchStart = {
            x: event.clientX,
            y: event.clientY
        };
    });

    stage.addEventListener('pointerup', function (event) {
        if (!stageTouchStart) return;

        var dx = event.clientX - stageTouchStart.x;
        var dy = event.clientY - stageTouchStart.y;

        stageTouchStart = null;

        if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.25) {
            if (dx < 0) goNext();
            else goPrevious();
        }
    });

    stage.addEventListener('pointercancel', function () {
        stageTouchStart = null;
    });

    // Theater / full-size viewer.
    function openLightbox() {
        previousFocus = document.activeElement;
        previousOverflow = document.body.style.overflow;

        lightbox.hidden = false;
        lightbox.setAttribute('aria-hidden', 'false');
        document.body.style.overflow = 'hidden';

        updateLightbox();

        if (closeButton) closeButton.focus();
    }

    function closeLightbox() {
        if (lightbox.hidden) return;

        var shouldExitFullscreen =
            document.fullscreenElement &&
            lightbox.contains(document.fullscreenElement);

        lightbox.hidden = true;
        lightbox.setAttribute('aria-hidden', 'true');
        document.body.style.overflow = previousOverflow;

        if (shouldExitFullscreen && document.exitFullscreen) {
            document.exitFullscreen().catch(function () {});
        }

        if (previousFocus && previousFocus.focus) {
            previousFocus.focus();
        }
    }

    var openButton = root.querySelector('[data-gallery-open]');

    if (openButton) {
        openButton.addEventListener('click', openLightbox);
    }

    if (closeButton) {
        closeButton.addEventListener('click', closeLightbox);
    }

    lightbox.addEventListener('click', function (event) {
        if (event.target === lightbox) closeLightbox();
    });

    var lightboxPrev = root.querySelector('[data-lightbox-prev]');
    var lightboxNext = root.querySelector('[data-lightbox-next]');

    if (lightboxPrev) {
        lightboxPrev.addEventListener('click', goPrevious);
    }

    if (lightboxNext) {
        lightboxNext.addEventListener('click', goNext);
    }

    if (fullscreenButton) {
        fullscreenButton.addEventListener('click', function () {
            if (document.fullscreenElement) {
                document.exitFullscreen().catch(function () {});
                return;
            }

            if (lightbox.requestFullscreen) {
                lightbox.requestFullscreen().catch(function () {});
            }
        });
    }

    document.addEventListener('keydown', function (event) {
        if (lightbox.hidden) return;

        if (event.key === 'Escape') {
            closeLightbox();
        } else if (event.key === 'ArrowRight') {
            event.preventDefault();
            goNext();
        } else if (event.key === 'ArrowLeft') {
            event.preventDefault();
            goPrevious();
        }
    });

    activate(0, false);
})();