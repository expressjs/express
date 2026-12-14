'use strict'

var assert = require('node:assert')
var View = require('../lib/view')

describe('View', function () {
  it('should handle missing options object', function () {
    assert.throws(function () {
      new View('name')
    }, /No default engine was specified and no extension was provided\./)
  })

  it('should treat a trailing dot as no extension', function () {
    assert.throws(function () {
      new View('name.')
    }, /No default engine was specified and no extension was provided\./)
  })

  it('should use the default engine for a trailing dot', function () {
    var view = new View('name.', {
      defaultEngine: 'tmpl',
      root: __dirname,
      engines: { '.tmpl': function () {} }
    })

    assert.strictEqual(view.ext, '.tmpl')
  })
})
