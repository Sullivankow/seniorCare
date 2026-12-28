/** @type {import('jest').Config} */
module.exports = {
  preset: 'jest-expo',
  // Tests colocated in __tests__ folders (never in app/, where files become routes).
  testMatch: ['<rootDir>/src/**/__tests__/**/*.test.[jt]s?(x)'],
  // lucide-react-native ships ESM that Jest cannot load as CJS; icons are stubbed.
  moduleNameMapper: { '^lucide-react-native$': '<rootDir>/test/lucideMock.js' },
};
