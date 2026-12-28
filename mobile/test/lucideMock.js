// Stub ESM-safe : les icônes ne participent pas aux assertions des tests.
/* eslint-disable no-undef */
const NullIcon = () => null;
module.exports = new Proxy({}, { get: () => NullIcon });
