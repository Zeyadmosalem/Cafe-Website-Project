document.addEventListener('DOMContentLoaded', () => {
    console.log('The Cafe - Main JS Loaded');

    // Modal Elements
    const modal = document.getElementById('barista-modal');
    const btn = document.getElementById('start-assistant-btn');
    const span = document.getElementsByClassName('close-modal')[0];
    const step1 = document.getElementById('barista-step-1');
    const resultStep = document.getElementById('barista-result');
    const recommendationContent = document.getElementById('recommendation-content');
    const resetBtn = document.getElementById('reset-barista');
    const optionBtns = document.querySelectorAll('.btn-option');

    // Recommendations Data
    const recommendations = {
        tired: {
            name: "Classic Espresso",
            desc: "A double shot of pure energy to wake you up.",
            img: "assets/images/espresso.jpg"
        },
        relaxed: {
            name: "Cafe Latte",
            desc: "Smooth, creamy, and perfect for sipping slowly.",
            img: "assets/images/latte.jpg"
        },
        adventurous: {
            name: "Cold Brew with Tonic",
            desc: "Unexpectedly refreshing and complex.",
            img: "assets/images/coldbrew.jpg"
        },
        sweet: {
            name: "Caramel Macchiato",
            desc: "A sweet treat with a coffee kick.",
            img: "assets/images/macchiato.jpg"
        }
    };

    // Open Modal
    if (btn) {
        btn.onclick = function () {
            modal.style.display = "block";
            resetBarista();
        }
    }

    // Close Modal
    if (span) {
        span.onclick = function () {
            modal.style.display = "none";
        }
    }

    // Click Outside to Close
    window.onclick = function (event) {
        if (event.target == modal) {
            modal.style.display = "none";
        }
    }

    // Handle Option Click
    optionBtns.forEach(button => {
        button.addEventListener('click', () => {
            const mood = button.getAttribute('data-mood');
            showRecommendation(mood);
        });
    });

    // Show Recommendation
    function showRecommendation(mood) {
        const rec = recommendations[mood] || recommendations['relaxed'];

        step1.classList.add('hidden');
        resultStep.classList.remove('hidden');

        recommendationContent.innerHTML = `
            <h3>${rec.name}</h3>
            <p>${rec.desc}</p>
        `;
    }

    // Reset
    if (resetBtn) {
        resetBtn.addEventListener('click', resetBarista);
    }

    function resetBarista() {
        step1.classList.remove('hidden');
        resultStep.classList.add('hidden');
    }

    // Contact Form (demo only - there is no backend, nothing is sent)
    const contactForm = document.getElementById('contact-form');
    if (contactForm) {
        contactForm.addEventListener('submit', (event) => {
            event.preventDefault();
            const status = document.getElementById('form-status');
            status.textContent = 'Thanks for trying it. This is a demo form, so nothing was actually sent.';
            status.hidden = false;
            contactForm.reset();
        });
    }
});
