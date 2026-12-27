import { Meteor } from 'meteor/meteor';
import { Mongo } from 'meteor/mongo';
import { Random } from 'meteor/random';
import { expect } from 'chai';
import Tabular from '../server/main'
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
