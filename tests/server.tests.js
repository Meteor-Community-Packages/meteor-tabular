import { expect } from 'chai';
import Tabular from '../server/main'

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
    it('is not implemented')
  })
})

