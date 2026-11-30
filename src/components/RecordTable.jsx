import React, { useMemo, useState } from 'react'
import { formatRecordValue, paginateRecords } from '../utils/dashboardView'

export default function RecordTable({
  records = [],
  columns,
  emptyMessage,
  pageSize = 20,
  detailsLabel = 'Alanları gör',
  renderDetails,
  detailsFullWidth = false,
}) {
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const filteredRecords = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase()
    if (!normalizedQuery) return records
    return records.filter(record => (JSON.stringify(record) ?? String(record)).toLocaleLowerCase().includes(normalizedQuery))
  }, [records, query])
  const result = paginateRecords(filteredRecords, page, pageSize)

  if (!records.length) return <p className="empty-state">{emptyMessage}</p>

  return (
    <div className="record-table">
      <label className="record-search">
        <span>Kayıt ara</span>
        <input
          type="search"
          value={query}
          onChange={event => {
            setQuery(event.target.value)
            setPage(1)
          }}
          placeholder="Etkinlik veya metrik ara"
        />
      </label>

      {result.total ? (
        <div className="record-table-scroll">
          <table>
            <thead>
              <tr>
                {columns.map(column => <th key={column.key} scope="col">{column.label}</th>)}
                <th scope="col">Ayrıntı</th>
              </tr>
            </thead>
            <tbody>
              {result.items.map((record, index) => {
                const displayRecord = record && typeof record === 'object' ? record : { value: record }
                const fields = Object.entries(displayRecord)
                const key = displayRecord.id ?? displayRecord.date ?? displayRecord.start_date_local ?? displayRecord.start_date ?? index

                const detailContent = renderDetails
                  ? renderDetails(displayRecord)
                  : <dl>
                    {fields.map(([name, value]) => (
                      <React.Fragment key={name}>
                        <dt>{name}</dt>
                        <dd>{formatRecordValue(value)}</dd>
                      </React.Fragment>
                    ))}
                  </dl>

                return (
                  <React.Fragment key={`${key}-${index}`}>
                    <tr>
                      {columns.map(column => (
                        <td key={column.key}>
                          {column.render ? column.render(displayRecord) : formatRecordValue(displayRecord[column.key])}
                        </td>
                      ))}
                      {!detailsFullWidth && (
                        <td>
                          <details className="record-details">
                            <summary>{detailsLabel}</summary>
                            {detailContent}
                          </details>
                        </td>
                      )}
                    </tr>
                    {detailsFullWidth && (
                      <tr className="record-details-full-row">
                        <td colSpan={columns.length + 1}>
                          <details className="record-details">
                            <summary>{detailsLabel}</summary>
                            {detailContent}
                          </details>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                )
              })}
            </tbody>
          </table>
        </div>
      ) : <p className="empty-state">Aramayla eşleşen kayıt bulunamadı.</p>}

      {result.pageCount > 1 && (
        <nav className="record-pagination" aria-label="Kayıt sayfaları">
          <span>{result.total} kayıt · Sayfa {result.page}/{result.pageCount}</span>
          <div>
            <button type="button" onClick={() => setPage(result.page - 1)} disabled={result.page === 1}>Önceki</button>
            <button type="button" onClick={() => setPage(result.page + 1)} disabled={result.page === result.pageCount}>Sonraki</button>
          </div>
        </nav>
      )}
    </div>
  )
}
