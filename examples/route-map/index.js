'use strict';

/**
 * Module dependencies.
 */

const escapeHtml = require('escape-html');
const express = require('../../lib/express');

const verbose = process.env.NODE_ENV !== 'test';

const app = module.exports = express();

app.map = function (a, route) {
  route = route || '';
  for (const key in a) {
    switch (typeof a[key]) {
      // { '/path': { ... }}
      case 'object':
        app.map(a[key], route + key);
        break;
      // get: function(){ ... }
      case 'function':
        if (verbose) console.log('%s %s', key, route);
        app[key](route, a[key]);
        break;
    }
  }
};

const users = {
  list: function (req, res) {
    res.send('user list');
  },

  get: function (req, res) {
    res.send('user ' + escapeHtml(req.params.uid));
  },

  delete: function (req, res) {
    res.send('delete users');
  }
};

const pets = {
  list: function (req, res) {
    res.send('user ' + escapeHtml(req.params.uid) + '\'s pets');
  },

  delete: function (req, res) {
    res.send('delete ' + escapeHtml(req.params.uid) + '\'s pet ' + escapeHtml(req.params.pid));
  }
};

app.map({
  '/users': {
    get: users.list,
    delete: users.delete,
    '/:uid': {
      get: users.get,
      '/pets': {
        get: pets.list,
        '/:pid': {
          delete: pets.delete
        }
      }
    }
  }
});

/* istanbul ignore next */
if (require.main === module) {
  app.listen(3000);
  console.log('Express started on port 3000');
}
