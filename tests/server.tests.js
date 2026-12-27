import { Meteor } from 'meteor/meteor';
import { Mongo } from 'meteor/mongo';
import { Random } from 'meteor/random';
import { DDP } from 'meteor/ddp-client';
import { expect } from 'chai';
import Tabular from '../server/main'
import getPubSelector from '../client/getPubSelector';
import './renderTables.js';

// Runs a publication's handler with a fake subscription that records what
// it would send to the client.
const runPublication = async (name, userId, ...args) => {
  const sub = {
    userId,
    messages: [],
    stopCallbacks: [],
    isReady: false,
    added (collection, id, fields) { this.messages.push({ msg: 'added', collection, id, fields }); },
    changed (collection, id, fields) { this.messages.push({ msg: 'changed', collection, id, fields }); },
    removed (collection, id) { this.messages.push({ msg: 'removed', collection, id }); },
    ready () { this.isReady = true; },
    onStop (fn) { this.stopCallbacks.push(fn); },
    stop () { this.stopCallbacks.forEach(fn => fn()); },
  };
  const result = await Meteor.server.publish_handlers[name].apply(sub, args);
  return { sub, result };
};

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

const records = sub => sub.messages.filter(m => m.collection === 'tabular_records');

describe('Tabular', () => {
  describe('Tabular - tablesByName', () => {
    it('should be an object', () => {
      expect(Tabular.tablesByName).to.be.an('object');
    })
  })

  describe('publications - tabular_genericPub', () => {
    const collection = new Mongo.Collection(`tabular_genericpub_${Random.id()}`);
    const table = (allow, allowFields) => {
      const name = `genericPubTest_${Random.id()}`;
      // eslint-disable-next-line no-new
      new Tabular.Table({ name, collection, columns: [{ data: 'title', title: 'Title' }], allow, allowFields });
      return name;
    };
    let id;

    before(async () => {
      id = await collection.insertAsync({ title: 'a', secret: 's' });
    });

    const docs = async result => (result ? result.fetchAsync() : []);

    it('publishes the documents when allow returns true', async () => {
      const { result } = await runPublication('tabular_genericPub', 'u1', table(() => true), [id], { title: 1 });
      expect((await docs(result)).map(d => d._id)).to.deep.equal([id]);
    });

    it('publishes nothing when allow returns false', async () => {
      const { sub, result } = await runPublication('tabular_genericPub', 'u1', table(() => false), [id], { title: 1 });
      expect(await docs(result)).to.deep.equal([]);
      expect(sub.isReady).to.equal(true);
    });

    it('publishes nothing when an async allow resolves to false', async () => {
      const { sub, result } = await runPublication('tabular_genericPub', 'u1', table(async () => false), [id], { secret: 1 });
      expect(await docs(result)).to.deep.equal([]);
      expect(sub.isReady).to.equal(true);
    });

    it('publishes the documents when an async allow resolves to true', async () => {
      const { result } = await runPublication('tabular_genericPub', 'u1', table(async () => true), [id], { title: 1 });
      expect((await docs(result)).map(d => d._id)).to.deep.equal([id]);
    });

    it('publishes nothing when an async allowFields resolves to false', async () => {
      const { sub, result } = await runPublication('tabular_genericPub', 'u1', table(() => true, async () => false), [id], { secret: 1 });
      expect(await docs(result)).to.deep.equal([]);
      expect(sub.isReady).to.equal(true);
    });
  })

  describe('publications - tabular_genericPub - what a client can ask for', () => {
    const collectionName = `tabular_genericpub_${Random.id()}`;
    const collection = new Mongo.Collection(collectionName);
    const table = (options) => {
      const name = `genericPubTest_${Random.id()}`;
      // eslint-disable-next-line no-new
      new Tabular.Table({ name, collection, columns: [{ data: 'title', title: 'Title' }], ...options });
      return name;
    };
    // The documents published to a logged-in client
    const publish = async (name, ...args) => {
      const { result } = await runPublication('tabular_genericPub', 'u1', name, ...args);
      return result ? result.fetchAsync() : [];
    };
    const error = async (promise) => {
      try {
        await promise;
      } catch (e) {
        return e;
      }
      return undefined;
    };
    let redId;
    let blueId;

    before(async () => {
      redId = await collection.insertAsync({ title: 'red', team: 'red', secret: 's-red', profile: { name: 'Red', phone: '1' } });
      blueId = await collection.insertAsync({ title: 'blue', team: 'blue', secret: 's-blue', profile: { name: 'Blue', phone: '2' } });
    });

    describe('ids', () => {
      it('publishes the documents with these ids', async () => {
        expect((await publish(table(), [redId, blueId])).map(d => d._id)).to.have.members([redId, blueId]);
        expect((await publish(table(), [blueId])).map(d => d._id)).to.deep.equal([blueId]);
      });

      it('refuses a regular expression', async () => {
        const e = await error(publish(table(), [/.*/]));
        expect(e && e.errorType).to.equal('Match.Error');
      });

      it('refuses a query operator', async () => {
        const e = await error(publish(table(), [{ $ne: null }]));
        expect(e && e.errorType).to.equal('Match.Error');
      });

      it('accepts Mongo ObjectIDs', async () => {
        const objectIdCollection = new Mongo.Collection(`tabular_genericpub_${Random.id()}`, { idGeneration: 'MONGO' });
        const objectId = await objectIdCollection.insertAsync({ title: 'a' });
        const name = table({ collection: objectIdCollection });
        expect(objectId).to.be.instanceof(Mongo.ObjectID);
        expect((await publish(name, [objectId])).map(d => d.title)).to.deep.equal(['a']);
      });
    });

    describe('selector option', () => {
      it('publishes only the documents it matches', async () => {
        const name = table({ selector: () => ({ team: 'blue' }) });
        expect((await publish(name, [redId, blueId])).map(d => d._id)).to.deep.equal([blueId]);
        expect(await publish(name, [redId])).to.deep.equal([]);
      });

      it('can be async', async () => {
        const name = table({ selector: async () => ({ team: 'blue' }) });
        expect((await publish(name, [redId, blueId])).map(d => d._id)).to.deep.equal([blueId]);
      });

      it('is given the user id', async () => {
        const name = table({ selector: userId => ({ team: userId === 'u1' ? 'red' : 'none' }) });
        expect((await publish(name, [redId, blueId])).map(d => d._id)).to.deep.equal([redId]);
      });

      it('publishes all the ids when it is empty', async () => {
        const name = table({ selector: () => ({}) });
        expect((await publish(name, [redId, blueId])).map(d => d._id)).to.have.members([redId, blueId]);
      });

      it('publishes nothing when it returns no selector', async () => {
        const name = table({ selector: () => undefined });
        const { sub, result } = await runPublication('tabular_genericPub', 'u1', name, [redId, blueId]);
        expect(result).to.equal(undefined);
        expect(sub.isReady).to.equal(true);
      });
    });

    describe('pub option', () => {
      it('does not publish a table that has its own publication', async () => {
        const name = table({ pub: 'tabular_test_ownPublication' });
        const { sub, result } = await runPublication('tabular_genericPub', 'u1', name, [redId, blueId]);
        expect(result).to.equal(undefined);
        expect(sub.isReady).to.equal(true);
      });
    });

    describe('fields', () => {
      const fieldsOf = doc => Object.keys(doc).sort();

      it('publishes the fields of the table when none is asked for', async () => {
        const [doc] = await publish(table(), [redId]);
        expect(fieldsOf(doc)).to.deep.equal(['_id', 'title']);
      });

      it('does not publish a field that is not in the table', async () => {
        const [doc] = await publish(table(), [redId], { title: 1, secret: 1 });
        expect(fieldsOf(doc)).to.deep.equal(['_id', 'title']);

        const [other] = await publish(table(), [redId], { secret: 1 });
        expect(fieldsOf(other)).to.deep.equal(['_id', 'title']);
      });

      it('publishes the extraFields', async () => {
        const name = table({ extraFields: ['team'] });
        const [doc] = await publish(name, [redId], { title: 1, team: 1, secret: 1 });
        expect(fieldsOf(doc)).to.deep.equal(['_id', 'team', 'title']);
      });

      it('publishes only the fields asked for among those of the table', async () => {
        const name = table({ extraFields: ['team'] });
        const [doc] = await publish(name, [redId], { team: 1 });
        expect(fieldsOf(doc)).to.deep.equal(['_id', 'team']);
      });

      it('publishes the whole sub-document of a column', async () => {
        const name = table({ columns: [{ data: 'profile.name', title: 'Name' }] });
        const [doc] = await publish(name, [redId], { profile: 1 });
        expect(doc.profile).to.deep.equal({ name: 'Red', phone: '1' });
        expect(fieldsOf(doc)).to.deep.equal(['_id', 'profile']);
      });

      it('publishes the sub-fields with extraFieldWithSubDocument', async () => {
        const name = table({
          columns: [{ data: 'profile.name', title: 'Name' }],
          extraFields: ['team'],
          extraFieldWithSubDocument: true,
        });
        const [doc] = await publish(name, [redId], { 'profile.name': 1, team: 1 });
        expect(doc.profile).to.deep.equal({ name: 'Red' });
        expect(fieldsOf(doc)).to.deep.equal(['_id', 'profile', 'team']);
      });

      it('publishes whole documents for a table without fields', async () => {
        const name = table({ columns: [{ title: 'Actions' }] });
        const [doc] = await publish(name, [redId], {});
        expect(fieldsOf(doc)).to.deep.equal(['_id', 'profile', 'secret', 'team', 'title']);
      });
    });

    describe('over DDP', () => {
      // A second connection to this server, which is not logged in
      const subscribe = (connection, ...args) => new Promise((resolve) => {
        connection.subscribe('tabular_genericPub', ...args, {
          onReady: () => resolve({ ready: true }),
          onStop: e => resolve({ ready: false, error: e }),
        });
      });
      let connection;
      let remote;

      before(() => {
        connection = DDP.connect(Meteor.absoluteUrl());
        remote = new Mongo.Collection(collectionName, { connection });
      });

      after(() => {
        connection.disconnect();
      });

      it('publishes the documents of a table with a selector and no allow', async () => {
        const name = table({ selector: () => ({ team: 'blue' }) });
        const { ready } = await subscribe(connection, name, [redId, blueId]);
        expect(ready).to.equal(true);
        expect(remote.find().fetch()).to.deep.equal([{ _id: blueId, title: 'blue' }]);
      });

      it('refuses a regular expression', async () => {
        const name = table({ selector: () => ({ team: 'red' }) });
        const { ready, error: e } = await subscribe(connection, name, [/.*/]);
        expect(ready).to.equal(false);
        expect(e && e.error).to.equal(400);
        expect(remote.find({ team: 'red' }).count()).to.equal(0);
        expect(remote.find({ title: 'red' }).count()).to.equal(0);
      });
    });
  })

  describe('publications - tabular_getInfo - what a client can ask for', () => {
    const collectionName = `tabular_getinfo_client_${Random.id()}`;
    const collection = new Mongo.Collection(collectionName);
    const columns = [{ data: 'title', title: 'Title' }];
    const table = (options) => {
      const name = `getInfoClientTest_${Random.id()}`;
      // eslint-disable-next-line no-new
      new Tabular.Table({ name, collection, columns, ...options });
      return name;
    };
    // The ids sent to a logged-in client, or the error it gets
    const getInfo = async (name, selector, sort = []) => {
      let run;
      try {
        run = await runPublication('tabular_getInfo', 'u1', name, selector, sort, 0, 10);
      } catch (e) {
        return { error: e };
      }
      run.sub.stop();
      const sent = records(run.sub);
      return { ids: sent.length ? sent[0].fields.ids : [] };
    };
    const refused = (result) => {
      expect(result.ids).to.equal(undefined);
      expect(result.error && result.error.error).to.equal('tabular-not-allowed');
    };
    let redId;
    let blueId;

    before(async () => {
      redId = await collection.insertAsync({ title: 'red', team: 'red', secret: 's-red', profile: { name: 'Red', phone: '1' }, tags: [{ label: 'a' }] });
      blueId = await collection.insertAsync({ title: 'blue', team: 'blue', secret: 's-blue', profile: { name: 'Blue', phone: '2' }, tags: [{ label: 'b' }] });
    });

    describe('selector', () => {
      it('accepts no selector', async () => {
        expect((await getInfo(table(), null)).ids).to.have.members([redId, blueId]);
        expect((await getInfo(table(), undefined)).ids).to.have.members([redId, blueId]);
        expect((await getInfo(table(), {})).ids).to.have.members([redId, blueId]);
      });

      it('accepts a field of the table', async () => {
        expect((await getInfo(table(), { title: 'red' })).ids).to.deep.equal([redId]);
      });

      it('accepts the _id', async () => {
        expect((await getInfo(table(), { _id: { $in: [blueId] } })).ids).to.deep.equal([blueId]);
      });

      it('accepts the selector the client builds for a search', async () => {
        const search = getPubSelector({ title: { $ne: 'blue' } }, 're 12', ['title'], true, true, null, columns);
        expect(search.$and[1].$or).to.have.length(3);
        expect((await getInfo(table(), search)).ids).to.deep.equal([redId]);
      });

      it('accepts the fields inside the sub-document of a column', async () => {
        const name = table({ columns: [{ data: 'profile.name', title: 'Name' }] });
        expect((await getInfo(name, { 'profile.name': 'Red' })).ids).to.deep.equal([redId]);
        expect((await getInfo(name, { 'profile.phone': '2' })).ids).to.deep.equal([blueId]);
      });

      it('accepts the field of a column on an array, as the client searches it', async () => {
        const name = table({ columns: [{ data: 'tags[0].label', title: 'Tag' }] });
        expect((await getInfo(name, { 'tags.label': { $regex: 'b', $options: 'i' } })).ids).to.deep.equal([blueId]);
      });

      it('accepts a field from extraFields', async () => {
        const name = table({ extraFields: ['team'] });
        expect((await getInfo(name, { team: 'blue' })).ids).to.deep.equal([blueId]);
      });

      it('accepts a field from selectorFields', async () => {
        const name = table({ selectorFields: ['team'] });
        expect((await getInfo(name, { team: 'blue' })).ids).to.deep.equal([blueId]);
        expect((await getInfo(name, { $or: [{ team: 'blue' }, { title: 'red' }] })).ids).to.have.members([redId, blueId]);
      });

      it('accepts any field for a table without fields, which publishes whole documents', async () => {
        const name = table({ columns: [{ title: 'Nothing' }] });
        expect((await getInfo(name, { secret: 's-red' })).ids).to.deep.equal([redId]);
      });

      it('refuses a field that is not in the table', async () => {
        refused(await getInfo(table(), { secret: 's-red' }));
        refused(await getInfo(table(), { team: 'red' }));
        refused(await getInfo(table(), { title: 'red', secret: { $gt: '' } }));
      });

      it('refuses it wherever it is in the selector', async () => {
        refused(await getInfo(table(), { $and: [{ title: 'red' }, { secret: 's-red' }] }));
        refused(await getInfo(table(), { $or: [{ title: 'red' }, { $nor: [{ secret: 's-red' }] }] }));
      });

      it('refuses the field next to a column field with extraFieldWithSubDocument', async () => {
        const name = table({
          columns: [{ data: 'profile.name', title: 'Name' }],
          extraFields: ['title'],
          extraFieldWithSubDocument: true,
        });
        expect((await getInfo(name, { 'profile.name': 'Red' })).ids).to.deep.equal([redId]);
        refused(await getInfo(name, { 'profile.phone': '1' }));
        refused(await getInfo(name, { profile: { name: 'Red', phone: '1' } }));
      });

      it('refuses a field that only starts like a field of the table', async () => {
        refused(await getInfo(table(), { titles: 'red' }));
      });

      it('refuses every other field for a table without fields that has its own publication', async () => {
        const name = table({ columns: [{ title: 'Nothing' }], pub: 'somePublication', selectorFields: ['team'] });
        expect((await getInfo(name, { team: 'red' })).ids).to.deep.equal([redId]);
        refused(await getInfo(name, { secret: 's-red' }));
      });

      it('refuses an operator that is not allowed', async () => {
        refused(await getInfo(table(), { $where: 'true' }));
        refused(await getInfo(table(), { $expr: { $eq: ['$title', '$team'] } }));
        refused(await getInfo(table(), { title: { $where: 'true' } }));
        refused(await getInfo(table(), { $or: [{ title: { $not: { $where: 'true' } } }] }));
        // Also for a table without fields
        refused(await getInfo(table({ columns: [{ title: 'Nothing' }] }), { $where: 'true' }));
      });

      it('refuses a selector that is not made of selectors', async () => {
        refused(await getInfo(table(), { $and: { secret: 's-red' } }));
        refused(await getInfo(table(), { $or: ['secret'] }));
      });

      it('does not restrict the selector option of the table', async () => {
        const name = table({ selector: () => ({ team: 'blue' }) });
        expect((await getInfo(name, {})).ids).to.deep.equal([blueId]);
        expect((await getInfo(name, { title: 'red' })).ids).to.deep.equal([]);
      });

      it('does not restrict what changeSelector returns', async () => {
        const name = table({ changeSelector: selector => ({ $and: [selector, { secret: 's-blue' }] }) });
        expect((await getInfo(name, {})).ids).to.deep.equal([blueId]);
      });

      it('does not call changeSelector with a selector it refuses', async () => {
        let called = false;
        const name = table({ changeSelector: (selector) => { called = true; return selector; } });
        refused(await getInfo(name, { secret: 's-red' }));
        expect(called).to.equal(false);
      });
    });

    describe('sort', () => {
      it('accepts a field of the table', async () => {
        expect((await getInfo(table(), {}, [['title', 'asc']])).ids).to.deep.equal([blueId, redId]);
        expect((await getInfo(table(), {}, [['title', 'desc']])).ids).to.deep.equal([redId, blueId]);
      });

      it('accepts no sort', async () => {
        expect((await getInfo(table(), {}, null)).ids).to.have.members([redId, blueId]);
        expect((await getInfo(table(), {}, undefined)).ids).to.have.members([redId, blueId]);
      });

      it('accepts a field from selectorFields', async () => {
        const name = table({ selectorFields: ['secret'] });
        expect((await getInfo(name, {}, [['secret', 'desc']])).ids).to.deep.equal([redId, blueId]);
      });

      it('refuses a field that is not in the table', async () => {
        refused(await getInfo(table(), {}, [['secret', 'asc']]));
        refused(await getInfo(table(), {}, [['title', 'asc'], ['secret', 'asc']]));
      });

      it('refuses a sort that is not a list of fields and directions', async () => {
        refused(await getInfo(table(), {}, ['title']));
        refused(await getInfo(table(), {}, [['title', { $meta: 'textScore' }]]));
        refused(await getInfo(table(), {}, [['title', 'asc', 'secret']]));
        refused(await getInfo(table(), {}, [[{ secret: 1 }, 'asc']]));
      });
    });

    describe('selectorFields option', () => {
      it('has to be a list of field names', () => {
        const define = selectorFields => () => table({ selectorFields });
        expect(define('team')).to.throw(/selectorFields/);
        expect(define([{ team: 1 }])).to.throw(/selectorFields/);
        expect(define([])).not.to.throw();
      });

      it('is not passed to DataTables', () => {
        expect(Tabular.tablesByName[table({ selectorFields: ['team'] })].options).not.to.have.property('selectorFields');
      });
    });

    describe('over DDP', () => {
      const subscribe = (connection, ...args) => new Promise((resolve) => {
        const handle = connection.subscribe('tabular_getInfo', ...args, {
          onReady: () => resolve({ ready: true, handle }),
          onStop: e => resolve({ ready: false, error: e }),
        });
      });
      let connection;
      let remote;

      before(() => {
        connection = DDP.connect(Meteor.absoluteUrl());
        remote = new Mongo.Collection('tabular_records', { connection });
      });

      after(() => {
        connection.disconnect();
      });

      it('sends the ids for a selector on a field of the table', async () => {
        const name = table();
        const { ready, handle } = await subscribe(connection, name, { title: 'red' }, [['title', 'asc']], 0, 10);
        expect(ready).to.equal(true);
        expect(remote.findOne(name).ids).to.deep.equal([redId]);
        handle.stop();
      });

      it('refuses a selector on a field that is not in the table', async () => {
        const name = table();
        const { ready, error: e } = await subscribe(connection, name, { secret: 's-red' }, [], 0, 10);
        expect(ready).to.equal(false);
        expect(e && e.error).to.equal('tabular-not-allowed');
        expect(e.reason).to.match(/selectorFields/).and.to.match(/"secret"/);
        expect(remote.findOne(name)).to.equal(undefined);
      });
    });
  })

  describe('publications - tabular_getInfo', () => {
    const collection = new Mongo.Collection(`tabular_getinfo_${Random.id()}`);
    const tableName = `getInfoTest_${Random.id()}`;
    // eslint-disable-next-line no-new
    new Tabular.Table({
      name: tableName,
      collection,
      columns: [{ data: 'title', title: 'Title' }],
    });

    beforeEach(async () => {
      await collection.removeAsync({});
    });

    it('sends the ids of the existing documents once', async () => {
      const ids = [];
      for (const title of ['a', 'b', 'c']) {
        ids.push(await collection.insertAsync({ title }));
      }
      const { sub } = await runPublication('tabular_getInfo', null, tableName, {}, [], 0, 10);
      await wait(200);
      try {
        expect(sub.isReady).to.equal(true);
        const sent = records(sub);
        expect(sent.map(m => m.msg)).to.deep.equal(['added']);
        expect(sent[0].fields.ids).to.have.members(ids);
        expect(sent[0].fields.recordsTotal).to.equal(3);
      } finally {
        sub.stop();
      }
    });

    it('sends the new ids when a document is added', async () => {
      const firstId = await collection.insertAsync({ title: 'a' });
      const { sub } = await runPublication('tabular_getInfo', null, tableName, {}, [], 0, 10);
      await wait(200);
      try {
        const newId = await collection.insertAsync({ title: 'b' });
        // Well before the 10 s periodic refresh
        await wait(500);
        const last = records(sub).pop();
        expect(last.fields.ids).to.have.members([firstId, newId]);
        expect(last.fields.recordsTotal).to.equal(2);
      } finally {
        sub.stop();
      }
    });

    it('sends the remaining ids when a document is removed', async () => {
      const firstId = await collection.insertAsync({ title: 'a' });
      const secondId = await collection.insertAsync({ title: 'b' });
      const { sub } = await runPublication('tabular_getInfo', null, tableName, {}, [], 0, 10);
      await wait(200);
      try {
        await collection.removeAsync(secondId);
        await wait(500);
        const last = records(sub).pop();
        expect(last.fields.ids).to.deep.equal([firstId]);
        expect(last.fields.recordsTotal).to.equal(1);
      } finally {
        sub.stop();
      }
    });
  })
})
