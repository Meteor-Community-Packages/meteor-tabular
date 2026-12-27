# Changelog

The published versions of `aldeed:tabular`, newest first within each release line. Versions before 2.1.2 are described in the [GitHub releases](https://github.com/Meteor-Community-Packages/meteor-tabular/releases) and the commit history.

There are two release lines:

- **3.x**, the stable versions for Meteor 3, developed on `master`.
- **2.1.x**, the stable versions for Meteor 2, on the `2.1.x` branch.

The **2.2.2 release candidates** for Meteor 2 are retired: 2.2.2-rc.4 is the last one. See [below](#222-release-candidates-meteor-2-retired).

## 3.x (Meteor 3)

### 3.0.0 - 2026-12-27

The first stable version for Meteor 3. It has the code of 3.0.0-rc.8: an application on that release candidate has nothing to change.

#### Changed

- The package declares the Meteor versions it works with: Meteor 3.0 and newer. The release candidates also declared Meteor 1.3 and 2.8, which the server code of 3.0 does not support, so a stable version with that declaration could have been installed in a Meteor 2 application by `meteor update`. Meteor 2 applications stay on 2.1.x.
- README: which version to use for which Meteor, and how to update from 2.x.

#### Since 2.1.x

For an application that updates from 2.1.x, the release candidates below add up to this:

- Meteor 3: the server uses the async collection API, and `allow`, `allowFields`, `selector`, `changeSelector`, `alternativeCount` and `searchCustom` can be async functions.
- DataTables is no longer bundled. The application installs DataTables 1 or 2 and passes it in with `Tabular.init()`.
- New options: custom search (`searchCustom`, `searchExtraFields`) and more search settings, `columns` as a function, `extraFieldWithSubDocument`, `selectorFields`.
- Fixes: several tables on one page, a memory leak of the cells' Blaze views, `initComplete` and `headerCallback` next to `titleFn` and `search.onEnterOnly`, new documents showing up without delay.
- The security fixes and their behaviour changes, which are also in 2.1.3 and 2.1.4.

### 3.0.0-rc.8 - 2026-12-27

Security hardening. Two of its changes can need a change in an application: see "Changed".

#### Security

- `tabular_getInfo` checks the selector and the sort a client sends. They can only name fields of the table (the `data` fields of its columns, its `extraFields`, the `_id`) and the fields of the new `selectorFields` option, and the selector can only use operators that compare a field with a value, and `$and`, `$or`, `$nor`. A client could send any selector before. ([#187](https://github.com/Meteor-Community-Packages/meteor-tabular/issues/187))
- The data of a column is displayed as text. HTML in a document used to be inserted in the page as it was, unless the column had a `render` function or a `tmpl` template. ([#331](https://github.com/Meteor-Community-Packages/meteor-tabular/issues/331); [@guncebektas](https://github.com/guncebektas) proposed a fix in [#450](https://github.com/Meteor-Community-Packages/meteor-tabular/pull/450))
- A [security policy](SECURITY.md) says how to report a vulnerability, and the README has a longer [Security](README.md#security) section.

#### Added

- `selectorFields` table option: fields that are not shown in the table but that a client may filter and sort on.
- The browser console says why the server refused a table's subscription.

#### Changed

- Behaviour change: a table whose template `selector` uses a field that is not a field of the table shows no rows until that field is listed in `selectorFields` (or in `extraFields`, if the client should also receive it). The browser console and the server log name the field. The search and the sorting of the package only use fields of the table and are unchanged.
- Behaviour change: a column without `render` and without `tmpl` that showed HTML stored in the documents now shows the markup as text. For HTML you trust, add `render: (value) => value` to the column.

### 3.0.0-rc.7 - 2026-12-27

#### Fixed

- The table shows a document that is added without waiting for the periodic refresh: `tabular_getInfo` sends the new ids when a document is added. ([#476](https://github.com/Meteor-Community-Packages/meteor-tabular/pull/476), Massimo Menichinelli)
- The `initComplete` and `headerCallback` options no longer replace the package's own callbacks, so `titleFn` and `search.onEnterOnly` keep working when they are set. ([#471](https://github.com/Meteor-Community-Packages/meteor-tabular/pull/471), Pierre Wieser)
- `search.onEnterOnly` works with DataTables 2; the option did nothing there.
- `search.onEnterOnly` keeps the "Search:" label and shows its hint after it. The hint can be translated with `language: { 'Press enter to filter': '...' }`.

#### Changed

- `master` carries the 3.0 code: `migration/3.0` is merged into it. ([#459](https://github.com/Meteor-Community-Packages/meteor-tabular/pull/459), [#483](https://github.com/Meteor-Community-Packages/meteor-tabular/pull/483))
- README: `Tabular.init({ DataTable })` for DataTables 2, the import path, how to run the tests.
- Tests: server tests for both publications and client rendering tests. The test scripts in the root `package.json` work again.

### 3.0.0-rc.6 - 2026-12-27

Security release, with nothing else in it.

#### Security

- [GHSA-fpfm-gwfp-m3pr](https://github.com/Meteor-Community-Packages/meteor-tabular/security/advisories/GHSA-fpfm-gwfp-m3pr) (critical): `tabular_genericPub` published whatever a client asked for. Any DDP client could read documents outside a table's `selector`, documents of a table with its own `pub`, documents whose ids it does not know, and fields the table does not show. The publication now:
  - accepts only strings and `ObjectID`s as `ids`;
  - applies the table's server-side `selector`. A `selector` function that returns no selector publishes nothing;
  - serves only tables that do not have their own `pub`;
  - awaits `allow` and `allowFields`, which can be async functions. An async check used to count as passed; ([#475](https://github.com/Meteor-Community-Packages/meteor-tabular/pull/475), Massimo Menichinelli)
  - publishes only the fields the table is defined with: the `data` fields of its columns and its `extraFields`.

  Reported by [@tonghuaroot](https://github.com/tonghuaroot), whose report also proposed the fix this release is based on.

#### Changed

- Behaviour change that comes with the fix: a client can no longer ask `tabular_genericPub` for fields the table is not defined with. The package's own client asks for exactly the table's fields, so tables are unchanged. Code that subscribes to `tabular_genericPub` itself and relies on other fields has to list them in `extraFields`. A table without any column `data` field and without `extraFields` still publishes whole documents.
- A `columns` function is now also called on the server.

### 3.0.0-rc.5 - 2025-08-12

- New `extraFieldWithSubDocument` option, to publish only the sub-fields a table uses instead of whole sub-documents. ([#466](https://github.com/Meteor-Community-Packages/meteor-tabular/pull/466), Ricardo Aragao)
- A test suite that runs in CI, in the `test-proxy` app. (Jan Küster)

### 3.0.0-rc.4 - 2024-10-14

- DataTables is no longer bundled or pinned by the package. The application installs it and passes it in with the new `Tabular.init()`, which avoids import problems on the client. (Jan Küster)

### 3.0.0-rc.3 - 2024-09-05

- `tabular_getInfo` observes with `observeChangesAsync`. ([#462](https://github.com/Meteor-Community-Packages/meteor-tabular/pull/462), Thomas Doki-Thonon)

### 3.0.0-rc.2 - 2024-09-04

- `tabular_getInfo` awaits `selector`, `allow`, `changeSelector` and `searchCustom`, so they can be async functions. ([#460](https://github.com/Meteor-Community-Packages/meteor-tabular/pull/460), Thomas Doki-Thonon)

### 3.0.0-rc.1 - 2024-08-30

- Built for the stable Meteor 3.0. (Jan Küster)
- `tabular_getInfo` returns each id only once. ([#458](https://github.com/Meteor-Community-Packages/meteor-tabular/pull/458), Pierre Wieser)

### 3.0.0-rc.0 - 2024-06-14

- First version for Meteor 3: the server uses the async collection API and the publications are async. ([#457](https://github.com/Meteor-Community-Packages/meteor-tabular/pull/457), Pierre Wieser)
- Works with DataTables 2.
- `alternativeCount` can be async.

## 2.2.2 release candidates (Meteor 2, retired)

This line is retired since 2026-12-27. 2.2.2-rc.4 is its last version: it stays installable, but the line gets no further versions, security fixes included. It never became a stable version because it needs `datatables.net-bs4` in the application, which the 2.1.x versions do not.

- Its features (custom search, `columns` as a function, the fixes listed below) are in 3.x. On Meteor 3, use 3.x.
- On Meteor 2, the supported versions are 2.1.x. They do not have the features of this line.

Meteor does not move an application to a release candidate by itself: to install the last one, name it with `meteor add aldeed:tabular@2.2.2-rc.4`.

### 2.2.2-rc.4 - 2026-12-27

Security hardening. Two of its changes can need a change in an application: see "Changed".

#### Security

- The same two fixes as in 3.0.0-rc.8: `tabular_getInfo` checks the selector and the sort a client sends ([#187](https://github.com/Meteor-Community-Packages/meteor-tabular/issues/187)), and the data of a column is displayed as text ([#331](https://github.com/Meteor-Community-Packages/meteor-tabular/issues/331)).
- `allow`, `allowFields`, the `selector` option and `changeSelector` can be async functions: both publications wait for their result. A check that returned a promise used to count as passed, and an async `selector` was not applied.

#### Added

- `selectorFields` table option, and the reason of a refused subscription in the browser console, as in 3.0.0-rc.8.

#### Changed

- The same two behaviour changes as in 3.0.0-rc.8: a template `selector` on a field that is not a field of the table needs that field in `selectorFields`, and a column without `render` and without `tmpl` shows HTML from the documents as text.

### 2.2.2-rc.3 - 2026-12-27

Security release, with nothing else in it.

#### Security

- [GHSA-fpfm-gwfp-m3pr](https://github.com/Meteor-Community-Packages/meteor-tabular/security/advisories/GHSA-fpfm-gwfp-m3pr) (critical): `tabular_genericPub` published whatever a client asked for. It now accepts only strings and `ObjectID`s as `ids`, applies the table's server-side `selector`, serves only tables that do not have their own `pub`, and publishes only the fields the table is defined with (the `data` fields of its columns and its `extraFields`). Reported by [@tonghuaroot](https://github.com/tonghuaroot), whose report also proposed the fix this release is based on.

#### Changed

- The same behaviour change as in 3.0.0-rc.6: fields a table is not defined with are no longer published; list them in `extraFields`.
- A `columns` function is now also called on the server.

### 2.2.2-rc.2 - 2025-08-12

- Optional deterministic sort, which appends `_id` to the sort. ([#465](https://github.com/Meteor-Community-Packages/meteor-tabular/pull/465), Mark Lynch)

### 2.2.2-rc.1 - 2024-06-14

- A `limit` of `null` is handled. ([#456](https://github.com/Meteor-Community-Packages/meteor-tabular/pull/456), Mark Lynch)

### 2.2.2-rc.0 - 2023-11-28

- Custom search, and more of the search is configurable. ([#448](https://github.com/Meteor-Community-Packages/meteor-tabular/pull/448), Mark Lynch)
- Fixed a memory leak: the Blaze views of the cells are removed when the table is refreshed or destroyed. (Mark Lynch)
- The `columns` option can be a function. ([#424](https://github.com/Meteor-Community-Packages/meteor-tabular/pull/424), Blake Bourque)
- Fixed several tables on the same page, and removed the TAPi18n dependency. ([#442](https://github.com/Meteor-Community-Packages/meteor-tabular/pull/442), Thomas Doki-Thonon)

## 2.1.x

### 2.1.4 - 2026-12-27

Security hardening. Two of its changes can need a change in an application: see "Changed".

#### Security

- The same two fixes as in 3.0.0-rc.8: `tabular_getInfo` checks the selector and the sort a client sends ([#187](https://github.com/Meteor-Community-Packages/meteor-tabular/issues/187)), and the data of a column is displayed as text ([#331](https://github.com/Meteor-Community-Packages/meteor-tabular/issues/331)).
- `allow`, `allowFields`, the `selector` option and `changeSelector` can be async functions: both publications wait for their result. A check that returned a promise used to count as passed, and an async `selector` was not applied.

#### Added

- `selectorFields` table option, and the reason of a refused subscription in the browser console, as in 3.0.0-rc.8.

#### Changed

- The same two behaviour changes as in 3.0.0-rc.8: a template `selector` on a field that is not a field of the table needs that field in `selectorFields`, and a column without `render` and without `tmpl` shows HTML from the documents as text.

### 2.1.3 - 2026-12-27

Security release, with nothing else in it.

#### Security

- [GHSA-fpfm-gwfp-m3pr](https://github.com/Meteor-Community-Packages/meteor-tabular/security/advisories/GHSA-fpfm-gwfp-m3pr) (critical): `tabular_genericPub` published whatever a client asked for. It now accepts only strings and `ObjectID`s as `ids`, applies the table's server-side `selector`, serves only tables that do not have their own `pub`, and publishes only the fields the table is defined with (the `data` fields of its columns and its `extraFields`). Reported by [@tonghuaroot](https://github.com/tonghuaroot), whose report also proposed the fix this release is based on.

#### Changed

- The same behaviour change as in 3.0.0-rc.6: fields a table is not defined with are no longer published; list them in `extraFields`.

### 2.1.2 - 2022-01-24

- Fixed the document removal observer, which did not fire, so that the table did not update automatically. ([#441](https://github.com/Meteor-Community-Packages/meteor-tabular/pull/441))
