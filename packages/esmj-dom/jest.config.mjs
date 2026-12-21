export default {
  testEnvironment: 'node',
  roots: ['<rootDir>/src/__tests__'],
  testMatch: ['**/__tests__/**/*Spec.mjs'],
  haste: { forceNodeFilesystemAPI: true, enableSymlinks: false },
};
