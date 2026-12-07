import React, { useCallback, useState } from 'react'
import { parseActivityFile } from '../utils/fitParser'

export default function ActivityFileUpload({ onFileAnalyzed, acceptMultiple = false }) {
  const [files, setFiles] = useState([])
  const [isDragging, setIsDragging] = useState(false)
  const [isProcessing, setIsProcessing] = useState(false)
  const [error, setError] = useState('')

  const handleDrop = useCallback(
    async (e) => {
      e.preventDefault()
      setIsDragging(false)
      const dropped = Array.from(e.dataTransfer.files).filter(
        (file) => file.name.toLowerCase().endsWith('.fit') || file.name.toLowerCase().endsWith('.kml')
      )
      if (dropped.length > 0) await processFiles(dropped)
    },
    []
  )

  const handleDragOver = useCallback((e) => {
    e.preventDefault()
    setIsDragging(true)
  }, [])

  const handleDragLeave = useCallback(() => {
    setIsDragging(false)
  }, [])

  const handleFileSelect = useCallback(
    async (e) => {
      const selected = Array.from(e.target.files).filter(
        (file) => file.name.toLowerCase().endsWith('.fit') || file.name.toLowerCase().endsWith('.kml')
      )
      if (selected.length > 0) await processFiles(selected)
      e.target.value = ''
    },
    []
  )

  async function processFiles(fileList) {
    setError('')
    setIsProcessing(true)
    try {
      const results = []
      const filesToProcess = acceptMultiple ? fileList : [fileList[0]]
      for (const file of filesToProcess) {
        const parsed = await parseActivityFile(file)
        results.push(parsed)
      }
      setFiles(results)
      if (onFileAnalyzed) onFileAnalyzed(results)
    } catch (err) {
      setError(err.message || 'Dosya işlenemedi.')
    } finally {
      setIsProcessing(false)
    }
  }

  return (
    <section className="card activity-upload-card">
      <div className="card-header">
        <h2 className="section-title">Yerel Aktivite Dosyası</h2>
        <span className="text-sm text-gray-500">
          .fit veya .kml dosyası yükleyin
        </span>
      </div>

      <div className="card-body p-0">
        <div
          className={`drop-zone ${isDragging ? 'drop-zone--active' : ''} ${error ? 'drop-zone--error' : ''}`}
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
        >
          <input
            type="file"
            accept=".fit,.kml"
            multiple={acceptMultiple}
            onChange={handleFileSelect}
            className="sr-only"
            aria-label="FIT veya KML dosyası seçin"
          />
          <div className="drop-zone-content">
            <span aria-hidden="true">📁</span>
            <p className="drop-zone-title">
              {isDragging ? 'Bırakın!' : 'Dosyaları buraya sürükleyin veya seçin'}
            </p>
            <p className="drop-zone-hint">
              Desteklenen formatlar: FIT, KML
            </p>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => document.querySelector('input[type=file]').click()}
            >
              Dosya Seç
            </button>
          </div>
        </div>

        {error && (
          <div className="mt-3 p-3 rounded bg-red-50 border border-red-200 text-red-700 text-sm">
            {error}
          </div>
        )}

        {files.length > 0 && (
          <div className="mt-4">
            <h3 className="text-sm font-medium text-gray-700 mb-2">İşlenen Dosyalar</h3>
            <ul className="space-y-2">
              {files.map((file, index) => (
                <li key={index} className="flex items-center gap-3 p-2 rounded bg-gray-50 text-sm">
                  <span aria-hidden="true">
                    {file.format === 'fit' ? '🏷️' : '🗺️'}
                  </span>
                  <div className="flex-1">
                    <div className="font-medium">{file.source}</div>
                    <div className="text-xs text-gray-500">
                      {file.format.toUpperCase()} · {file.session?.sport ?? 'other'}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  )
}
