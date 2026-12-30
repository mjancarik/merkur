import testScript from '../testScript';

describe('Merkur component', () => {
  describe('isES9Supported() function', () => {
    beforeEach(() => {
      jest.spyOn(testScript, 'test');
    });

    afterEach(() => {
      jest.restoreAllMocks();
    });

    it('should return true', () => {
      const isES9Supported = testScript.isES9Supported();

      expect(isES9Supported).toEqual(true);
      expect(testScript.test).toHaveBeenCalledTimes(1);
    });

    it('should return true but not test again', () => {
      const isES9Supported = testScript.isES9Supported();

      expect(isES9Supported).toEqual(true);
      expect(testScript.test).toHaveBeenCalledTimes(0);
    });
  });

  describe('isES11Supported() function', () => {
    beforeEach(() => {
      jest.spyOn(testScript, 'test');
    });

    afterEach(() => {
      jest.restoreAllMocks();
    });

    it('should return true', () => {
      const isES11Supported = testScript.isES11Supported();

      expect(isES11Supported).toEqual(true);
      expect(testScript.test).toHaveBeenCalledTimes(4);
    });

    it('should return true but not test again', () => {
      const isES11Supported = testScript.isES11Supported();

      expect(isES11Supported).toEqual(true);
      expect(testScript.test).toHaveBeenCalledTimes(0);
    });
  });

  describe('isES13Supported() function', () => {
    beforeEach(() => {
      jest.spyOn(testScript, 'test');
    });

    afterEach(() => {
      jest.restoreAllMocks();
    });

    it('supports ES2022 without the ES2023 findLast method', () => {
      const { findLast } = Array.prototype;
      try {
        Array.prototype.findLast = undefined;
        expect(testScript.isES13Supported()).toEqual(true);
      } finally {
        Array.prototype.findLast = findLast;
      }
      expect(testScript.test).toHaveBeenCalledTimes(2);
    });

    it('should return true but not test again', () => {
      const isES13Supported = testScript.isES13Supported();

      expect(isES13Supported).toEqual(true);
      expect(testScript.test).toHaveBeenCalledTimes(0);
    });
  });

  describe('isES15Supported() function', () => {
    beforeEach(() => {
      jest.spyOn(testScript, 'test');
    });

    afterEach(() => {
      jest.restoreAllMocks();
    });

    it('should return true', () => {
      const isES15Supported = testScript.isES15Supported();

      expect(isES15Supported).toEqual(true);
      expect(testScript.test).toHaveBeenCalledTimes(2);
    });

    it('should return true but not test again', () => {
      const isES15Supported = testScript.isES15Supported();

      expect(isES15Supported).toEqual(true);
      expect(testScript.test).toHaveBeenCalledTimes(0);
    });
  });

  describe('test() function', () => {
    it('should return true', () => {
      expect(testScript.test('return typeof window !== "undefined"')).toEqual(
        true,
      );
    });

    it('should return false', () => {
      expect(testScript.test('return (function () {foo();})()')).toEqual(false);
    });
  });
});
