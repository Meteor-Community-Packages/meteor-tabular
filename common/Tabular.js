import { Meteor } from 'meteor/meteor';
import { Mongo } from 'meteor/mongo';
import { _ } from 'meteor/underscore';

const Tabular = {};

Tabular.tablesByName = {};

Tabular.Table = class {
  constructor(options) {
    if (!options) {
      throw new Error('Tabular.Table options argument is required');
    }
    if (!options.name) {
      throw new Error('Tabular.Table options must specify name');
    }
    if (!options.columns) {
      throw new Error('Tabular.Table options must specify columns');
    }
    if (
      !(
        (
          options.collection instanceof Mongo.Collection ||
          options.collection instanceof Mongo.constructor
        ) // Fix: error if `collection: Meteor.users`
      )
    ) {
      throw new Error('Tabular.Table options must specify collection');
    }

    this.name = options.name;
    this.collection = options.collection;

    this.pub = options.pub || 'tabular_genericPub';

    // By default we use core `Meteor.subscribe`, but you can pass
    // a subscription manager like `sub: new SubsManager({cacheLimit: 20, expireIn: 3})`
    this.sub = options.sub || Meteor;

    this.onUnload = options.onUnload;
    this.allow = options.allow;
    this.allowFields = options.allowFields;
    this.changeSelector = options.changeSelector;
    this.throttleRefresh = options.throttleRefresh;
    this.alternativeCount = options.alternativeCount;
    this.skipCount = options.skipCount;
    this.searchCustom = options.searchCustom;
    this.searchExtraFields = options.searchExtraFields;
    this.extraFieldWithSubDocument = typeof options.extraFieldWithSubDocument === 'boolean' ? options.extraFieldWithSubDocument : false;

    if (_.isArray(options.extraFields)) {
      const fields = {};
      _.each(options.extraFields, (fieldName) => {
        fields[fieldName] = 1;
      });
      this.extraFields = fields;
    }

    // Fields that are not shown in the table but that the client may use
    // in its selector and its sort
    if (options.selectorFields !== undefined) {
      if (!_.isArray(options.selectorFields) || !_.every(options.selectorFields, _.isString)) {
        throw new Error('Tabular.Table option selectorFields must be an array of field names');
      }
      this.selectorFields = options.selectorFields;
    }

    this.selector = options.selector;
    this.options = _.omit(
      options,
      'collection',
      'pub',
      'sub',
      'onUnload',
      'allow',
      'allowFields',
      'changeSelector',
      'searchCustom',
      'throttleRefresh',
      'extraFields',
      'searchExtraFields',
      'alternativeCount',
      'skipCount',
      'name',
      'selector',
      'selectorFields',
      'extraFieldWithSubDocument'
    );

    Tabular.tablesByName[this.name] = this;
  }
};

/**
 * Does nothing, used to keep Isomorphic with client.
 */
Tabular.init = () => {}

export default Tabular;
