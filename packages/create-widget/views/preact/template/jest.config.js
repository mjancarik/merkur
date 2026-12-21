const config = require('@merkur/tools/jest.config.js');

config.setupFilesAfterEnv = ['./jest.setup.js'];
module.exports = {
  ...config,
  transform: {
    '^.+\\.(?:[jt]sx?|mjs)$': [
      'es-jest',
      { jsx: 'automatic', jsxImportSource: 'preact' },
    ],
  },
  transformIgnorePatterns: ['/node_modules/(?!preact/)'],
};
