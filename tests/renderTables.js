import { Meteor } from 'meteor/meteor';
import { Mongo } from 'meteor/mongo';
import Tabular from 'meteor/aldeed:tabular';

// The collection and the name of the table rendered by the client rendering
// tests. A table must be defined on the client and on the server; each
// client test defines its own, with the options it tests, under this name.
export const RenderDocs = new Mongo.Collection('tabular_render_tests');
export const RENDER_TABLE = 'renderTestTable';

if (Meteor.isServer) {
  // eslint-disable-next-line no-new
  new Tabular.Table({
    name: RENDER_TABLE,
    collection: RenderDocs,
    columns: [{ data: 'title', title: 'Title' }],
  });
}
