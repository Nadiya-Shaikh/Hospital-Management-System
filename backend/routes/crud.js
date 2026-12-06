const express = require('express');
const { protect, requireRole } = require('../middleware/auth');
const { STAFF } = require('../models/User');

// Builds a full CRUD router for any Mongoose model.
//   GET /        list      POST /     create
//   GET /:id     one       PUT /:id   update      DELETE /:id  remove
//
// options
//   populate       referenced documents to fill in
//   read / write / remove   roles allowed for each kind of action
//   scope(req)     extra filter, e.g. a doctor only sees their own appointments
//   filters        query string keys that may be used to filter the list (?status=Paid)
//   before(body, id, req, existing)   extra business rules before saving (may throw)
//   beforeDelete(id)        can refuse a delete when other records still use this one
//   sort           list order
const SYSTEM_FIELDS = ['_id', '__v', 'createdAt', 'updatedAt'];

module.exports = (Model, options = {}) => {
  const {
    populate = null,
    read = STAFF,
    write = STAFF,
    remove = ['admin'],
    scope = () => ({}),
    filters = [],
    before = null,
    beforeDelete = null,
    sort = { createdAt: -1 },
    readonlyFields = [],
  } = options;

  const router = express.Router();
  router.use(protect);

  const withRefs = (query) => (populate ? query.populate(populate) : query);
  const findOne = async (req) => Model.findOne({ ...(await scope(req)), _id: req.params.id });
  const clean = (body) => {
    const data = { ...body };
    [...SYSTEM_FIELDS, ...readonlyFields].forEach((k) => delete data[k]);
    return data;
  };

  router.get('/', requireRole(...read), async (req, res) => {
    const filter = { ...(await scope(req)) };
    for (const key of filters) {
      if (typeof req.query[key] === 'string' && req.query[key]) filter[key] = req.query[key];
    }
    res.json(await withRefs(Model.find(filter).sort(sort)));
  });

  router.get('/:id', requireRole(...read), async (req, res) => {
    const doc = await withRefs(Model.findOne({ ...(await scope(req)), _id: req.params.id }));
    if (!doc) return res.status(404).json({ message: 'Record not found' });
    res.json(doc);
  });

  router.post('/', requireRole(...write), async (req, res) => {
    const data = clean(req.body);
    if (before) await before(data, null, req);
    const doc = await Model.create(data);
    res.status(201).json(populate ? await doc.populate(populate) : doc);
  });

  // load + set + save (instead of findByIdAndUpdate) so validators and pre('validate') hooks always run
  router.put('/:id', requireRole(...write), async (req, res) => {
    const doc = await findOne(req);
    if (!doc) return res.status(404).json({ message: 'Record not found' });

    const data = clean(req.body);
    if (before) await before({ ...doc.toObject(), ...data }, doc._id, req, doc);
    for (const [key, value] of Object.entries(data)) {
      doc.set(key, value === null || value === '' ? undefined : value); // null / '' clears a field
    }
    await doc.save();
    res.json(populate ? await doc.populate(populate) : doc);
  });

  router.delete('/:id', requireRole(...remove), async (req, res) => {
    const doc = await findOne(req);
    if (!doc) return res.status(404).json({ message: 'Record not found' });
    if (beforeDelete) await beforeDelete(doc._id);
    await doc.deleteOne();
    res.json({ message: 'Deleted successfully' });
  });

  return router;
};
