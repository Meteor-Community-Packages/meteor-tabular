//
// Builds the `columns` array that DataTables sends with a server-side
// request (the `data.columns` argument of the `ajax` function), one entry
// per field name. `searchValue` is the per-column search, as set through
// `column().search()`; DataTables sends an empty string when there is none.
//
export const dataTablesColumns = function(fieldNames, searchValue = '') {
	return fieldNames.map((fieldName) => ({
		data: fieldName,
		name: '',
		searchable: true,
		orderable: true,
		search: {
			value: searchValue,
			regex: false
		}
	}))
}
