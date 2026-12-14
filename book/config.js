// Booking engine: public connection details (safe to publish — the database rules decide what anyone can see).
window.BOOKING_CONFIG = {
  url: 'https://edysufluwrvolbipzqox.supabase.co',
  key: 'sb_publishable_U6MjsShK-Sm52wspB6QERA_4SkFERBM',
  timezone: 'Asia/Bangkok',
  // every venue's guest booking page is /book/?venue=<id>; add an entry here only to give a venue a different address
  pages: {},
  // photo shown on the venue's booking page and on the "choose a restaurant" page
  photos: {
    hone: '/img/hone.jpg', sampao: '/img/sampao.jpg', amore: '/img/amore.jpg', 'beso-beso': '/img/beso.jpg', lulu: '/img/lulu.jpg',
    baccarat: '/img/baccarat.jpg', 'house-of-savoy': '/img/savoy.jpg', 'upper-house': '/img/upperhouse.jpg',
    'upper-hong-kong': '/img/upperhk.jpg', '24-blvd': '/img/courtyard.jpg'
  }
};
