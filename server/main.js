import { Meteor } from 'meteor/meteor';
import { Mongo } from 'meteor/mongo';
import { check, Match } from 'meteor/check';
import { _ } from 'meteor/underscore';
import Tabular from '../common/Tabular';
import { cleanFieldName, getSearchPaths, getTokens, transformSortArray } from '../common/util';
import { checkClientSelector, checkClientSort } from './clientSelector';

const DEFAULT_MAX_TOKENS = 5;
const DEFAULT_MIN_TOKEN_LENGTH = 3;

/*
 * These are the two publications used by TabularTable.
 *
 * The genericPub one can be overridden by supplying a `pub`
 * property with a different publication name. This publication
 * is given only the list of ids and requested fields. You may
 * want to override it if you need to publish documents from
 * related collections along with the table collection documents.
 *
 * The getInfo one runs first and handles all the complex logic
 * required by this package, so that you don't have to duplicate
 * this logic when overriding the genericPub function.
 *
 * Having two publications also allows fine-grained control of
 * reactivity on the client.
 */

// The fields a table publishes: those of its columns, plus `extraFields`.
// This is what the client computes in client/tableInit.js and asks for.
function getTableFields(table) {
  const tableFields = {};
  let columns = table.options.columns || [];
  if (typeof columns === 'function') {
    columns = columns();
  }
  columns.forEach(({ data }) => {
    if (typeof data === 'string') {
      const keepPath = table.extraFields && table.extraFieldWithSubDocument;
      tableFields[keepPath ? data : cleanFieldName(data)] = 1;
    }
  });
  return _.extend(tableFields, table.extraFields);
}

// The fields a client may name in the selector and the sort it sends to
// tabular_getInfo: the fields the table publishes, under the names the
// client of this package uses for them in a search and a sort, and the
// fields of the table's `selectorFields` option. `null` stands for every
// field: a table without any field publishes whole documents.
function getClientFields(table) {
  const tableFields = getTableFields(table);
  if (_.isEmpty(tableFields) && table.pub === 'tabular_genericPub') {
    return null;
  }
  const clientFields = _.keys(tableFields);
  let columns = table.options.columns || [];
  if (typeof columns === 'function') {
    columns = columns();
  }
  columns.forEach(({ data }) => {
    if (typeof data === 'string') {
      // As in a sort, and as in a search (see cleanFieldNameForSearch)
      clientFields.push(data, data.replace(/\[\w+\]/, ''));
    }
  });
  return clientFields.concat(table.selectorFields || []);
}

Meteor.publish('tabular_genericPub', async function (tableName, ids, fields) {
  check(tableName, String);
  // Only document ids: anything else in `$in`, such as a regular expression,
  // is a query of its own.
  check(ids, [Match.OneOf(String, Mongo.ObjectID)]);
  check(fields, Match.Optional(Object));
  //console.debug( 'ids', ids );

  const table = Tabular.tablesByName[tableName];
  if (!table) {
    // We throw an error in the other pub, so no need to throw one here
    this.ready();
    return;
  }

  // A table that has its own publication is published by that one only,
  // with its own checks.
  if (table.pub !== 'tabular_genericPub') {
    this.ready();
    return;
  }

  // Check security. We call this in both publications.
  // allow and allowFields can be async (as in tabular_getInfo)
  if (typeof table.allow === 'function' && !(await table.allow(this.userId, fields))) {
    this.ready();
    return;
  }

  // Check security for fields. We call this only in this publication
  if (typeof table.allowFields === 'function' && !(await table.allowFields(this.userId, fields))) {
    this.ready();
    return;
  }

  // Apply the server side selector specified in the tabular
  // table constructor, as tabular_getInfo does: the ids come
  // from the client.
  let selector = { _id: { $in: ids } };
  if (typeof table.selector === 'function') {
    const tableSelector = await table.selector(this.userId);
    // A selector function that returns no selector publishes nothing
    if (!_.isObject(tableSelector)) {
      this.ready();
      return;
    }
    selector = { $and: [tableSelector, selector] };
  }

  // Publish the table's fields only: those the client asked for among
  // them, or all of them. A table without any field publishes whole
  // documents, which is what its own client asks for.
  const tableFields = getTableFields(table);
  const findOptions = {};
  if (!_.isEmpty(tableFields)) {
    const requested = _.pick(tableFields, _.keys(fields || {}));
    findOptions.fields = _.isEmpty(requested) ? tableFields : requested;
  }

  return table.collection.find(selector, findOptions);
});

Meteor.publish('tabular_getInfo', async function (tableName, selector, sort, skip, limit, searchTerm) {
  check(tableName, String);
  check(selector, Match.Optional(Match.OneOf(Object, null)));
  check(sort, Match.Optional(Match.OneOf(Array, null)));
  check(skip, Number);
  check(limit, Match.Optional(Match.OneOf(Number, null)));
  check(searchTerm, Match.Optional(Match.OneOf(String, null)));

  const table = Tabular.tablesByName[tableName];
  if (!table) {
    throw new Error(
      `No TabularTable defined with the name "${tableName}". Make sure you are defining your TabularTable in common code.`
    );
  }

  // Check security. We call this in both publications.
  // Even though we're only publishing _ids and counts
  // from this function, with sensitive data, there is
  // a chance someone could do a query and learn something
  // just based on whether a result is found or not.
  if (typeof table.allow === 'function' && !(await table.allow(this.userId))) {
    this.ready();
    return;
  }

  // The selector and the sort come from the client. They may only name
  // fields this table lets the client see or filter on: a query on any
  // other field would tell the client something about that field.
  const clientFields = getClientFields(table);
  checkClientSelector(table, selector, clientFields);
  checkClientSort(table, sort, clientFields);

  let newSelector = selector || {};

  // Allow the user to modify the selector before we use it
  if (typeof table.changeSelector === 'function') {
    newSelector = await table.changeSelector(newSelector, this.userId);
  }

  // Apply the server side selector specified in the tabular
  // table constructor. Both must be met, so we join
  // them using $and, allowing both selectors to have
  // the same keys.
  if (typeof table.selector === 'function') {
    const tableSelector = await table.selector(this.userId);
    if (_.isEmpty(newSelector)) {
      newSelector = tableSelector;
    } else {
      newSelector = { $and: [tableSelector, newSelector] };
    }
  }

  const findOptions = {
    skip: skip,
    fields: { _id: 1 }
  };

  // `limit` may be `null`
  if (limit > 0) {
    findOptions.limit = table.skipCount ? limit + 1 : limit;
  }

  // `sort` may be `null`
  if (_.isArray(sort)) {
    findOptions.sort = sort;
  }
  let filteredCursor;
  let filteredRecordIds = []; // so that the observer doesn't complain while the promise is not resolved
  let countCursor;
  let tokens = getTokens(
    searchTerm,
    table.options.searchMinTokenLength || DEFAULT_MIN_TOKEN_LENGTH,
    table.options.searchMaxTokens || DEFAULT_MAX_TOKENS
  );
  //only enter this path if we really have a search to perform
  if (tokens?.length && typeof table.searchCustom === 'function') {
    const paths = getSearchPaths(table);
    const newSort = transformSortArray(findOptions.sort);

    filteredRecordIds = await table.searchCustom(
      this.userId,
      newSelector,
      tokens,
      paths,
      newSort,
      skip,
      limit
    );
  } else {
    filteredCursor = table.collection.find(newSelector, findOptions);
    filteredRecordIds = await filteredCursor.mapAsync((doc) => doc._id);
    countCursor = table.collection.find(newSelector, { fields: { _id: 1 } });
  }
  let fakeCount;
  //if the number of results is greater than the limit then we need to remove the last one
  //and set the fake count to the limit + skip
  //limit can be null - so don't process it if it is
  if (limit && filteredRecordIds.length > limit) {
    //keep only first $limit records in filteredRecordIds
    fakeCount = filteredRecordIds.length + skip;
    filteredRecordIds.splice(limit, filteredRecordIds.length - limit);
  } else {
    fakeCount = filteredRecordIds.length + skip;
  }
  let recordReady = false;
  let updateRecords = async () => {
    let currentCount;
    if (!table.skipCount) {
      if (typeof table.alternativeCount === 'function') {
        currentCount = await table.alternativeCount(newSelector);
      } else {
        currentCount = countCursor ? await countCursor.countAsync() : fakeCount;
      }
    }

    // From https://datatables.net/manual/server-side
    // recordsTotal: Total records, before filtering (i.e. the total number of records in the database)
    // recordsFiltered: Total records, after filtering (i.e. the total number of records after filtering has been applied - not just the number of records being returned for this page of data).
    // happens that this first getInfo publication may return duplicate ids
    // and this explain the lack of reactivity on changes that some have reported (because the second publication only returns once when first has asked twice)
    // so https://stackoverflow.com/questions/9229645/remove-duplicate-values-from-js-array

    const record = {
      ids: [ ...new Set( filteredRecordIds )],
      // count() will give us the updated total count
      // every time. It does not take the find options
      // limit into account.
      recordsTotal: table.skipCount ? fakeCount : currentCount,
      recordsFiltered: table.skipCount ? fakeCount : currentCount
    };

    if (recordReady) {
      //console.log('changed', tableName, record);
      this.changed('tabular_records', tableName, record);
    } else {
      //console.log('added', tableName, record);
      this.added('tabular_records', tableName, record);
      recordReady = true;
    }
  };

  if (table.throttleRefresh) {
    // Why Meteor.bindEnvironment? See https://github.com/aldeed/meteor-tabular/issues/278#issuecomment-217318112
    updateRecords = _.throttle(Meteor.bindEnvironment(updateRecords), table.throttleRefresh);
  }

  await updateRecords();

  this.ready();

  // Handle docs being added or removed from the result set.
  let initializing = true;
  // Awaited: the initial `added` calls (one per document already in the
  // result set) arrive before observeChangesAsync resolves, so they must
  // still see `initializing` true.
  const handle = await filteredCursor?.observeChangesAsync({
    added: async function (id) {
      if (initializing) {
        return;
      }
      //console.log('ADDED');
      filteredRecordIds.push(id);
      await updateRecords();
    },
    removed: async function (id) {
      //console.log('REMOVED');
      // _.findWhere is used to support Mongo ObjectIDs
      filteredRecordIds =
        typeof id === 'string'
          ? (filteredRecordIds = _.without(filteredRecordIds, id))
          : (filteredRecordIds = _.without(filteredRecordIds, _.findWhere(filteredRecordIds, id)));
      await updateRecords();
    }
  });
  initializing = false;

  // It is too inefficient to use an observe without any limits to track count perfectly
  // accurately when, for example, the selector is {} and there are a million documents.
  // Instead we will update the count every 10 seconds, in addition to whenever the limited
  // result set changes.
  const interval = Meteor.setInterval(updateRecords, 10000);

  // Stop observing the cursors when client unsubs.
  // Stopping a subscription automatically takes
  // care of sending the client any removed messages.
  this.onStop(() => {
    Meteor.clearInterval(interval);
    handle?.stop();
  });
});

export default Tabular;
