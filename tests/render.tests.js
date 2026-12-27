import { Blaze } from 'meteor/blaze';
import { Template } from 'meteor/templating';
import { ReactiveVar } from 'meteor/reactive-var';
import { Tracker } from 'meteor/tracker';
import { expect } from 'chai';
import DataTable from 'datatables.net';
import Tabular from 'meteor/aldeed:tabular';
import { RenderDocs, RENDER_TABLE } from './renderTables.js';

// DataTables 2 is passed to Tabular; DataTables 1 registers itself as a
// jQuery plugin, which Tabular uses when it is given nothing.
const dataTablesMajor = Number(DataTable.version.split('.')[0]);
Tabular.init(dataTablesMajor >= 2 ? { DataTable } : undefined);

const TABLE_ID = 'renderTestTableElement';

const waitFor = async (condition, description, timeout = 3000) => {
  const start = Date.now();
  while (!condition()) {
    if (Date.now() - start > timeout) {
      throw new Error(`Timed out waiting for ${description}`);
    }
    await new Promise(resolve => setTimeout(resolve, 20));
  }
};

describe('rendering', () => {
  let container;
  let view;

  // Defines the table with the given options and renders it with the
  // `tabular` template, as `{{> tabular table=... id=...}}` does.
  const render = (options) => {
    const table = new Tabular.Table({
      name: RENDER_TABLE,
      collection: RenderDocs,
      ...options,
    });
    container = document.createElement('div');
    document.body.appendChild(container);
    view = Blaze.renderWithData(Template.tabular, { table, id: TABLE_ID }, container);
  };

  const headerCell = () => container.querySelector('thead th');
  const headerText = () => (headerCell() ? headerCell().textContent.trim() : null);

  afterEach(() => {
    if (view) {
      Blaze.remove(view);
      view = null;
    }
    if (container) {
      container.remove();
      container = null;
    }
  });

  describe('titleFn', () => {
    it('renders a reactive column title', async () => {
      const title = new ReactiveVar('First');
      render({ columns: [{ data: 'title', titleFn: () => title.get() }] });
      await waitFor(() => headerText() === 'First', 'the column title');

      title.set('Second');
      Tracker.flush();
      expect(headerText()).to.equal('Second');
    });
  });

  describe('user callbacks', () => {
    it('calls a headerCallback option', async () => {
      const calls = [];
      render({
        columns: [{ data: 'title', title: 'Title' }],
        headerCallback (...args) { calls.push(args); },
      });
      await waitFor(() => calls.length > 0, 'headerCallback');
      // DataTables passes the header row first
      expect(calls[0][0].nodeName).to.equal('TR');
    });

    it('keeps the column title reactive with a headerCallback option', async () => {
      const title = new ReactiveVar('First');
      const calls = [];
      render({
        columns: [{ data: 'title', titleFn: () => title.get() }],
        headerCallback (...args) { calls.push(args); },
      });
      await waitFor(() => calls.length > 0, 'headerCallback');
      await waitFor(() => headerText() === 'First', 'the column title');

      title.set('Second');
      Tracker.flush();
      expect(headerText()).to.equal('Second');
    });

    it('calls an initComplete option', async () => {
      const calls = [];
      render({
        columns: [{ data: 'title', title: 'Title' }],
        initComplete (...args) { calls.push(args); },
      });
      await waitFor(() => calls.length > 0, 'initComplete');
      expect(calls).to.have.length(1);
    });
  });

  // The two `onEnterOnly` tests fail with DataTables 2: Tabular looks for
  // the search box in `#<table id>_filter`, which only DataTables 1 creates,
  // so the option has no effect and every key searches.
  describe('search.onEnterOnly', () => {
    const searchInput = () => container.querySelector('.dt-search input, .dataTables_filter input');
    const type = (input, value, keyCode) => {
      input.value = value;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true, keyCode }));
    };
    const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
    // With server-side processing, DataTables waits 400 ms after the last
    // key before it searches
    const SEARCH_DELAY = 700;

    // Types in the search box, first without and then with the ENTER key
    const expectSearchOnEnterOnly = async () => {
      const api = new DataTable.Api(`#${TABLE_ID}`);
      const input = searchInput();

      type(input, 'abc', 67);
      await pause(SEARCH_DELAY);
      expect(api.search(), 'search after typing').to.equal('');

      type(input, 'abc', 13);
      await pause(SEARCH_DELAY);
      expect(api.search(), 'search after ENTER').to.equal('abc');
    };

    it('searches on every key by default', async () => {
      let draws = 0;
      render({
        columns: [{ data: 'title', title: 'Title' }],
        drawCallback () { draws++; },
      });
      await waitFor(() => draws > 0 && searchInput(), 'the table');
      await pause(50);
      const api = new DataTable.Api(`#${TABLE_ID}`);

      type(searchInput(), 'abc', 67);
      await pause(SEARCH_DELAY);
      expect(api.search()).to.equal('abc');
    });

    it('searches only on ENTER', async () => {
      let complete = false;
      render({
        columns: [{ data: 'title', title: 'Title' }],
        search: { onEnterOnly: true },
        drawCallback () { complete = true; },
      });
      await waitFor(() => complete && searchInput(), 'the table');
      await pause(50);
      await expectSearchOnEnterOnly();
    });

    it('searches only on ENTER with an initComplete option', async () => {
      const calls = [];
      render({
        columns: [{ data: 'title', title: 'Title' }],
        search: { onEnterOnly: true },
        initComplete (...args) { calls.push(args); },
      });
      await waitFor(() => calls.length > 0, 'initComplete');
      await expectSearchOnEnterOnly();
    });
  });
});
