import React, { useState, useEffect } from 'react';
import PropTypes from 'prop-types';
import { generateCoachNotes, testLLMConnection, setCoachLLMEndpoint, setCoachLLMApiKey, setCoachLLMModel } from '../utils/coachNotes';
import './CoachNotes.css';

const PROVIDER_PRESETS = [
  { id: 'custom', name: 'Özel / Manuel Giriş', endpoint: '', model: '' },
  { id: 'openrouter', name: 'OpenRouter (Llama 3.3 70B)', endpoint: 'https://openrouter.ai/api/v1/chat/completions', model: 'meta-llama/llama-3.3-70b-instruct' },
  { id: 'nvidia', name: 'NVIDIA NIM (Llama 3.1 70B)', endpoint: 'https://integrate.api.nvidia.com/v1/chat/completions', model: 'meta/llama-3.1-70b-instruct' },
  { id: 'kimi', name: 'Kimi / Moonshot AI (8k)', endpoint: 'https://api.moonshot.ai/v1/chat/completions', model: 'moonshot-v1-8k' },
  { id: 'omniroute', name: 'OmniRoute Yerel Gateway', endpoint: 'http://localhost:20128/v1/chat/completions', model: 'auto' },
  { id: 'ollama', name: 'Ollama Yerel (llama3.1:8b)', endpoint: 'http://localhost:11434/v1/chat/completions', model: 'llama3.1:8b' },
];

/**
 * Coach Notes Panel - LLM-powered training insights
 * Can be used standalone or embedded in Dashboard
 */
export default function CoachNotes({
  weeklySummary,
  loadModel,
  wellness,
  raceCalendar,
  running,
  cycling,
  trainingDistribution,
  className = '',
  onNotesGenerated,
}) {
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [llmConfigured, setLlmConfigured] = useState(false);
  const [showConfig, setShowConfig] = useState(false);
  const [endpoint, setEndpoint] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [model, setModel] = useState('');
  const [selectedProvider, setSelectedProvider] = useState('custom');

  useEffect(() => {
    const configured = !!(
      (import.meta.env.VITE_LLM_ENDPOINT && import.meta.env.VITE_LLM_API_KEY) ||
      (typeof window !== 'undefined' && localStorage.getItem('coach_llm_endpoint') && localStorage.getItem('coach_llm_api_key'))
    );
    setLlmConfigured(configured);
    setShowConfig(!configured);
    setEndpoint(localStorage.getItem('coach_llm_endpoint') || '');
    setApiKey(localStorage.getItem('coach_llm_api_key') || '');
    setModel(localStorage.getItem('coach_llm_model') || 'llama3.1:8b');
  }, []);

  const handleProviderChange = (e) => {
    const providerId = e.target.value;
    setSelectedProvider(providerId);
    const preset = PROVIDER_PRESETS.find(p => p.id === providerId);
    if (preset && preset.endpoint) {
      setEndpoint(preset.endpoint);
      setModel(preset.model);
    }
  };

  const handleGenerate = async () => {
    setLoading(true);
    setError('');
    try {
      const result = await generateCoachNotes({
        weeklySummary,
        loadModel,
        wellness,
        raceCalendar,
        running,
        cycling,
        trainingDistribution,
      }, {
        endpoint: endpoint || undefined,
        apiKey: apiKey || undefined,
        model: model || undefined,
        onProgress: (p) => {
          if (p.stage === 'request') setError('Koç notları isteniyor...');
        },
      });
      setNotes(result);
      onNotesGenerated?.(result);
    } catch (err) {
      setError(err.message || 'Koç notları oluşturulamadı');
    } finally {
      setLoading(false);
    }
  };

  const handleTest = async () => {
    const result = await testLLMConnection({ endpoint, apiKey, model });
    if (result.ok) {
      setLlmConfigured(true);
      alert('LLM bağlantısı başarılı!');
    } else {
      alert(`LLM bağlantı hatası: ${result.error || result.status}`);
    }
  };

  const handleSaveConfig = () => {
    if (endpoint) setCoachLLMEndpoint(endpoint);
    if (apiKey) setCoachLLMApiKey(apiKey);
    if (model) setCoachLLMModel(model);
    setLlmConfigured(!!endpoint && !!apiKey);
  };

  return (
    <div className={`coach-notes-panel ${className}`}>
      <div className="coach-header">
        <h2 className="coach-title">🤖 AI Koç Notları</h2>
        <div className="coach-actions">
          <button
            className="coach-btn"
            onClick={() => setShowConfig(prev => !prev)}
            title="Sağlayıcı ve API Yapılandırması"
          >
            ⚙️ {showConfig ? 'Ayarları Gizle' : 'Ayarlar'}
          </button>
          <button
            className={`coach-btn primary ${loading ? 'loading' : ''}`}
            onClick={handleGenerate}
            disabled={loading}
          >
            {loading ? '⏳ Oluşturuluyor…' : 'Notları Oluştur'}
          </button>
        </div>
      </div>

      {showConfig && (
        <div className="coach-setup">
          <h3>LLM / Yapay Zeka Sağlayıcı Yapılandırması</h3>
          <p>Kullanmak istediğiniz modeli seçin veya özel endpoint girin:</p>
          <div style={{ marginBottom: 12 }}>
            <label style={{ display: 'block', fontSize: 12, marginBottom: 4, fontWeight: 500 }}>Sağlayıcı Şablonu:</label>
            <select
              value={selectedProvider}
              onChange={handleProviderChange}
              style={{ padding: '8px 12px', borderRadius: 6, border: '1px solid var(--color-border, #ddd)', width: '100%', maxWidth: 360, fontSize: 13 }}
            >
              {PROVIDER_PRESETS.map(p => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
          <div className="coach-config-form">
            <input
              type="text"
              placeholder="Endpoint (örn: https://openrouter.ai/api/v1/chat/completions)"
              value={endpoint}
              onChange={e => setEndpoint(e.target.value)}
            />
            <input
              type="password"
              placeholder="API Anahtarı (API Key)"
              value={apiKey}
              onChange={e => setApiKey(e.target.value)}
            />
            <input
              type="text"
              placeholder="Model (örn: meta-llama/llama-3.3-70b-instruct)"
              value={model}
              onChange={e => setModel(e.target.value)}
            />
            <button className="coach-btn" onClick={handleSaveConfig}>Kaydet</button>
            <button className="coach-btn" onClick={handleTest}>Bağlantıyı Test Et</button>
          </div>
        </div>
      )}

      {error && !loading && (
        <div className="coach-error">{error}</div>
      )}

      {notes ? (
        <div className="coach-content">{notes}</div>
      ) : (
        <div className="coach-empty">
          {llmConfigured && !loading ? (
            'Notları oluşturmak için "Notları Oluştur" butonuna basın.'
          ) : (
            'LLM yapılandırıldıktan sonra notlar burada görünecek.'
          )}
        </div>
      )}
    </div>
  );
}

CoachNotes.propTypes = {
  weeklySummary: PropTypes.object,
  loadModel: PropTypes.object,
  wellness: PropTypes.array,
  raceCalendar: PropTypes.array,
  running: PropTypes.object,
  cycling: PropTypes.object,
  trainingDistribution: PropTypes.object,
  className: PropTypes.string,
  onNotesGenerated: PropTypes.func,
};