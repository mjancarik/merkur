/** @jest-environment node */

import AbstractMerkurWidget from '../AbstractMerkurWidget';

it('detects that server rendering has no browser', () => {
  expect(new AbstractMerkurWidget()._isClient()).toBe(false);
});
