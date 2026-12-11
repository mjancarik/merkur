const defaultConfig = require('../../jest.config.js');

module.exports = {
  ...defaultConfig,
  testEnvironment: 'jsdom',
  roots: ['<rootDir>/__tests__'],
  haste: { forceNodeFilesystemAPI: true, enableSymlinks: false },
};
