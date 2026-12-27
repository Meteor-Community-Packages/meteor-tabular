import { Meteor } from 'meteor/meteor';
import { Mongo } from 'meteor/mongo';
import Tabular from 'meteor/aldeed:tabular';

// The collection and the name of the table rendered by the client rendering
// tests. A table must be defined on the client and on the server; each
// client test defines its own, with the options it tests, under this name.
export const RenderDocs = new Mongo.Collection('tabular_render_tests');
export const RENDER_TABLE = 'renderTestTable';
// The same, with `extraFields: ['notInTheTable']`
export const RENDER_TABLE_EXTRA = 'renderTestTableExtra';
// With the columns `markup` and `tags`, whose data has HTML in it
export const RENDER_TABLE_MARKUP = 'renderTestTableMarkup';

if (Meteor.isServer) {
  // eslint-disable-next-line no-new
  new Tabular.Table({
    name: RENDER_TABLE,
    collection: RenderDocs,
    columns: [{ data: 'title', title: 'Title' }],
  });
  // eslint-disable-next-line no-new
  new Tabular.Table({
    name: RENDER_TABLE_EXTRA,
    collection: RenderDocs,
    columns: [{ data: 'title', title: 'Title' }],
    extraFields: ['notInTheTable'],
  });
  // eslint-disable-next-line no-new
  new Tabular.Table({
    name: RENDER_TABLE_MARKUP,
    collection: RenderDocs,
    columns: [{ data: 'markup', title: 'Markup' }, { data: 'tags', title: 'Tags' }],
  });

  Meteor.startup(async () => {
    await RenderDocs.removeAsync({});
    await RenderDocs.insertAsync({ title: 'Alpha', notInTheTable: 'a', markup: '<b class="markup">Alpha</b>', tags: ['<i>one</i>', 'two'] });
    await RenderDocs.insertAsync({ title: 'Beta', notInTheTable: 'b', markup: 'Beta & "co"', tags: [] });
  });
}
