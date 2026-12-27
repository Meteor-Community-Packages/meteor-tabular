import getPubSelector from '../client/getPubSelector.js';
import { dataTablesColumns } from './reusedFunctions.js';
import { expect } from 'chai'

describe('util integration', () => {
	//
	// Most Important Integration Testing: `getPubSelector` called the way
	// the `ajax` function in client/main.js calls it for a search typed in
	// the table's search box
	//
	it('Util Integration - getPubSelector', () => {
		let searchString = 'TestSearch'
		// The columns of the Tabular.Table, and the search fields derived from them
		let tableColumns = [{ data: 'one', title: 'One' }]
		let searchFields = ['one']
		// What DataTables sends: no column is searched individually
		let columns = dataTablesColumns(['one'])
		let Output = getPubSelector({}, searchString, searchFields, true,
			true, columns, tableColumns)
		let ExpectedOutput = {"$and":[{},{"$or":[{"one":{"$regex":"TestSearch","$options":"i"}}]}]}
		expect(Output).to.deep.equal(ExpectedOutput)
	})
});
