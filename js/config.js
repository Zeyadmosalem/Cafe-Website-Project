// Everything about the business that is likely to change lives here.
// Edit this file, not the page, to change the price or how orders arrive.
//
// The price is also written into index.html (so the page reads right before
// JavaScript loads). tests/site.test.mjs fails if the two disagree, so when
// you change `price`, search index.html for "EGP" and change those too.

const SZ_CONFIG = {
    // Price of one 16 oz Dalgona Coffee, in EGP. Set to 50 on 2026-11-30.
    price: 50,

    // Most cups one order can hold.
    maxCups: 10,

    // How the finished order is sent:
    //   'instagram' - copy the order and open a DM to the Instagram account
    //   'whatsapp'  - open WhatsApp with the order already typed
    //   'both'      - show both buttons and let the customer pick
    // 'whatsapp' and 'both' need whatsappNumber below.
    orderChannel: 'instagram',

    // Google Apps Script web app that saves each order to the Google Sheet
    // (see backend/SETUP.md). Looks like
    // 'https://script.google.com/macros/s/XXXX/exec'. Leave '' to not save.
    ordersEndpoint: '',

    instagram: 'szcoffee.eg',
    tiktok: 'szcoffee.eg',

    // International format, digits only, no + or leading 0.
    // Example for 010 1234 5678: '201012345678'. Leave '' to hide WhatsApp.
    whatsappNumber: '',

    // The three sugar levels. All cost the same.
    sugarLevels: [
        { id: 'light', name: 'Light' },
        { id: 'normal', name: 'Normal' },
        { id: 'extra', name: 'Extra' },
    ],

    paymentMethods: ['InstaPay', 'Vodafone Cash', 'Cash on delivery'],
};
