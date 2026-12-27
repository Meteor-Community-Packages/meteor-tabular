import { Meteor } from 'meteor/meteor';

/*
 * What a client may put in the selector and the sort it sends to
 * tabular_getInfo.
 *
 * The publication only sends ids and counts, but which ids come back
 * tells the client something about the documents: a selector on a field
 * the client cannot see is a way to read that field, one question at a
 * time. So the client's selector and sort may only name the fields the
 * table publishes anyway, plus those the table allows with its
 * `selectorFields` option, and may only use operators that match on the
 * value of such a field.
 */

// Join selectors
const LOGICAL_OPERATORS = ['$and', '$or', '$nor'];

// Match on the value of the field they are written under. Anything else
// is refused: `$where`, `$expr` and `$function` run code or read other
// fields, `$text` and `$jsonSchema` look at the whole document.
const FIELD_OPERATORS = [
  // comparison
  '$eq', '$ne', '$gt', '$gte', '$lt', '$lte', '$in', '$nin',
  // logical, on one field
  '$not',
  // element
  '$exists', '$type',
  // evaluation
  '$regex', '$options', '$mod',
  // array
  '$all', '$elemMatch', '$size',
  // bitwise
  '$bitsAllClear', '$bitsAllSet', '$bitsAnyClear', '$bitsAnySet',
  // geospatial
  '$geoWithin', '$geoIntersects', '$near', '$nearSphere', '$geometry',
  '$maxDistance', '$minDistance', '$center', '$centerSphere', '$box', '$polygon'
];

const SORT_DIRECTIONS = ['asc', 'desc', 1, -1];

// Messages already written to the server log, so that a client cannot
// fill it by repeating a request
const warned = {};
let warnedCount = 0;
const MAX_WARNINGS = 100;

// Refuses the subscription. The client gets the reason, and the server
// log gets it once.
function refuse(table, message) {
  const reason = `table "${table.name}": ${message}`;
  if (!warned[reason] && warnedCount < MAX_WARNINGS) {
    warned[reason] = true;
    warnedCount += 1;
    console.warn(`aldeed:tabular: ${reason}`);
  }
  throw new Meteor.Error('tabular-not-allowed', reason);
}

// A name that came from the client, for a message
function quote(name) {
  const text = String(name);
  return `"${text.length > 80 ? `${text.slice(0, 80)}…` : text}"`;
}

function isPlainObject(value) {
  if (value === null || typeof value !== 'object') {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function contains(list, value) {
  return list.indexOf(value) !== -1;
}

// A field is allowed when it is one of the allowed fields or a path
// inside one of them. `null` instead of a list allows every field.
function isFieldAllowed(field, allowedFields) {
  if (field === '_id' || allowedFields === null) {
    return true;
  }
  return allowedFields.some((allowed) => field === allowed || field.indexOf(`${allowed}.`) === 0);
}

function refuseField(table, field, what) {
  refuse(
    table,
    `the client's ${what} uses the field ${quote(field)}, which is not a field of the table. ` +
      'To allow it, add the field to the `selectorFields` option of the table. ' +
      'See "Security" in the README of aldeed:tabular.'
  );
}

// Everything under a field: operators, and the values they are given
function checkFieldValue(table, value) {
  if (Array.isArray(value)) {
    value.forEach((item) => checkFieldValue(table, item));
    return;
  }
  if (!isPlainObject(value)) {
    return;
  }
  Object.keys(value).forEach((key) => {
    if (key.charAt(0) === '$' && !contains(FIELD_OPERATORS, key) && !contains(LOGICAL_OPERATORS, key)) {
      refuse(table, `the client's selector uses the operator ${quote(key)}, which is not allowed.`);
    }
    checkFieldValue(table, value[key]);
  });
}

export function checkClientSelector(table, selector, allowedFields) {
  if (selector === null || selector === undefined) {
    return;
  }
  if (!isPlainObject(selector)) {
    refuse(table, "the client's selector is not an object.");
  }
  Object.keys(selector).forEach((key) => {
    const value = selector[key];
    if (contains(LOGICAL_OPERATORS, key)) {
      if (!Array.isArray(value)) {
        refuse(table, `the client's selector uses ${quote(key)} without a list of selectors.`);
      }
      value.forEach((item) => {
        if (!isPlainObject(item)) {
          refuse(table, `the client's selector uses ${quote(key)} without a list of selectors.`);
        }
        checkClientSelector(table, item, allowedFields);
      });
    } else if (key.charAt(0) === '$') {
      refuse(table, `the client's selector uses the operator ${quote(key)}, which is not allowed.`);
    } else {
      if (!isFieldAllowed(key, allowedFields)) {
        refuseField(table, key, 'selector');
      }
      checkFieldValue(table, value);
    }
  });
}

// The sort is a list of [field, direction], as the client of this
// package sends it
export function checkClientSort(table, sort, allowedFields) {
  if (sort === null || sort === undefined) {
    return;
  }
  if (!Array.isArray(sort)) {
    refuse(table, "the client's sort is not a list.");
  }
  sort.forEach((item) => {
    if (
      !Array.isArray(item) ||
      item.length !== 2 ||
      typeof item[0] !== 'string' ||
      !contains(SORT_DIRECTIONS, item[1])
    ) {
      refuse(table, "the client's sort is not a list of [field, direction].");
    }
    if (item[0].charAt(0) === '$') {
      refuse(table, `the client's sort uses ${quote(item[0])}, which is not allowed.`);
    }
    if (!isFieldAllowed(item[0], allowedFields)) {
      refuseField(table, item[0], 'sort');
    }
  });
}
