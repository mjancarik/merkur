const assert = require('node:assert/strict');
const { test } = require('node:test');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');

const widgetProperties = {
  name: 'my-widget',
  version: '1.0.0',
  containerSelector: '.widget',
  html: '<span>Widget content</span>',
  assets: [{ type: 'inlineStyle', source: '.widget { color: red; }' }],
  slot: {
    headline: {
      name: 'headline',
      containerSelector: '.headline',
      html: '<span>Slot content</span>',
    },
  },
};

for (const file of [
  './lib/index.js',
  './lib/index.cjs',
  './lib/index.mjs',
  './lib/index.es9.cjs',
  './lib/index.es9.mjs',
]) {
  test(`${file} renders React widgets and slots`, async () => {
    const { MerkurSlot, MerkurWidget } = await import(file);

    assert.equal(
      renderToStaticMarkup(
        React.createElement(MerkurSlot, {
          widgetProperties,
          slotName: 'headline',
        }),
      ),
      '<div class="headline"><span>Slot content</span></div>',
    );
    assert.equal(
      renderToStaticMarkup(
        React.createElement(MerkurWidget, { widgetProperties }),
      ),
      '<style>.widget { color: red; }</style><div class="widget"><span>Widget content</span></div>',
    );
  });
}
