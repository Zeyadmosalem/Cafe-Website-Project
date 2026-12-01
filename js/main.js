// Page behaviour. Order logic lives in js/order.js, settings in js/config.js.

document.addEventListener('DOMContentLoaded', () => {
    showPrice();
    initOrderForm();
});

function showPrice() {
    document.querySelectorAll('[data-price]').forEach((el) => {
        el.textContent = formatEGP(SZ_CONFIG.price);
    });
}

function initOrderForm() {
    const form = document.getElementById('order-form');
    if (!form) return;

    const qtyInputs = SZ_CONFIG.sugarLevels.map((level) => document.getElementById(`qty-${level.id}`));
    const countEl = document.getElementById('cup-count');
    const totalEl = document.getElementById('order-total');
    const errorsEl = document.getElementById('form-errors');

    const readCups = () => Object.fromEntries(
        SZ_CONFIG.sugarLevels.map((level, i) => [level.id, clampQty(qtyInputs[i].value)])
    );

    const updateTotal = () => {
        const cups = readCups();
        const n = countCups(cups);
        countEl.textContent = `${n} ${n === 1 ? 'cup' : 'cups'}`;
        totalEl.textContent = formatEGP(orderTotal(cups));
    };

    qtyInputs.forEach((input) => {
        input.max = SZ_CONFIG.maxCups;
        input.addEventListener('input', updateTotal);
        input.addEventListener('change', () => {
            input.value = clampQty(input.value);
            updateTotal();
        });
    });

    form.querySelectorAll('.step').forEach((button) => {
        button.addEventListener('click', () => {
            const input = button.parentElement.querySelector('input');
            input.value = clampQty(Number(input.value) + Number(button.dataset.step));
            updateTotal();
        });
    });

    const submitBtn = form.querySelector('button[type=submit]');

    form.addEventListener('submit', async (event) => {
        event.preventDefault();
        const data = new FormData(form);
        const order = {
            id: makeOrderId(),
            website: data.get('website'),
            cups: readCups(),
            name: data.get('name'),
            phone: data.get('phone'),
            address: data.get('address'),
            time: data.get('time'),
            payment: data.get('payment'),
            notes: data.get('notes'),
        };

        const problems = validateOrder(order);
        if (problems.length) {
            const list = document.createElement('ul');
            problems.forEach((p) => {
                const li = document.createElement('li');
                li.textContent = p;
                list.append(li);
            });
            errorsEl.replaceChildren(list);
            errorsEl.hidden = false;
            return;
        }
        errorsEl.hidden = true;

        let saved = null;
        if (hasOrdersEndpoint()) {
            submitBtn.disabled = true;
            submitBtn.textContent = 'Saving your order…';
            saved = await saveOrder(order);
            submitBtn.disabled = false;
            submitBtn.textContent = 'Send my order';
        }
        showOrderDialog(buildOrderMessage(order), order.id, saved);
        if (saved) form.reset(), updateTotal();
    });

    updateTotal();
}

function clampQty(value) {
    const n = Math.floor(Number(value)) || 0;
    return Math.min(Math.max(n, 0), SZ_CONFIG.maxCups);
}

// Apps Script doesn't answer CORS preflights, so this is a "simple" no-cors
// request: the response is unreadable, but a resolved fetch means Google got
// the order. Returns true when sent, false when the network failed.
async function saveOrder(order) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
        await fetch(SZ_CONFIG.ordersEndpoint, {
            method: 'POST',
            mode: 'no-cors',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify(orderPayload(order)),
            signal: controller.signal,
        });
        return true;
    } catch {
        return false;
    } finally {
        clearTimeout(timer);
    }
}

// saved: true (stored), false (tried and failed) or null (saving is off).
function showOrderDialog(message, orderId, saved) {
    const dialog = document.getElementById('order-dialog');
    const textarea = document.getElementById('order-message');
    const status = document.getElementById('copy-status');
    const instructions = document.getElementById('send-instructions');
    const title = document.getElementById('order-dialog-title');
    const whatsapp = document.getElementById('send-whatsapp');
    const instagram = document.getElementById('send-instagram');
    const channels = orderChannels();

    textarea.value = message;
    status.textContent = '';

    whatsapp.hidden = !channels.includes('whatsapp');
    whatsapp.href = channels.includes('whatsapp') ? whatsappLink(message) : '#order';
    instagram.hidden = !channels.includes('instagram');
    instagram.href = instagramLink();

    const how = channels.includes('whatsapp') && channels.length === 1
        ? 'Tap the button and hit send in WhatsApp. Your order is already typed in.'
        : `Copy the message, then paste it in a DM to @${SZ_CONFIG.instagram}.`;
    title.textContent = saved ? 'Order received!' : 'Your order is ready';
    instructions.textContent = saved
        ? `Your order number is ${orderId}. We'll contact you to confirm. Want it faster? ${how}`
        : saved === false
            ? `We couldn't save your order online, so please send it to us. ${how}`
            : `Send this message to us to place your order. ${how}`;

    if (!dialog.dataset.ready) {
        dialog.dataset.ready = 'true';
        dialog.querySelector('.close-modal').addEventListener('click', () => dialog.close());
        dialog.addEventListener('click', (event) => {
            if (event.target === dialog) dialog.close();
        });
        document.getElementById('copy-order').addEventListener('click', () => copyMessage(textarea, status));
        instagram.addEventListener('click', () => copyMessage(textarea, status));
    }

    dialog.showModal();
    if (channels.includes('instagram')) copyMessage(textarea, status);
}

async function copyMessage(textarea, status) {
    try {
        await navigator.clipboard.writeText(textarea.value);
        status.textContent = 'Copied! Paste it in the chat.';
    } catch {
        // Clipboard can be blocked (old browsers, some in-app browsers).
        textarea.focus();
        textarea.select();
        status.textContent = 'Select the message above and copy it.';
    }
}
