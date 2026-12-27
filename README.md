# aldeed:tabular

A Meteor package that creates reactive [DataTables](http://datatables.net/) in an efficient way, allowing you to display the contents of enormous collections without impacting app performance.


## !!! MAINTAINERS WANTED !!!

Please open an issue if you like to help out with maintenance on this package.


## Table of Contents

<!-- START doctoc generated TOC please keep comment here to allow auto update -->
<!-- DON'T EDIT THIS SECTION, INSTEAD RE-RUN doctoc TO UPDATE -->
**Table of Contents**  *generated with [DocToc](https://github.com/thlorenz/doctoc)*

- [Versions](#versions)
  - [Updating from 2.x to 3.0](#updating-from-2x-to-30)
- [Features](#features)
- [Installation](#installation)
- [Installing and Configuring a Theme](#installing-and-configuring-a-theme)
- [Online Demo App](#online-demo-app)
- [Example](#example)
- [Displaying Only Part of a Collection's Data Set](#displaying-only-part-of-a-collections-data-set)
- [Passing Options to the DataTable](#passing-options-to-the-datatable)
- [Template Cells](#template-cells)
- [Searching](#searching)
  - [Customizing Search Behavior](#customizing-search-behavior)
- [Using Collection Helpers](#using-collection-helpers)
- [Publishing Extra Fields](#publishing-extra-fields)
- [Modifying the Selector](#modifying-the-selector)
- [Saving state](#saving-state)
- [Security](#security)
- [Caching the Documents](#caching-the-documents)
- [Hooks](#hooks)
- [Rendering a responsive table](#rendering-a-responsive-table)
- [Active Datasets](#active-datasets)
- [Using a Custom Publish Function](#using-a-custom-publish-function)
  - [Example](#example-1)
- [Tips](#tips)
  - [Get the DataTable instance](#get-the-datatable-instance)
  - [Detect row clicks and get row data](#detect-row-clicks-and-get-row-data)
  - [Search in one column](#search-in-one-column)
  - [Adjust column widths](#adjust-column-widths)
  - [Turning Off Paging or Showing "All"](#turning-off-paging-or-showing-all)
  - [Customize the "Processing" Message](#customize-the-processing-message)
  - [I18N Example](#i18n-example)
  - [Reactive Column Titles](#reactive-column-titles)
- [Integrating DataTables Extensions](#integrating-datatables-extensions)
  - [Example: Adding Buttons](#example-adding-buttons)

<!-- END doctoc generated TOC please keep comment here to allow auto update -->

## Versions

| Your app runs on | Use | Install |
| --- | --- | --- |
| Meteor 3 | `aldeed:tabular` 3.x, described in this README | `meteor add aldeed:tabular` |
| Meteor 2 | `aldeed:tabular` 2.1.x ([README](https://github.com/Meteor-Community-Packages/meteor-tabular/blob/v2.1.4/README.md)) | `meteor add aldeed:tabular` |

The [changelog](CHANGELOG.md) lists what changed in each version.

The 2.2.2 release candidates for Meteor 2 are retired: 2.2.2-rc.4 is the last one, and it gets no further fixes. Their features are in 3.x.

### Updating from 2.x to 3.0

Version 3.0 is for Meteor 3. Apart from that, three things change for an application:

1. **DataTables is no longer part of the package.** Install the DataTables packages you want, version 1 or 2, and give DataTables to the package with `Tabular.init()` before a table is rendered. See [Installing and Configuring a Theme](#installing-and-configuring-a-theme).
2. **The functions of a table can be async.** `allow`, `allowFields`, `selector`, `changeSelector` and `alternativeCount` run on the server, where the collection API of Meteor 3 is async: use `await` in them, for example `await Roles.userIsInRoleAsync(userId, 'admin')`.
3. **The security checks of 2.1.3 and 2.1.4 are part of it.** If you update from an older version, read the "Changed" notes of [2.1.3 and 2.1.4](CHANGELOG.md#21x): the fields a table publishes, the fields a template `selector` can use (`selectorFields`), and HTML in the data being shown as text.

## Features

* Fast: Uses an intelligent automatic data subscription so that table data is not loaded until it's needed.
* Reactive: As your collection data changes, so does your table. You can also reactively update the query selector if you provide your own filter buttons outside of the table.
* Customizable: Anything you can do with the DataTables library is supported, and you can provide your own publish function to build custom tables or tables than join data from two collections.
* Hot Code Push Ready: Remains on the same data page after a hot code push.

Although this appears similar to the [jquery-datatables](https://github.com/LumaPictures/meteor-jquery-datatables) Meteor package, there are actually many differences:

* This package is updated to work with Meteor 1.3+.
* This package has a much smaller codebase and includes less of the DataTables library.
* This package allows you to specify a Blaze template as a cell's content.
* This package handles the reactive table updates in a different way.
* This package is designed to work with any DataTables theme

## Installation

```bash
$ meteor add aldeed:tabular
```

## Installing and Configuring a Theme

This example is for the Bootstrap theme. You can use another theme package. See https://datatables.net/download/npm

First:

```bash
$ meteor add jquery@3.0.2
$ npm install --save jquery@latest datatables.net-bs@latest
```

> Heads up! If you want to use datatables 2.x and newer, you need to [recompile these modules](https://guide.meteor.com/using-npm-packages#recompile)
> or they will not detect the correct jquery module :-(

For this, open `package.json` and add to `"meteor": {...}` the node modules to recompile:

```json
{
  "meteor": {
    "nodeModules": {
      "recompile": {
        "datatables.net": ["client", "legacy"],
        "datatables.net-bs": ["client", "legacy"]
      }
    }
  }
}
```

In this example the datatables core and bootstrap are recompiled.
While core (`datatables.net`) is always to be added, the other packages may vary, depending on your needs.

Then, somewhere in your client JavaScript:

**Datatables 1.x**

```js
import { $ } from 'meteor/jquery';
import Tabular from 'meteor/aldeed:tabular'
import dataTablesBootstrap from 'datatables.net-bs';
import 'datatables.net-bs/css/dataTables.bootstrap.css';
// and maybe other DT imports

dataTablesBootstrap(window, $);
// and maybe other DT-init calls

// finally initializing Tabular
Tabular.init()
```

**Datatables 2.x**

```js
import DataTable from 'datatables.net-bs';
import 'datatables.net-bs/css/dataTables.bootstrap.css';
// and maybe other DT imports

Tabular.init({ DataTable })
```

## Example

Define your table in common code (code that runs in both NodeJS and browser):

```js
import Tabular from 'meteor/aldeed:tabular';
import { Template } from 'meteor/templating';
import moment from 'moment';
import { Meteor } from 'meteor/meteor';
import { Books } from './collections/Books';

new Tabular.Table({
  name: "Books",
  collection: Books,
  columns: [
    {data: "title", title: "Title"},
    {data: "author", title: "Author"},
    {data: "copies", title: "Copies Available"},
    {
      data: "lastCheckedOut",
      title: "Last Checkout",
      render: function (val, type, doc) {
        if (val instanceof Date) {
          return moment(val).calendar();
        } else {
          return "Never";
        }
      }
    },
    {data: "summary", title: "Summary"},
    {
      tmpl: Meteor.isClient && Template.bookCheckOutCell
    }
  ]
});
```

And then reference in one of your templates where you want it to appear:

```html
{{> tabular table=TabularTables.Books class="table table-striped table-bordered table-condensed"}}
```

The `TabularTables.Books` helper is automatically added, where "Books" is the `name` option from your table constructor.

## Displaying Only Part of a Collection's Data Set

Add a [Mongo-style selector](https://docs.meteor.com/#/full/selectors) to your `tabular` component for a table that displays only one part of a collection:

```html
{{> tabular table=TabularTables.Books selector=selector class="table table-striped table-bordered table-condensed"}}
```

```js
Template.myTemplate.helpers({
  selector() {
    return {author: "Agatha Christie"}; // this could be pulled from a Session var or something that is reactive
  }
});
```

This selector comes from the client, so the server only accepts fields in it that the table lets a client see: the `data` fields of its columns and its `extraFields`. To filter on a field that is not in the table, with a selector such as `{genre: "Crime"}`, list the field in the `selectorFields` option of the table:

```js
new Tabular.Table({
  // other properties...
  selectorFields: ['genre']
});
```

See [Security](#security) for the details.

If you want to limit what is published to the client for security reasons you can provide a selector in the constructor which will be used by the publications. Selectors provided this way will be combined with selectors provided to the template using an AND relationship. Both selectors may query on the same fields if necessary.

```js
new Tabular.Table({
  // other properties...
  selector(userId) {
    return { documentOwner: userId };
  }
});
```

## Passing Options to the DataTable

The [DataTables documentation](http://datatables.net/reference/option/) lists a huge variety of available table options and callbacks. You may add any of these to your `Tabular.Table` constructor options and they will be used as options when constructing the DataTable.

Example:

```js
new Tabular.Table({
  // other properties...
  createdRow( row, data, dataIndex ) {
    // set row class based on row data
  }
});
```

## Template Cells

You might have noticed this column definition in the example:

```js
{
  tmpl: Meteor.isClient && Template.bookCheckOutCell
}
```

This is not part of the DataTables API. It's a special feature of this package. By passing a Blaze Template object, that template will be rendered in the table cell. You can include a button and/or use helpers and events.

In your template and helpers, `this` is set to the document for the current row by default. If you need more information in your template context, such as which column it is for a shared template, you can set `tmplContext` to a function which takes the row data as an argument and returns the context, like this:

```js
{
  data: 'title',
  title: "Title",
  tmpl: Meteor.isClient && Template.sharedTemplate,
  tmplContext(rowData) {
    return {
      item: rowData,
      column: 'title'
    };
  }
}
```

*Note: The `Meteor.isClient && ` is there because tables must be defined in common code, which runs on the server and client. But the `Template` object is not defined in server code, so we need to prevent errors by setting `tmpl` only on the client.*

The `tmpl` option can be used with or without the `data` option.

Here's an example of how you might do the `bookCheckOutCell` template:

HTML:

```html
<template name="bookCheckOutCell">
  <button type="button" class="btn btn-xs check-out">Check Out</button>
</template>
```

Client JavaScript:

```js
Template.bookCheckOutCell.events({
  'click .check-out': function () {
    addBookToCheckoutCart(this._id);
  }
});
```

## Searching

If your table includes the global search/filter field, it will work and will update results in a manner that remains fast even with large collections. By default, all columns are searched if they can be. If you don't want a column to be searched, add the `searchable: false` option on that column.

When you enter multiple search terms separated by whitespace, they are searched with an OR condition, which matches default DataTables behavior.

If your table has a `selector` that already limits the results, the search happens within the selector results (i.e., your selector and the search selector are merged with an AND relationship).

### Customizing Search Behavior

You can add a `search` object to your table options to change the default behavior. The defaults are:

```js
{
  search: {
    caseInsensitive: true,
    smart: true,
    onEnterOnly: false,
  }
}
```

You can set `caseInsensitive` or `smart` to `false` if you prefer. See http://datatables.net/reference/option/search. The `regex` option is not yet supported.

`onEnterOnly` is custom to this package. Set it to `true` to run search only when the user presses ENTER in the search box, rather than on keyup. This is useful for large collections to avoid slow searching.

While the search box holds text that has not been searched yet, its label reads "Press enter to filter". To translate it, add the text as a key of the `language` option:

```js
{
  search: {
    onEnterOnly: true,
  },
  language: {
    'Press enter to filter': 'Appuyez sur Entrée pour filtrer',
  }
}
```

There are also two options to optimize searching for particular columns:

```js
columns: [
    {
      data: '_id',
      title: 'ID',
      search: {
        isNumber: true,
        exact: true,
      },
    },
]
```

For each column, you can set `search.isNumber` to `true` to cast whatever is entered to a `Number` and search for that, and you can set `search.exact` to `true` to search only for an exact match of the search string. (This overrides the table-level `caseInsensitive` and `smart` options for this column only.)

## Using Collection Helpers

The DataTables library supports calling functions on the row data by appending your `data` string with `()`. This can be used along with the `dburles:collection-helpers` package (or your own collection transform). For example:

*Relevant part of your table definition:*

```js
columns: [
  {data: "fullName()", title: "Full Name"},
]
```

*A collection helper you've defined in client or common code:*

```js
People.helpers({
  fullName: function () {
    return this.firstName + ' ' + this.lastName;
  }
});
```

Note that for this to work properly, you must ensure that the `firstName` and `lastName` fields are published. If they're included as the `data` for other columns, then there is no problem. If not, you can use the `extraFields` option or your own custom publish function.

## Publishing Extra Fields

If your table's templates or helper functions require fields that are not included in the data, you can tell Tabular to publish these fields by including them in the `extraFields` array option:

```js
TabularTables.People = new Tabular.Table({
  // other properties...
  extraFields: ['firstName', 'lastName']
});
```

### Enabling Extra Fields for subdocuments

When working with complex documents, you may need to include subdocuments in the extraFields configuration. To do this, you can simply specify the top-level field name of the subdocument.

Document:
```json
{
  'firstName': 'John',
  'lastName': 'Doe',
  'location': {
    'address': '350 5th Ave',
    'city': 'New York City',
    'state': 'NY',
    'zipCode': '10118'
  }
}
```

Example:

```js
TabularTables.People = new Tabular.Table({
  // other properties...
  extraFields: [
    'firstName', 
    'lastName',
    'location'
  ]
});
```
In this example, the entire location subdocument will be included as an extra field.

### Selective Field Inclusion with `extraFieldWithSubDocument`

In cases where you do not need to publish the entire subdocument, you can selectively include specific fields using the `extraFieldWithSubDocument` property. This allows for more granular control over which parts of the subdocument are exposed.

```js
TabularTables.People = new Tabular.Table({
  // other properties...
  extraFieldWithSubDocument: true,
  extraFields: [
    'firstName', 
    'lastName',
    'location.state'
  ]
});
```

In this configuration, only the `state` field from the `location` subdocument will be published. Other fields under `location` will be excluded.

> The default value of `extraFieldWithSubDocument` is `false`. If not explicitly enabled, the entire top-level subdocument will be included when specified in `extraFields`.

> This feature is especially useful when you want to display **some fields from a subdocument in columns**, while including **other fields from the same subdocument** using `extraFields`.


## Modifying the Selector

If your table requires the selector to be modified before it's published, you can modify it with the `changeSelector` method. This can be useful for modifying what will be returned in a search. It's called only on the server.

```js
TabularTables.Posts = new Tabular.Table({
  // other properties...
  changeSelector(selector, userId) {
    // modify it here ...
    return selector;
  }
});
```

## Saving state

Should you require the current state of pagination, sorting, search, etc to be saved you can use the default functionality of Datatables.

Add stateSave as a property when defining the Datatable.
```js
TabularTables.Posts = new Tabular.Table({
  // other properties...
  stateSave: true
});
```

Add an ID parameter to the template include. This is used in localstorage by datatables to keep the state of your table. Without this state saving will not work.
```html
{{> tabular table=TabularTables.Posts id="poststableid" selector=selector class="table table-striped table-bordered table-condensed"}}
```

## Security

You can optionally provide an `allow` and/or `allowFields` function to control which clients can get the published data. These are used by the built-in publications on the server only.

```js
TabularTables.Books = new Tabular.Table({
  // other properties...
  allow(userId) {
    return false; // don't allow this person to subscribe to the data
  },
  allowFields(userId, fields) {
    return false; // don't allow this person to subscribe to the data
  }
});
```

Both can be `async` (or return a Promise), for example to check roles with `await Roles.userIsInRoleAsync(userId, 'admin')` on Meteor 3.

*Note: Every time the table data changes, you can expect `allow` to be called 1 or 2 times and `allowFields` to be called 0 or 1 times. If the table uses your own custom publish function, then `allow` will be called 1 time and `allowFields` will never be called.*

If you need to be sure that certain fields are never published or if different users can access different fields, use `allowFields`. Otherwise just use `allow`.

### The Selector and the Sort of a Client

The `selector` given to the `tabular` template, the search and the sort order are sent by the client, and a client can send other ones than those your templates use. The server accepts them only when they stay within what the table lets a client see:

- The fields they name have to be fields of the table: the `data` fields of its columns, its `extraFields`, the `_id`, and the fields listed in its `selectorFields` option. A table that has none of these and uses the built-in publication publishes whole documents, so there every field can be used.
- The selector can use the operators that compare a field with a value (`$in`, `$gt`, `$regex`, `$exists`, ...) and `$and`, `$or` and `$nor`. Operators that run code or look at a whole document, such as `$where` and `$expr`, are refused.

A subscription that does not follow these rules is refused. The table then stays empty, and the browser console and the server log name the field or the operator that was refused.

```js
TabularTables.Books = new Tabular.Table({
  // other properties...
  columns: [
    {data: "title", title: "Title"},
    {data: "author", title: "Author"}
  ],
  // not shown in the table, but the client may filter and sort on them
  selectorFields: ['genre', 'publishedAt']
});
```

List in `selectorFields` only fields a client of the table is allowed to know about: being able to filter on a field tells something about its content.

The `selector` option of the table and `changeSelector` run on the server and can use any field and any operator. Use them for everything that decides what a user is allowed to see. The selector of the template only narrows down what is displayed.

### HTML in the Data

The data of a column is displayed as text: HTML in it is escaped. A column with a `render` function or a `tmpl` template decides itself what is displayed. What a `render` function returns is inserted in the page as HTML, so escape there what comes from your documents:

```js
import { _ } from 'meteor/underscore';

{
  data: "title",
  title: "Title",
  render: (value) => `<strong>${_.escape(value)}</strong>`
}
```

To display a field that holds HTML you trust, add a `render` function that returns it as it is: `render: (value) => value`.

### Reporting a Vulnerability

See [SECURITY.md](SECURITY.md).

## Caching the Documents

By default, a normal `Meteor.subscribe` is used for the current page's table data. This subscription is stopped and a new one replaces it whenever you switch pages. This means that if your table shows 10 results per page, your client collection will have 10 documents in it on page 1. When you switch to page 2, your client collection will still have only 10 documents in it, but they will be the next 10.

If you want to override this behavior such that documents displayed in the table remain cached on the client for some time, you can add the `meteorhacks:subs-manager` package to your app and set the `sub` option on your `Tabular.Table`. This can make the table a bit faster and reduce unnecessary subscription traffic, but may not be a good idea if the data is extremely sensitive.

```js
TabularTables.Books = new Tabular.Table({
  // other properties...
  sub: new SubsManager()
});
```

## Hooks

Currently there is only one hook provided: `onUnload`

## Rendering a responsive table

Use these table options:

```js
responsive: true,
autoWidth: false,
```

## Active Datasets

If your table is showing a dataset that changes a lot, it could become unusable due to reactively updating too often. You can throttle how often a table updates with the following table option:

```js
throttleRefresh: 5000
```

Set it to the number of milliseconds to wait between updates, even if the data is changing more frequently.

## Using a Custom Publish Function

This package takes care of publication and subscription for you using two built-in publications. The first publication determines the list of document `_id`s that
are needed by the table. This is a complex publication and there should be no need to override it. The second publication publishes the actual documents with those `_id`s.

The most common reason to override the second publication with your own custom one is to publish documents from related collections at the same time.

To tell Tabular to use your custom publish function, pass the publication name as the `pub` option. Your function:

* MUST accept and check three arguments: `tableName`, `ids`, and `fields`
* MUST publish all the documents where `_id` is in the `ids` array.
* MUST do any necessary security checks
* SHOULD publish only the fields listed in the `fields` object, if one is provided.
* MAY also publish other data necessary for your table

### Example

Suppose we want a table of feedback submitted by users, which is stored in an `AppFeedback` collection, but we also want to display the email address of the user in the table. We'll use a custom publish function along with the [reywood:publish-composite](https://atmospherejs.com/reywood/publish-composite) package to do this. Also, we'll limit it to admins.

*server/publish.js*

```js
Meteor.publishComposite("tabular_AppFeedback", function (tableName, ids, fields) {
  check(tableName, String);
  check(ids, Array);
  check(fields, Match.Optional(Object));

  this.unblock(); // requires meteorhacks:unblock package

  return {
    find: function () {
      this.unblock(); // requires meteorhacks:unblock package

      // check for admin role with alanning:roles package
      if (!Roles.userIsInRole(this.userId, 'admin')) {
        return [];
      }

      return AppFeedback.find({_id: {$in: ids}}, {fields: fields});
    },
    children: [
      {
        find: function(feedback) {
          this.unblock(); // requires meteorhacks:unblock package
          // Publish the related user
          return Meteor.users.find({_id: feedback.userId}, {limit: 1, fields: {emails: 1}, sort: {_id: 1}});
        }
      }
    ]
  };
});
```

*common/helpers.js*

```js
// Define an email helper on AppFeedback documents using dburles:collection-helpers package.
// We'll reference this in our table columns with "email()"
AppFeedback.helpers({
  email() {
    var user = Meteor.users.findOne({_id: this.userId});
    return user && user.emails[0].address;
  }
});
```

*common/tables.js*

```js
TabularTables.AppFeedback = new Tabular.Table({
  name: "AppFeedback",
  collection: AppFeedback,
  pub: "tabular_AppFeedback",
  allow(userId) {
    // check for admin role with alanning:roles package
    return Roles.userIsInRole(userId, 'admin');
  },
  order: [[0, "desc"]],
  columns: [
    {data: "date", title: "Date"},
    {data: "email()", title: "Email"},
    {data: "feedback", title: "Feedback"},
    {
      tmpl: Meteor.isClient && Template.appFeedbackCellDelete
    }
  ]
});
```

## Tips

Some useful tips

### Get the DataTable instance

```js
var dt = $(theTableElement).DataTable();
```

### Detect row clicks and get row data

```js
Template.myTemplate.events({
  'click tbody > tr': function (event) {
    var dataTable = $(event.target).closest('table').DataTable();
    var rowData = dataTable.row(event.currentTarget).data();
    if (!rowData) return; // Won't be data if a placeholder row is clicked
    // Your click handler logic here
  }
});
```

### Search in one column

```js
var dt = $(theTableElement).DataTable();
var indexOfColumnToSearch = 0;
dt.column(indexOfColumnToSearch).search('search terms').draw();
```

### Adjust column widths

By default, the DataTables library uses automatic column width calculations. If this makes some of your columns look squished, try setting the `autoWidth: false` option.

### Turning Off Paging or Showing "All"

When using no paging or an "All" (-1) option in the page limit list, it is best to also add a hard limit in your table options like `limit: 500`, unless you know the collection will always be very small.

### Customize the "Processing" Message

To customize the "Processing" message appearance, use CSS selector `div.dataTables_wrapper div.dataTables_processing`. To change or translate the text, see https://datatables.net/reference/option/language.processing

### I18N Example

Before rendering the table on the client:


```js
if (Meteor.isClient) {
	$.extend(true, $.fn.dataTable.defaults, {
		language: {
      "lengthMenu": i18n("tableDef.lengthMenu"),
      "zeroRecords": i18n("tableDef.zeroRecords"),
      "info": i18n("tableDef.info"),
      "infoEmpty": i18n("tableDef.infoEmpty"),
      "infoFiltered": i18n("tableDef.infoFiltered")
    }
	});
}
```

More options to translate can be found here: https://datatables.net/reference/option/language

### Reactive Column Titles

You can set the `titleFn` column option to a function instead of supplying a string `title` option. This is reactively rerun as necessary.

### Optimizing the Total Table Count

By default, a count of the entire available filtered dataset is done on the server. This can be slow for large datasets. You have two options that can help:

First, you can calculate total counts yourself and return them from a function provided as the `alternativeCount` option to your `Tabular.Table`:

```js
alternativeCount: (selector) => 200,
```

Second, you can skip the count altogether. If you do this, we return a fake count that ensures the Next button will be available. But the fake count will not be the correct total count, so the paging info and the numbered page buttons will be misleading. To deal with this, you should use `pagingType: 'simple'` and either `info: false` or an `infoCallback` function that omits the total count:

```js
skipCount: true,
pagingType: 'simple',
infoCallback: (settings, start, end) => `Showing ${start} to ${end}`,
```

## Integrating DataTables Extensions

There are a wide variety of [useful extensions](http://datatables.net/extensions/index) for DataTables. To integrate them into Tabular, it is best to use the NPM packages.

### Example: Adding Buttons

To add buttons for print, column visibility, file export, and more, you can use the DataTables buttons extension. Install the necessary packages in your app with NPM. For example, if you're using the Bootstrap theme, run:

```bash
$ npm install --save datatables.net-buttons datatables.net-buttons-bs
```

For package names for other themes, see https://datatables.net/download/npm

Once the packages are installed, you need to import them in one of your client JavaScript files:

<details>
<Summary>datatables.net 1.x</Summary>


```js
import { $ } from 'meteor/jquery';

// Bootstrap Theme
import dataTablesBootstrap from 'datatables.net-bs';
import 'datatables.net-bs/css/dataTables.bootstrap.css';

// Buttons Core
import dataTableButtons from 'datatables.net-buttons-bs';

// Import whichever buttons you are using
import columnVisibilityButton from 'datatables.net-buttons/js/buttons.colVis.js';
import html5ExportButtons from 'datatables.net-buttons/js/buttons.html5.js';
import flashExportButtons from 'datatables.net-buttons/js/buttons.flash.js';
import printButton from 'datatables.net-buttons/js/buttons.print.js';

// Then initialize everything you imported
dataTablesBootstrap(window, $);
dataTableButtons(window, $);
columnVisibilityButton(window, $);
html5ExportButtons(window, $);
flashExportButtons(window, $);
printButton(window, $);
```

</details>


<details>
<Summary>datatables.net >= 2.x</Summary>

You need to have Meteor [to recompile the packages](https://guide.meteor.com/using-npm-packages#recompile):

```json
{
  ...
  "meteor": {
    ...
    "nodeModules": {
      "recompile": {
        "datatables.net": ["client", "legacy"],
        "datatables.net-bs": ["client", "legacy"],
        "datatables.net-buttons": ["client", "legacy"],
        "datatables.net-buttons-bs": ["client", "legacy"]
      }
    }
  }
}
```

```js
// Bootstrap Theme
import 'datatables.net-bs';
import 'datatables.net-bs/css/dataTables.bootstrap.css';

// Buttons Core
import 'datatables.net-buttons-bs';
// Import whichever buttons you are using
import 'datatables.net-buttons/js/buttons.colVis.js';
import 'datatables.net-buttons/js/buttons.html5.js';
import 'datatables.net-buttons/js/buttons.flash.js';
import 'datatables.net-buttons/js/buttons.print.js';
```

</details>

Finally, for the Tabular tables that need them, add the `buttons` and `buttonContainer` options. The `buttons` option is part of DataTables and is documented here: https://datatables.net/extensions/buttons/ The `buttonContainer` option is part of `aldeed:tabular` and does the tricky task of appending the buttons to some element in the generated table. Set it to the CSS selector for the container.

Bootstrap example:

```js
new Tabular.Table({
  // other properties...
  buttonContainer: '.col-sm-6:eq(0)',
  buttons: ['copy', 'excel', 'csv', 'colvis'],
});
```

If you are using the default DataTables theme, you can use the `dom` option instead of `buttonContainer`. See https://datatables.net/extensions/buttons/#Displaying-the-buttons

## Run the tests

The tests run with [meteortesting:mocha](https://github.com/meteortesting/meteor-mocha) in the `test-proxy` app. Install its dependencies once:

```shell
$ cd test-proxy
$ meteor npm install
$ meteor npx playwright install chromium
$ cd ..
```

The last command downloads the browser the client tests run in, with [Playwright](https://playwright.dev/).

Then run the tests once in a headless browser, as CI does:

```shell
$ meteor npm run test:ci
```

or headless, running them again at every change:

```shell
$ meteor npm run test:headless
```

or in your own browser. The server tests run in the terminal, and the client tests run when you open http://localhost:3000:

```shell
$ meteor npm run test:browser
```
