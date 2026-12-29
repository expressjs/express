'use strict';

/**
 * Module dependencies.
 */

const db = require('../../db');

exports.engine = 'hbs';

exports.before = function (req, res, next) {
  const id = req.params.user_id;
  if (!id) return next();
  // pretend to query a database...
  process.nextTick(function () {
    req.user = db.users[Number.parseInt(id, 10)];
    // can't find that user
    if (!req.user) return next('route');
    // found it, move on to the routes
    next();
  });
};

exports.list = function (req, res, next) {
  res.render('list', { users: db.users });
};

exports.edit = function (req, res, next) {
  res.render('edit', { user: req.user });
};

exports.show = function (req, res, next) {
  res.render('show', { user: req.user });
};

exports.update = function (req, res, next) {
  const body = req.body;
  req.user.name = body.user.name;
  res.message('Information updated!');
  res.redirect('/user/' + req.user.id);
};
