// Pure order logic: no DOM, so tests/order.test.mjs can run it in Node.
// Depends on SZ_CONFIG from js/config.js, which loads first.

// cups: { light: 0, normal: 2, extra: 1 }
function countCups(cups) {
    return Object.values(cups).reduce((sum, n) => sum + (Number(n) || 0), 0);
}

function orderTotal(cups, config = SZ_CONFIG) {
    return countCups(cups) * config.price;
}

function formatEGP(amount) {
    return `${amount} EGP`;
}

// Returns a list of problems; empty means the order can be sent.
function validateOrder(order, config = SZ_CONFIG) {
    const problems = [];
    const total = countCups(order.cups);
    if (total < 1) problems.push('Pick at least one cup.');
    if (total > config.maxCups) problems.push(`One order can hold up to ${config.maxCups} cups.`);
    if (!order.name?.trim()) problems.push('Tell us your name.');
    if (!/^01[0125]\d{8}$/.test((order.phone || '').replace(/\s+/g, ''))) {
        problems.push('Add an Egyptian mobile number, like 010 1234 5678.');
    }
    if (!order.address?.trim()) problems.push('Tell us where to deliver.');
    if (!config.paymentMethods.includes(order.payment)) problems.push('Choose how you will pay.');
    return problems;
}

// The text the customer sends us.
function buildOrderMessage(order, config = SZ_CONFIG) {
    const cupLines = config.sugarLevels
        .filter((level) => Number(order.cups[level.id]) > 0)
        .map((level) => `${order.cups[level.id]} x ${level.name} sugar`);
    const count = countCups(order.cups);

    const lines = [
        'Hi SZ Coffee! New pre-order:',
        '',
        `Dalgona Coffee (16 oz): ${cupLines.join(', ')}`,
        `Cups: ${count}`,
        `Total: ${formatEGP(orderTotal(order.cups, config))}`,
        '',
        `Name: ${order.name.trim()}`,
        `Phone: ${order.phone.replace(/\s+/g, '')}`,
        `Deliver to: ${order.address.trim()}`,
        `Paying with: ${order.payment}`,
    ];
    if (order.time?.trim()) lines.push(`Preferred time: ${order.time.trim()}`);
    if (order.notes?.trim()) lines.push(`Notes: ${order.notes.trim()}`);
    return lines.join('\n');
}

function instagramLink(config = SZ_CONFIG) {
    return `https://ig.me/m/${config.instagram}`;
}

function whatsappLink(message, config = SZ_CONFIG) {
    return `https://wa.me/${config.whatsappNumber}?text=${encodeURIComponent(message)}`;
}

// Which buttons to show after the order is built.
function orderChannels(config = SZ_CONFIG) {
    const hasWhatsapp = /^\d{8,15}$/.test(config.whatsappNumber);
    if (config.orderChannel === 'whatsapp' && hasWhatsapp) return ['whatsapp'];
    if (config.orderChannel === 'both' && hasWhatsapp) return ['whatsapp', 'instagram'];
    return ['instagram'];
}
