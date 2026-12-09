const assert = require('node:assert/strict');
const { test } = require('node:test');

for (const specifier of [
  '@merkur/integration-custom-element/server',
  '@merkur/integration-custom-element/server/index.js',
]) {
  test(`${specifier} is not exposed as a package export`, async () => {
    assert.throws(() => require.resolve(specifier), {
      code: 'ERR_PACKAGE_PATH_NOT_EXPORTED',
    });
    await assert.rejects(import(specifier), {
      code: 'ERR_PACKAGE_PATH_NOT_EXPORTED',
    });
  });
}
