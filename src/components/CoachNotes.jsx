import React, { useEffect, useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import {
  fetchCoachModels,
  generateCoachNotes,
  isLikelyChatModel,
  loadCoachConfig,
  saveCoachConfig,
  testLLMConnection,
} from '../utils/coachNotes';
import CoachChat from './CoachChat';
import './CoachNotes.css';
import './CoachChat.css';

const PROVIDER_PRESETS = [
  { id: 'custom', name: 'Özel / Manuel Giriş', endpoint: '', model: '' },
  { id: 'openrouter', name: 'OpenRouter (Llama 3.3 70B)', endpoint: 'https://openrouter.ai/api/v1/chat/completions', model: 'meta-llama/llama-3.3-70b-instruct' },
  { id: 'nvidia', name: 'NVIDIA NIM (Nemotron Lightning 30B)', endpoint: 'https://integrate.api.nvidia.com/v1/chat/completions', model: 'nvidia/nemotron-3.5-lightning-30b-a3b' },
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
  activities,
  className = '',
  onNotesGenerated,
}) {
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [statusText, setStatusText] = useState('');
  const [error, setError] = useState('');

  const [configLoading, setConfigLoading] = useState(true);
  const [configSaving, setConfigSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [configServer, setConfigServer] = useState(true);
  const [llmConfigured, setLlmConfigured] = useState(false);
  const [showConfig, setShowConfig] = useState(false);

  const [endpoint, setEndpoint] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [hasSavedKey, setHasSavedKey] = useState(false);
  const [model, setModel] = useState('');
  const [selectedProvider, setSelectedProvider] = useState('custom');

  const [models, setModels] = useState([]);
  const [modelsLoading, setModelsLoading] = useState(false);
  const [modelFilter, setModelFilter] = useState('');
  const [configMessage, setConfigMessage] = useState('');
  const [configError, setConfigError] = useState('');

  const [activeTab, setActiveTab] = useState('chat');

  const contextData = {
    weeklySummary,
    loadModel,
    wellness,
    raceCalendar,
    activities,
    running,
    cycling,
    trainingDistribution,
  };

  function applyConfig(config) {
    const nextEndpoint = config?.endpoint || '';
    const nextModel = config?.model || '';
    const useServer = config?.server !== false;

    setEndpoint(nextEndpoint);
    setModel(nextModel);
    setConfigServer(useServer);
    setHasSavedKey(Boolean(config?.hasApiKey));
    setApiKey(useServer ? '' : (config?.apiKey || ''));
    setLlmConfigured(Boolean(config?.configured));
    setShowConfig(!config?.configured);

    const preset = PROVIDER_PRESETS.find(item => item.endpoint && item.endpoint === nextEndpoint);
    setSelectedProvider(preset ? preset.id : 'custom');
  }

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const config = await loadCoachConfig();
        if (!cancelled) applyConfig(config);
      } catch (err) {
        if (!cancelled) setConfigError(err.message || 'AI koç yapılandırması okunamadı.');
      } finally {
        if (!cancelled) setConfigLoading(false);
      }
    })();

    return () => { cancelled = true; };
  }, []);

  const filteredModels = useMemo(() => {
    const query = modelFilter.trim().toLocaleLowerCase('tr-TR');
    if (!query) return models;
    return models.filter(id => id.toLocaleLowerCase('tr-TR').includes(query));
  }, [models, modelFilter]);

  const handleProviderChange = (event) => {
    const providerId = event.target.value;
    setSelectedProvider(providerId);
    const preset = PROVIDER_PRESETS.find(p => p.id === providerId);
    if (preset?.endpoint) {
      setEndpoint(preset.endpoint);
      setModel(preset.model);
    }
    setModels([]);
    setModelFilter('');
    setConfigMessage('');
    setConfigError('');
  };

  const persistConfig = async ({ silent = false } = {}) => {
    const result = await saveCoachConfig({
      endpoint,
      model,
      apiKey: apiKey.trim() ? apiKey.trim() : undefined,
    });

    setConfigServer(result.server !== false);
    setHasSavedKey(Boolean(result.hasApiKey));
    setLlmConfigured(Boolean(result.configured));
    setApiKey(result.server !== false ? '' : (result.apiKey || ''));

    if (!silent) {
      setConfigMessage('Ayarlar kaydedildi.');
      setConfigError('');
    }
    return result;
  };

  const handleSaveConfig = async () => {
    setConfigSaving(true);
    setConfigMessage('');
    setConfigError('');
    try {
      await persistConfig();
    } catch (err) {
      setConfigError(err.message || 'Ayarlar kaydedilemedi.');
    } finally {
      setConfigSaving(false);
    }
  };

  const handleTest = async () => {
    setTesting(true);
    setConfigMessage('');
    setConfigError('');

    try {
      const result = await testLLMConnection({
        endpoint,
        apiKey: apiKey.trim() ? apiKey.trim() : undefined,
        model,
      });

      if (result.ok) {
        const latency = Number.isFinite(result.latencyMs) ? ` (${result.latencyMs} ms)` : '';
        const modelNote = result.modelAvailable === false
          ? ' — seçilen model sağlayıcının listesinde görünmüyor.'
          : '';
        const chatNote = model && !isLikelyChatModel(model)
          ? ' Seçilen model sohbet için uygun görünmüyor; bir sohbet modeli seçin.'
          : '';
        setConfigMessage(`Bağlantı başarılı${latency}.${modelNote}${chatNote}`);
      } else {
        setConfigError(result.error || `Bağlantı kurulamadı (${result.status || 'bilinmeyen hata'}).`);
      }
    } catch (err) {
      setConfigError(err.message || 'Bağlantı testi başarısız.');
    } finally {
      setTesting(false);
    }
  };

  const handleFetchModels = async () => {
    if (!endpoint.trim()) {
      setConfigError('Önce endpoint adresini girin.');
      return;
    }

    setModelsLoading(true);
    setConfigMessage('');
    setConfigError('');

    try {
      const list = await fetchCoachModels({
        endpoint,
        apiKey: apiKey.trim() ? apiKey.trim() : undefined,
      });
      setModels(list);
      setModelFilter('');

      if (list.length === 0) {
        setConfigError('Sağlayıcı model listesi döndürmedi. Model adını elle yazabilirsiniz.');
      } else {
        setConfigMessage(`${list.length} model bulundu. Listeden seçebilir veya model adını yazabilirsiniz.`);
      }
    } catch (err) {
      setConfigError(err.message || 'Model listesi alınamadı.');
    } finally {
      setModelsLoading(false);
    }
  };

  const handleGenerate = async () => {
    if (!endpoint.trim() || !model.trim()) {
      setError('Önce endpoint ve model bilgilerini girin.');
      setShowConfig(true);
      return;
    }

    setLoading(true);
    setError('');
    setStatusText('Koç notları isteniyor...');

    try {
      // Kullanıcı ayarları kaydetmeden "Oluştur"a bastıysa önce kaydet.
      await persistConfig({ silent: true });

      const result = await generateCoachNotes(
        contextData,
        {
          endpoint: endpoint || undefined,
          apiKey: apiKey || undefined,
          model: model || undefined,
          onProgress: (progress) => {
            if (progress?.message) setStatusText(progress.message);
          },
        }
      );

      setNotes(result);
      setLlmConfigured(true);
      setStatusText('');
      onNotesGenerated?.(result);
    } catch (err) {
      setError(err.message || 'Koç notları oluşturulamadı');
      setStatusText('');
    } finally {
      setLoading(false);
    }
  };

  const handleBeforeSend = async () => {
    if (!endpoint.trim() || !model.trim()) {
      throw new Error('Önce endpoint ve model bilgilerini kaydedin.');
    }
    await persistConfig({ silent: true });
  };

  return (
    <div className={`coach-notes-panel ${className}`}>
      <div className="coach-header">
        <div className="coach-title-row">
          <h2 className="coach-title">🤖 AI Koç</h2>
          <div className="coach-tabs" role="tablist">
            <button
              role="tab"
              aria-selected={activeTab === 'chat'}
              onClick={() => setActiveTab('chat')}
              className={`coach-tab ${activeTab === 'chat' ? 'coach-tab-active' : ''}`}
            >
              💬 Sohbet
            </button>
            <button
              role="tab"
              aria-selected={activeTab === 'notes'}
              onClick={() => setActiveTab('notes')}
              className={`coach-tab ${activeTab === 'notes' ? 'coach-tab-active' : ''}`}
            >
              📝 Notlar
            </button>
          </div>
        </div>
        <div className="coach-actions">
          <button
            className="coach-btn"
            onClick={() => setShowConfig(prev => !prev)}
            title="Sağlayıcı ve API Yapılandırması"
          >
            ⚙️ {showConfig ? 'Ayarları Gizle' : 'Ayarlar'}
          </button>
          {activeTab === 'notes' && (
            <button
              className={`coach-btn primary ${loading ? 'loading' : ''}`}
              onClick={handleGenerate}
              disabled={loading || configLoading}
            >
              {loading ? '⏳ Oluşturuluyor…' : 'Notları Oluştur'}
            </button>
          )}
        </div>
      </div>

      {showConfig && (
        <div className="coach-setup">
          <h3>LLM / Yapay Zeka Sağlayıcı Yapılandırması</h3>
          <p>Kullanmak istediğiniz sağlayıcıyı seçin, endpoint ve model bilgilerini girin.</p>

          <div className="coach-provider-row">
            <label htmlFor="coach-provider">Sağlayıcı Şablonu:</label>
            <select id="coach-provider" value={selectedProvider} onChange={handleProviderChange}>
              {PROVIDER_PRESETS.map(p => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>

          <div className="coach-config-form">
            <input
              type="text"
              placeholder="Endpoint (örn: https://integrate.api.nvidia.com/v1/chat/completions)"
              value={endpoint}
              onChange={e => setEndpoint(e.target.value)}
              aria-label="LLM endpoint adresi"
              spellCheck={false}
            />
            <input
              type="password"
              placeholder={hasSavedKey ? 'Kayıtlı anahtar — değiştirmek için yeni anahtar girin' : 'API Anahtarı (API Key)'}
              value={apiKey}
              onChange={e => setApiKey(e.target.value)}
              aria-label="LLM API anahtarı"
              autoComplete="new-password"
              spellCheck={false}
            />
            <input
              type="text"
              placeholder="Model (örn: nvidia/nemotron-3.5-lightning-30b-a3b)"
              value={model}
              onChange={e => setModel(e.target.value)}
              aria-label="LLM model adı"
              spellCheck={false}
            />
          </div>

          {hasSavedKey && (
            <p className="coach-hint coach-key-state">
              🔐 API anahtarı {configServer ? 'bu cihazda şifreli olarak kayıtlı' : 'bu tarayıcıda kayıtlı'}.
              Değiştirmek için yeni bir anahtar girin; boş bırakırsanız kayıtlı anahtar kullanılır.
            </p>
          )}

          <p className="coach-hint">
            {configServer
              ? 'Anahtar istemciye geri gönderilmez; model listesi ve LLM istekleri yerel API üzerinden sağlayıcıya iletilir.'
              : 'Yerel API sunucusu bulunamadı; anahtar tarayıcıda saklanır ve istekler doğrudan gönderilir. Bazı sağlayıcılar CORS nedeniyle tarayıcıdan reddedebilir.'}
          </p>

          <div className="coach-model-picker">
            <div className="coach-model-row">
              <button
                className="coach-btn"
                onClick={handleFetchModels}
                disabled={modelsLoading || configLoading || !endpoint.trim()}
              >
                {modelsLoading ? '⏳ Modeller alınıyor…' : '🔄 Modelleri Getir'}
              </button>
              {models.length > 0 && (
                <span className="coach-hint">{models.length} model</span>
              )}
            </div>

            {models.length > 0 && (
              <>
                <input
                  type="search"
                  placeholder="Model listesinde ara… (örn: llama, qwen)"
                  value={modelFilter}
                  onChange={e => setModelFilter(e.target.value)}
                  aria-label="Model listesinde ara"
                />
                <select
                  value={models.includes(model) ? model : ''}
                  onChange={e => { if (e.target.value) setModel(e.target.value); }}
                  aria-label="Model seç"
                >
                  <option value="">Model seçin…</option>
                  {filteredModels.map(id => (
                    <option key={id} value={id}>
                      {id}{isLikelyChatModel(id) ? '' : ' — sohbet dışı'}
                    </option>
                  ))}
                </select>
                {filteredModels.length === 0 && (
                  <p className="coach-hint">Eşleşen model yok.</p>
                )}
                {models.length > 0 && model && !models.includes(model) && (
                  <p className="coach-hint coach-model-warning">
                    Seçilen model sağlayıcının güncel listesinde görünmüyor; listeden bir model seçin.
                  </p>
                )}
                {model && !isLikelyChatModel(model) && (
                  <p className="coach-hint coach-model-warning">
                    ⚠️ Seçilen model embedding/guard türünde görünüyor. Koç notları ve sohbet için bir sohbet modeli seçin
                    (örn. nvidia/nemotron-3.5-lightning-30b-a3b veya qwen/qwen4-35b-a3b).
                  </p>
                )}
              </>
            )}
          </div>

          <div className="coach-config-actions">
            <button
              className="coach-btn primary"
              onClick={handleSaveConfig}
              disabled={configSaving || configLoading}
            >
              {configSaving ? '⏳ Kaydediliyor…' : '💾 Kaydet'}
            </button>
            <button
              className="coach-btn"
              onClick={handleTest}
              disabled={testing || configLoading}
            >
              {testing ? '⏳ Test ediliyor…' : '🔌 Bağlantıyı Test Et'}
            </button>
          </div>

          {configMessage && <div className="coach-status" role="status">{configMessage}</div>}
          {configError && <div className="coach-error" role="alert">{configError}</div>}
        </div>
      )}

      {activeTab === 'notes' && statusText && <div className="coach-status" role="status">{statusText}</div>}
      {activeTab === 'notes' && error && !loading && <div className="coach-error" role="alert">{error}</div>}

      {activeTab === 'chat' ? (
        <CoachChat
          contextData={contextData}
          configured={llmConfigured}
          model={model}
          onBeforeSend={handleBeforeSend}
          onOpenSettings={() => setShowConfig(true)}
        />
      ) : (
        <div role="tabpanel">
          {notes ? (
            <div className="coach-content">{notes}</div>
          ) : (
            <div className="coach-empty">
              {configLoading
                ? 'AI koç yapılandırması yükleniyor…'
                : llmConfigured && !loading
                  ? 'Notları oluşturmak için "Notları Oluştur" butonuna basın.'
                  : 'Endpoint ve model kaydedildikten sonra notlar burada görünecek.'}
            </div>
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
  activities: PropTypes.array,
  className: PropTypes.string,
  onNotesGenerated: PropTypes.func,
};
