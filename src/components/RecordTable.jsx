import React, { useMemo, useState } from 'react'
import { formatRecordValue, paginateRecords } from '../utils/dashboardView'
import useCompactLayout from './useCompactLayout'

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
  const compact = useCompactLayout()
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
        compact
          ? <ul className="record-cards">
            {result.items.map((record, index) => {
              const displayRecord = toRecord(record)
              const key = recordKey(displayRecord, index)
              const [titleColumn, subtitleColumn, ...fieldColumns] = columns

              return (
                <li key={`${key}-${index}`} className="record-card">
                  {titleColumn && <div className="record-card-title">{cellValue(titleColumn, displayRecord)}</div>}
                  {subtitleColumn && (
                    <div className="record-card-subtitle">{cellValue(subtitleColumn, displayRecord)}</div>
                  )}
                  {fieldColumns.length > 0 && (
                    <dl className="record-card-fields">
                      {fieldColumns.map(column => (
                        <div key={column.key} className="record-card-field">
                          <dt>{column.label}</dt>
                          <dd>{cellValue(column, displayRecord)}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                  <details className="record-details">
                    <summary>{detailsLabel}</summary>
                    {detailContentFor(displayRecord, renderDetails)}
                  </details>
                </li>
              )
            })}
          </ul>
          : <div className="record-table-scroll">
            <table>
              <thead>
                <tr>
                  {columns.map(column => <th key={column.key} scope="col">{column.label}</th>)}
                  <th scope="col">Ayrıntı</th>
                </tr>
              </thead>
              <tbody>
                {result.items.map((record, index) => {
                  const displayRecord = toRecord(record)
                  const key = recordKey(displayRecord, index)

                  return (
                    <React.Fragment key={`${key}-${index}`}>
                      <tr>
                        {columns.map(column => (
                          <td key={column.key}>{cellValue(column, displayRecord)}</td>
                        ))}
                        {!detailsFullWidth && (
                          <td>
                            <details className="record-details">
                              <summary>{detailsLabel}</summary>
                              {detailContentFor(displayRecord, renderDetails)}
                            </details>
                          </td>
                        )}
                      </tr>
                      {detailsFullWidth && (
                        <tr className="record-details-full-row">
                          <td colSpan={columns.length + 1}>
                            <details className="record-details">
                              <summary>{detailsLabel}</summary>
                              {detailContentFor(displayRecord, renderDetails)}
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

function toRecord(record) {
  return record && typeof record === 'object' ? record : { value: record }
}

function recordKey(record, index) {
  return record.id ?? record.date ?? record.start_date_local ?? record.start_date ?? index
}

/** Hücre değeri: `render` JSX dönebilir; ham değer asla doğrudan basılmaz. */
function cellValue(column, record) {
  return column.render ? column.render(record) : formatRecordValue(record[column.key])
}

function detailContentFor(record, renderDetails) {
  if (renderDetails) return renderDetails(record)
  return <dl>
    {Object.entries(record).map(([name, value]) => (
      <React.Fragment key={name}>
        <dt>{name}</dt>
        <dd>{formatRecordValue(value)}</dd>
      </React.Fragment>
    ))}
  </dl>
}
