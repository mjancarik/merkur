const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');
const { pathToFileURL } = require('node:url');

const root = path.resolve(__dirname, '../..');

test('shared Rollup configuration leaves input transforms to each package', async () => {
  const { createRollupConfig } = await import(
    pathToFileURL(path.join(root, 'createRollupConfig.mjs')).href
  );

  assert.deepEqual(createRollupConfig().plugins, []);
});

for (const file of [
  'index.js',
  'index.cjs',
  'index.mjs',
  'index.es9.cjs',
  'index.es9.mjs',
  'index.umd.js',
]) {
  test(`Preact selector ${file} creates a provider`, async () => {
    const target = path.join(root, 'packages/plugin-select-preact/lib', file);
    const { SelectProvider } = file.endsWith('.mjs')
      ? await import(pathToFileURL(target).href)
      : require(target);
    const widget = { name: 'widget' };
    const children = 'content';
    const vnode = SelectProvider({ widget, children });

    assert.equal(typeof vnode.type, 'function');
    assert.equal(vnode.props.value, widget);
    assert.equal(vnode.props.children, children);
  });
}

test('Preact selector UMD renders a provider through its browser-global branch', () => {
  const context = vm.createContext({
    Merkur: { Core: require('@merkur/core') },
    reselect: require('reselect'),
    preactHooks: require('preact/hooks'),
    preact: require('preact'),
  });
  const target = path.join(
    root,
    'packages/plugin-select-preact/lib/index.umd.js',
  );
  vm.runInContext(fs.readFileSync(target, 'utf8'), context, {
    filename: target,
  });

  const widget = { name: 'widget' };
  const vnode = context.merkurPluginSelectPreact.SelectProvider({
    widget,
    children: 'content',
  });
  assert.equal(typeof vnode.type, 'function');
  assert.equal(vnode.props.value, widget);
  assert.equal(vnode.props.children, 'content');
});
