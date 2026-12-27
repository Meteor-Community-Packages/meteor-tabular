import { Blaze } from 'meteor/blaze';
import { Template } from 'meteor/templating';
import { ReactiveVar } from 'meteor/reactive-var';
import { Tracker } from 'meteor/tracker';
import { expect } from 'chai';
import DataTable from 'datatables.net';
import Tabular from 'meteor/aldeed:tabular';
import { RenderDocs, RENDER_TABLE, RENDER_TABLE_EXTRA, RENDER_TABLE_MARKUP } from './renderTables.js';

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
  const render = (options, name = RENDER_TABLE) => {
    const table = new Tabular.Table({
      name,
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

  describe('documents', () => {
    const cells = () => [...container.querySelectorAll('tbody td')].map(td => td.textContent);

    it('renders the documents of the collection', async () => {
      render({ columns: [{ data: 'title', title: 'Title' }] });
      await waitFor(() => cells().includes('Alpha') && cells().includes('Beta'), 'the rows');
      expect(cells()).to.have.members(['Alpha', 'Beta']);
      // Only the fields of the table are published
      expect(RenderDocs.find().fetch().map(doc => Object.keys(doc).sort()))
        .to.deep.equal([['_id', 'title'], ['_id', 'title']]);
    });

    it('renders a column that uses a field from extraFields', async () => {
      render({
        columns: [
          { data: 'title', title: 'Title' },
          { title: 'Other', render: (value, type, doc) => `other ${doc.notInTheTable}` },
        ],
        extraFields: ['notInTheTable'],
      }, RENDER_TABLE_EXTRA);
      await waitFor(() => cells().includes('other a') && cells().includes('other b'), 'the rows');
    });
  });

  describe('HTML in the data', () => {
    const cells = () => [...container.querySelectorAll('tbody td')];
    const texts = () => cells().map(td => td.textContent);
    const elements = () => container.querySelectorAll('tbody td *').length;

    it('shows the data of a column as text', async () => {
      render({ columns: [{ data: 'markup', title: 'Markup' }, { data: 'tags', title: 'Tags' }] }, RENDER_TABLE_MARKUP);
      await waitFor(() => texts().includes('Beta & "co"'), 'the rows');
      expect(texts()).to.have.members(['<b class="markup">Alpha</b>', '<i>one</i>,two', 'Beta & "co"', '']);
      expect(elements()).to.equal(0);
    });

    it('leaves the display to the render function of a column', async () => {
      render({
        columns: [
          { data: 'markup', title: 'Markup', render: value => value },
          { data: 'tags', title: 'Tags', render: value => `<em>${value.length}</em>` },
        ],
      }, RENDER_TABLE_MARKUP);
      await waitFor(() => texts().includes('Beta & "co"'), 'the rows');
      expect(texts()).to.have.members(['Alpha', '2', 'Beta & "co"', '0']);
      expect(container.querySelectorAll('tbody td b.markup').length).to.equal(1);
      expect(container.querySelectorAll('tbody td em').length).to.equal(2);
    });

    it('leaves the display to the template of a column', async () => {
      const cellTemplate = new Blaze.Template('Template.renderTestCell', function () {
        return `cell of ${Blaze.getData(this).markup}`;
      });
      render({
        columns: [{ data: 'markup', title: 'Markup', tmpl: cellTemplate }, { data: 'tags', title: 'Tags' }],
      }, RENDER_TABLE_MARKUP);
      await waitFor(() => texts().includes('cell of Beta & "co"'), 'the rows');
      expect(texts()).to.include('cell of <b class="markup">Alpha</b>');
      expect(elements()).to.equal(0);
    });

    it('shows the defaultContent of a column for a document without the field', async () => {
      render({
        columns: [{ data: 'title', title: 'Title' }, { data: 'missing', title: 'Missing', defaultContent: '<u>none</u>' }],
        extraFields: ['notInTheTable'],
      }, RENDER_TABLE_EXTRA);
      await waitFor(() => texts().includes('Alpha') && texts().includes('Beta'), 'the rows');
      expect(texts()).to.have.members(['Alpha', 'none', 'Beta', 'none']);
      expect(container.querySelectorAll('tbody td u').length).to.equal(2);
    });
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

  describe('search.onEnterOnly', () => {
    const searchInput = () => container.querySelector('.dt-search input, .dataTables_filter input');
    const type = (input, value, keyCode) => {
      // As a user's search box: DataTables resets the value of a box
      // without the focus when the table is drawn
      input.focus();
      input.value = value;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true, keyCode }));
    };
    const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
    // With server-side processing, DataTables waits 400 ms after the last
    // key before it searches
    const SEARCH_DELAY = 700;
    const search = () => new DataTable.Api(`#${TABLE_ID}`).search();
    // The search box is there and the table has its rows
    const tableIsReady = () => Boolean(searchInput()) && container.querySelectorAll('tbody td').length > 1;

    // Types in the search box, first without and then with the ENTER key
    const expectSearchOnEnterOnly = async () => {
      const input = searchInput();

      type(input, 'abc', 67);
      await pause(SEARCH_DELAY);
      expect(search(), 'search after typing').to.equal('');

      type(input, 'abc', 13);
      await waitFor(() => search() === 'abc', 'the search after ENTER');
    };

    it('searches on every key by default', async () => {
      let draws = 0;
      render({
        columns: [{ data: 'title', title: 'Title' }],
        drawCallback () { draws++; },
      });
      await waitFor(() => draws > 0 && tableIsReady(), 'the table');
      await pause(50);

      type(searchInput(), 'abc', 67);
      await waitFor(() => search() === 'abc', 'the search');
    });

    it('searches only on ENTER', async () => {
      let complete = false;
      render({
        columns: [{ data: 'title', title: 'Title' }],
        search: { onEnterOnly: true },
        drawCallback () { complete = true; },
      });
      await waitFor(() => complete && tableIsReady(), 'the table');
      await pause(50);
      await expectSearchOnEnterOnly();
    });

    const searchLabel = () => container
      .querySelector('.dt-search label, .dataTables_filter label').textContent;

    // Types in the search box, and expects the label to say so until ENTER
    const expectHintUntilEnter = (label, hint) => {
      expect(searchLabel(), 'label at first').to.equal(label);

      type(searchInput(), 'abc', 67);
      expect(searchLabel(), 'label after typing').to.equal(hint);

      type(searchInput(), 'abc', 13);
      expect(searchLabel(), 'label after ENTER').to.equal(label);

      // A second time: the label can be replaced more than once
      type(searchInput(), 'abcd', 68);
      expect(searchLabel(), 'label after typing again').to.equal(hint);

      type(searchInput(), '', 8);
      expect(searchLabel(), 'label after clearing the box').to.equal(label);
    };

    it('shows a hint in the search label until ENTER', async () => {
      let complete = false;
      render({
        columns: [{ data: 'title', title: 'Title' }],
        search: { onEnterOnly: true },
        drawCallback () { complete = true; },
      });
      await waitFor(() => complete && tableIsReady(), 'the table');
      await pause(50);
      expectHintUntilEnter('Search:', 'Press enter to filter');
    });

    it('shows the translated label and hint', async () => {
      let complete = false;
      render({
        columns: [{ data: 'title', title: 'Title' }],
        search: { onEnterOnly: true },
        language: {
          search: 'Rechercher :',
          'Press enter to filter': 'Appuyez sur Entrée pour filtrer',
        },
        drawCallback () { complete = true; },
      });
      await waitFor(() => complete && tableIsReady(), 'the table');
      await pause(50);
      expectHintUntilEnter('Rechercher :', 'Appuyez sur Entrée pour filtrer');
    });

    it('searches only on ENTER with an initComplete option', async () => {
      const calls = [];
      render({
        columns: [{ data: 'title', title: 'Title' }],
        search: { onEnterOnly: true },
        initComplete (...args) { calls.push(args); },
      });
      await waitFor(() => calls.length > 0 && tableIsReady(), 'initComplete');
      await expectSearchOnEnterOnly();
    });
  });
});
