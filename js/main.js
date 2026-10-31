// Assistant Barista picks. Every id must be an item on menu.html with the
// same name and price - tests/site.test.mjs checks this.
const BARISTA_PICKS = {
    tired: {
        id: 'espresso',
        name: 'Classic Espresso',
        price: 65,
        image: 'assets/images/espresso.jpg',
        pitch: 'A double shot of pure energy to wake you up.'
    },
    relaxed: {
        id: 'latte',
        name: 'Cafe Latte',
        price: 90,
        image: 'assets/images/latte.jpg',
        pitch: 'Smooth, creamy, and perfect for sipping slowly.'
    },
    adventurous: {
        id: 'turkish-coffee',
        name: 'Turkish Coffee',
        price: 40,
        image: 'assets/images/turkish-coffee.jpg',
        pitch: 'Strong, unfiltered and full of character. Let the grounds settle before you sip.'
    },
    sweet: {
        id: 'spanish-latte',
        name: 'Spanish Latte',
        price: 95,
        image: 'assets/images/spanish-latte.jpg',
        pitch: 'Condensed milk makes it a sweet treat with a coffee kick.'
    },
    hot: {
        id: 'iced-latte',
        name: 'Iced Latte',
        price: 90,
        image: 'assets/images/iced-latte.jpg',
        pitch: 'Espresso over ice and cold milk. Instant relief.'
    },
    hungry: {
        id: 'croissant',
        name: 'Butter Croissant',
        price: 50,
        image: 'assets/images/croissant.jpg',
        pitch: 'Flaky, buttery and baked this morning. Pairs with anything on the menu.'
    }
};

// Lets the CSS collapse the mobile nav only when the toggle can work.
document.documentElement.classList.add('js');

document.addEventListener('DOMContentLoaded', () => {
    initNav();
    initImageFallbacks();
    initBarista();
    initContactForm();
});

function initNav() {
    const toggle = document.querySelector('.nav-toggle');
    const nav = document.getElementById('site-nav');
    if (!toggle || !nav) return;

    const setOpen = (open) => {
        toggle.setAttribute('aria-expanded', String(open));
        nav.classList.toggle('open', open);
    };

    toggle.addEventListener('click', () => {
        setOpen(toggle.getAttribute('aria-expanded') !== 'true');
    });

    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && nav.classList.contains('open')) {
            setOpen(false);
            toggle.focus();
        }
    });

    document.addEventListener('click', (event) => {
        if (!nav.contains(event.target) && !toggle.contains(event.target)) setOpen(false);
    });
}

// Replaces the old inline onerror handlers (which the CSP now blocks): a
// failed photo is hidden and its slot's coffee-coloured background shows.
function initImageFallbacks() {
    const markMissing = (img) => img.parentElement.classList.add('img-missing');

    document.querySelectorAll('.menu-img img, .about-img img').forEach((img) => {
        // An image may have failed before this script ran.
        if (img.complete && img.naturalWidth === 0) markMissing(img);
        img.addEventListener('error', () => markMissing(img));
    });
}

function initBarista() {
    const modal = document.getElementById('barista-modal');
    const openBtn = document.getElementById('start-assistant-btn');
    if (!modal || !openBtn) return;

    const closeBtn = modal.querySelector('.close-modal');
    const step1 = document.getElementById('barista-step-1');
    const resultStep = document.getElementById('barista-result');
    const content = document.getElementById('recommendation-content');
    const menuLink = document.getElementById('recommendation-link');

    openBtn.addEventListener('click', () => {
        resetBarista();
        modal.showModal();
    });

    closeBtn.addEventListener('click', () => modal.close());

    // Clicks on the backdrop land on the <dialog> element itself.
    modal.addEventListener('click', (event) => {
        if (event.target === modal) modal.close();
    });

    modal.querySelectorAll('.btn-option').forEach((button) => {
        button.addEventListener('click', () => showRecommendation(button.dataset.mood));
    });

    document.getElementById('reset-barista').addEventListener('click', () => {
        resetBarista();
        step1.querySelector('.btn-option').focus();
    });

    function showRecommendation(mood) {
        const pick = BARISTA_PICKS[mood] || BARISTA_PICKS.relaxed;

        const img = document.createElement('img');
        img.src = pick.image;
        img.alt = '';
        const name = document.createElement('h3');
        name.textContent = pick.name;
        const price = document.createElement('p');
        price.className = 'price';
        price.textContent = `${pick.price} EGP`;
        const pitch = document.createElement('p');
        pitch.textContent = pick.pitch;

        content.replaceChildren(img, name, price, pitch);
        menuLink.href = `menu.html#${pick.id}`;

        step1.classList.add('hidden');
        resultStep.classList.remove('hidden');
        menuLink.focus();
    }

    function resetBarista() {
        step1.classList.remove('hidden');
        resultStep.classList.add('hidden');
    }
}

// Contact Form (demo only - there is no backend, nothing is sent)
function initContactForm() {
    const contactForm = document.getElementById('contact-form');
    if (!contactForm) return;

    contactForm.addEventListener('submit', (event) => {
        event.preventDefault();
        const status = document.getElementById('form-status');
        status.textContent = 'Thanks for trying it. This is a demo form, so nothing was actually sent.';
        status.hidden = false;
        contactForm.reset();
    });
}
