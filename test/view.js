'use strict'

var assert = require('node:assert')
var View = require('../lib/view')
var ejs = require('ejs')

describe('View', function () {
  it('should handle missing options object', function () {
    assert.throws(function () {
      new View('name')
    }, /No default engine was specified and no extension was provided\./)
  })

  it('should default missing engines to an empty object', function () {
    var view = new View('name.ejs', { root: __dirname })

    assert.strictEqual(view.engine, ejs.__express)
  })

  it('should handle an omitted root without resolving undefined', function () {
    var view = new View('name.ejs', { engines: { '.ejs': ejs.__express } })

    assert.strictEqual(view.path, undefined)
  })
})
