// Booking engine: public connection details (safe to publish — the database rules decide what anyone can see).
window.BOOKING_CONFIG = {
  url: 'https://edysufluwrvolbipzqox.supabase.co',
  key: 'sb_publishable_U6MjsShK-Sm52wspB6QERA_4SkFERBM',
  timezone: 'Asia/Bangkok',
  // guest booking page for each venue; venues not listed use /book/?venue=<id>
  pages: { hone: '/honebooking/' }
};
