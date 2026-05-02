/**
 * React Native/Web shim for `ws`.
 * Supabase realtime uses the global WebSocket in these environments.
 */
const WebSocketImpl =
  (typeof globalThis !== 'undefined' && globalThis.WebSocket) ||
  (typeof window !== 'undefined' && window.WebSocket) ||
  (typeof global !== 'undefined' && global.WebSocket);

module.exports = WebSocketImpl;
module.exports.default = WebSocketImpl;
