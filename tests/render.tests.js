import { Blaze } from 'meteor/blaze';
import { Template } from 'meteor/templating';
import { ReactiveVar } from 'meteor/reactive-var';
import { Tracker } from 'meteor/tracker';
import { expect } from 'chai';
import Tabular from 'meteor/aldeed:tabular';
import { RenderDocs, RENDER_TABLE, RENDER_TABLE_EXTRA, RENDER_TABLE_MARKUP } from './renderTables.js';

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
});
