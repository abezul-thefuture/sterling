/**
 * Minimal shim for Node's `stream` module used by `ws`.
 * We don't use Node streams in React Native; this only satisfies module resolution.
 */
class Duplex {}

module.exports = { Duplex };
module.exports.default = { Duplex };
