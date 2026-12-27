import getPubSelector from '../client/getPubSelector.js';
import { dataTablesColumns } from './reusedFunctions.js';
import { expect } from 'chai'

//
// The Mongo search query is built by `createMongoSearchQuery`, which is
// private to client/getPubSelector.js, so it is tested through
// `getPubSelector`:
//
// getPubSelector(selector, searchString, searchFields, searchCaseInsensitive,
//   splitSearchByWhitespace, columns, tableColumns)
//
describe('mongoDBQuery', () => {
  // Most Basic Test
  it('search query - Single Column', () => {
    let searchString = 'TestSearch'
    let Output = getPubSelector({}, searchString, ['one'], true, true, null, [])
    let ExpectedOutput = {
      "$and": [
        {},
        {
          "$or": [
            {
              "one": {
                "$regex": "TestSearch",
                "$options": "i"
              }
            }
          ]
        }
      ]
    }
    expect(Output).to.deep.equal(ExpectedOutput)
  })

  // Multiple Query - More Complicated
  it('search query - Multiple Query', () => {
    let searchString = 'TestSearch'
    let Output = getPubSelector({}, searchString, ['one', 'two'],
      true, true, null, [])

    let ExpectedOutput = {
      "$and": [
        {},
        {
          "$or": [
            {
              "one": {
                "$regex": "TestSearch",
                "$options": "i"
              }
            },
            {
              "two": {
                "$regex": "TestSearch",
                "$options": "i"
              }
            }
          ]
        }
      ]
    }
    expect(Output).to.deep.equal(ExpectedOutput)
  })

  // With Existing Selector - Much More Complicated
  it('search query - Existing Selector', () => {
    let searchString = 'TestSearch'
    let selector = {
      "$and": [
        {},
        {
          "$or": [
            {
              "two": {
                "$regex": "TestSearch",
                "$options": "i"
              }
            }
          ]
        }
      ]
    }
    let Output = getPubSelector(selector, searchString, ['one'],
      true, true, null, [])

    let ExpectedOutput = {
      "$and": [
        {
          "$and": [
            {},
            {
              "$or": [
                {
                  "two": {
                    "$regex": "TestSearch",
                    "$options": "i"
                  }
                }
              ]
            }
          ]
        },
        {
          "$or": [
            {
              "one": {
                "$regex": "TestSearch",
                "$options": "i"
              }
            }
          ]
        }
      ]
    }
    expect(Output).to.deep.equal(ExpectedOutput)
  })

  // With Specified Columns - Much Much More Useful to User
  it('search query - Specified Columns', () => {
    let searchString = 'TestSearch'
    // Columns searched individually (`column().search()`) are queried
    // instead of the table's search fields
    let columns = dataTablesColumns(['three', 'four'], searchString)
    let Output = getPubSelector({}, null, ['one'], true, true, columns, [])
    let ExpectedOutput = {
      "$and": [
        {},
        {
          "$or": [
            {
              "three": {
                "$regex": "TestSearch",
                "$options": "i"
              }
            },
            {
              "four": {
                "$regex": "TestSearch",
                "$options": "i"
              }
            }
          ]
        }
      ]
    }
    expect(Output).to.deep.equal(ExpectedOutput)
  })
})
