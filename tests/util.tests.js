import { expect } from 'chai';
import {
  cleanFieldNameForSearch,
  cleanFieldName,
  sortsAreEqual,
  objectsAreEqual,
  getMongoSort
} from '../common/util.js';

describe('common/util', () => {
  it(cleanFieldName.name, () => {
    const Input = "Parents.Child[0]"
    const ExpectedOutput = "Parents"
    const Output = cleanFieldName(Input)
    expect(Output).to.equal(ExpectedOutput)
  })

  it(cleanFieldNameForSearch.name, () => {
    const Input = 'Parents.Child[0]'
    const ExpectedOutput = "Parents.Child"
    const Output = cleanFieldNameForSearch(Input)
    expect(Output).to.equal(ExpectedOutput)
  })

  it(sortsAreEqual.name, () => {
    const Input = ["Parents", "Child"]
    const ExpectedOutput = false
    const Output = sortsAreEqual(Input[0], Input[1])
    expect(Output).to.equal(ExpectedOutput)
  })
  it(objectsAreEqual.name, () =>{
    const Input = [{Child: 0}, {Child: 1}]
    const ExpectedOutput = false
    const Output = objectsAreEqual(Input[0], Input[1])
    expect(Output).to.equal(ExpectedOutput)
  })

	//
	// More complex Util Functions
	//
	it(getMongoSort.name, () =>{
		// `order` is the DataTables order array; `column` is an index into
		// the table's columns, whose `data` property names the field to sort on
		const columns = [{ data: 'ClassOne' }, { data: 'ClassTwo' }]
		const order = [{
			column: 1,
			dir: 'asc'
		}]
		const ExpectedOutput =  [["ClassTwo","asc"]]
		const Output = getMongoSort(order, columns)
		expect(Output).to.deep.equal(ExpectedOutput)
	})
})
