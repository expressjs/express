'use strict'

var assert = require('node:assert')
var path = require('node:path')
var View = require('../lib/view')

describe('View', function () {
  it('should handle missing options object', function () {
    assert.throws(function () {
      new View('name')
    }, /No default engine was specified and no extension was provided\./)
  })

  describe('.render(options, callback)', function () {
    it('should call back asynchronously when the engine is synchronous', function (done) {
      var sync = true
      var view = new View('user.tmpl', {
        root: path.join(__dirname, 'fixtures'),
        engines: {
          '.tmpl': function (path, options, callback) {
            callback(null, 'rendered')
          }
        }
      })

      view.render({}, function (err, str) {
        if (err) return done(err)
        assert.strictEqual(sync, false)
        assert.strictEqual(str, 'rendered')
        done()
      })

      sync = false
    })
  })
})
