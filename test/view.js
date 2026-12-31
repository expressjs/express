'use strict';

const assert = require('node:assert');
const path = require('node:path');
const View = require('../lib/view');

describe('View', function () {
  it('should handle missing options object', function () {
    assert.throws(function () {
      return new View('name');
    }, /No default engine was specified and no extension was provided\./);
  });

  describe('.render(options, callback)', function () {
    it('should call back asynchronously when the engine is synchronous', function (done) {
      let sync = true;
      const view = new View('user.tmpl', {
        root: path.join(__dirname, 'fixtures'),
        engines: {
          '.tmpl': function (path, options, callback) {
            callback(null, 'rendered');
          }
        }
      });

      view.render({}, function (err, str) {
        if (err) return done(err);
        assert.strictEqual(sync, false);
        assert.strictEqual(str, 'rendered');
        done();
      });

      sync = false;
    });
  });
});

describe('View (missing engines/root)', function () {
  it('should not throw when options.engines is omitted', function () {
    const view = new View('foo.ejs', { defaultEngine: 'ejs' });
    assert.ok(view.engine);
  });

  it('should not throw when options.root is omitted', function () {
    const view = new View('foo.ejs', { defaultEngine: 'ejs' });
    assert.strictEqual(view.lookup('foo.ejs'), undefined);
  });
});
