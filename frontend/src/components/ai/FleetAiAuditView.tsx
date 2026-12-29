import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  Sparkles,
  RefreshCw,
  Send,
  User,
  Wifi,
  Lock,
  Unlock,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Search,
  ExternalLink,
  Trash2,
  ShieldAlert,
  Radio,
  Wrench,
  MessageSquare,
  Brain,
  Plus,
  BookmarkCheck,
} from 'lucide-react';
import {
  AiChatSession,
  AiMemoryItem,
  AiModelPreset,
  FleetAiProposal,
  FleetAuditDevice,
  FleetAuditResponse,
} from '../../types';
import { api } from '../../api/client';
import { AiProposalCard } from './AiProposalCard';

interface FleetAiAuditViewProps {
  onSelectDevice: (deviceId: string) => void;
  onOpenWifiSyncModal: (selectedIds?: string[]) => void;
}

interface ChatMessage {
  id?: number;
  sender: 'user' | 'ai';
  text: string;
  time: string;
  engine?: string;
  didScan?: boolean;
  proposals?: FleetAiProposal[];
  savedMemories?: AiMemoryItem[];
}

type ApListFilter = 'issues' | 'ssid_pwd' | 'radio_vlan' | 'offline' | 'clean' | 'all';
type RightPanelTab = 'ssids' | 'aps' | 'memory';

function renderInlineMarkdown(line: string): React.ReactNode {
  const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-bold text-current">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 rounded bg-black/8 font-mono text-[11px]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function FormattedMessage({ text }: { text: string }) {
  const blocks = text.split(/(```[\s\S]*?```)/g);
  return (
    <div className="space-y-2 text-[12.5px] leading-relaxed">
      {blocks.map((block, bIdx) => {
        if (block.startsWith('```') && block.endsWith('```')) {
          const inner = block.slice(3, -3).replace(/^[a-zA-Z0-9_-]+\n/, '');
          return (
            <pre
              key={bIdx}
              className="p-3 rounded-xl bg-[#161b26] text-[#e5ebf5] font-mono text-[11px] overflow-x-auto whitespace-pre"
            >
              {inner.trim()}
            </pre>
          );
        }
        const lines = block.split('\n');
        return (
          <div key={bIdx} className="space-y-1">
            {lines.map((rawLine, lIdx) => {
              const line = rawLine.trimEnd();
              if (!line.trim()) return <div key={lIdx} className="h-1" />;
              if (line.startsWith('### ')) {
                return (
                  <div key={lIdx} className="font-extrabold text-[13px] pt-1">
                    {renderInlineMarkdown(line.slice(4))}
                  </div>
                );
              }
              if (line.startsWith('## ')) {
                return (
                  <div key={lIdx} className="font-extrabold text-[13.5px] pt-1">
                    {renderInlineMarkdown(line.slice(3))}
                  </div>
                );
              }
              if (/^(\s*[-*•]\s+)/.test(line)) {
                const indent = line.match(/^(\s*)/)?.[1].length || 0;
                const body = line.replace(/^\s*[-*•]\s+/, '');
                return (
                  <div
                    key={lIdx}
                    className="flex items-start gap-1.5"
                    style={{ paddingLeft: indent >= 2 ? 14 : 2 }}
                  >
                    <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-current opacity-55 shrink-0" />
                    <span className="flex-1 min-w-0">{renderInlineMarkdown(body)}</span>
                  </div>
                );
              }
              return (
                <div key={lIdx} className="break-words">
                  {renderInlineMarkdown(line)}
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

const INITIAL_AI_GREETING: ChatMessage = {
  sender: 'ai',
  text:
    'Halo! Saya **Asisten AI Audit & Push Semua AP**. Klik **Scan Semua AP** di atas (atau langsung kirim pertanyaan di bawah — saya akan otomatis memindai seluruh AP bila belum ada data).\n\n' +
    'Yang bisa saya lakukan:\n' +
    '- Memeriksa **SSID yang kurang/hilang**, status **password (terset / Open / beda hash)**, **VLAN, radio mati, dan bridge**\n' +
    '- Menyiapkan **Kartu Persetujuan Push** saat Anda meminta perbaikan — Anda bisa **Simulasi (Dry-Run)** dulu lalu klik **Setujui & Push** (tidak ada perubahan yang dikirim tanpa persetujuan Anda).',
  time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  engine: 'Siap Memindai',
};

const QUICK_PROMPTS = [
  'AP mana saja yang SSID atau passwordnya belum terset?',
  'Buatkan rencana push untuk memasang password standar pada AP yang masih Open',
  'Cek apakah ada AP yang passwordnya berbeda dari AP lain',
  'Buatkan rencana perbaikan untuk radio mati, SSID typo, atau layanan tidak aman',
];

export const FleetAiAuditView: React.FC<FleetAiAuditViewProps> = ({
  onSelectDevice,
  onOpenWifiSyncModal,
}) => {
  const [audit, setAudit] = useState<FleetAuditResponse | null>(null);
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);

  // Persistent chat sessions & long-term memory
  const [sessions, setSessions] = useState<AiChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string>(() => {
    try {
      return localStorage.getItem('rsam_ai_session_id') || '';
    } catch {
      return '';
    }
  });
  const [memories, setMemories] = useState<AiMemoryItem[]>([]);
  const [newMemoryCat, setNewMemoryCat] = useState<AiMemoryItem['category']>('exception');
  const [newMemoryText, setNewMemoryText] = useState('');
  const [savingMemory, setSavingMemory] = useState(false);

  // Chat state
  const [messages, setMessages] = useState<ChatMessage[]>([INITIAL_AI_GREETING]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  // Model selector state
  const [aiModels, setAiModels] = useState<AiModelPreset[]>([]);
  const [availableModels, setAvailableModels] = useState<string[]>([]);
  const [selectedModel, setSelectedModel] = useState<string>('auto/best-chat');
  const [showModelMenu, setShowModelMenu] = useState(false);
  const [modelNotice, setModelNotice] = useState<string | null>(null);

  // Right inspector state
  const [rightTab, setRightTab] = useState<RightPanelTab>('ssids');
  const [apFilter, setApFilter] = useState<ApListFilter>('issues');
  const [apSearch, setApSearch] = useState('');
  const [expandedApId, setExpandedApId] = useState<string | null>(null);

  const loadSessionMessages = useCallback(async (sid: string) => {
    try {
      const res = await api.getAiSessionMessages(sid);
      const stored = res.messages || [];
      if (stored.length > 0) {
        setMessages(stored);
      } else {
        setMessages([INITIAL_AI_GREETING]);
      }
    } catch {
      setMessages([INITIAL_AI_GREETING]);
    }
  }, []);

  const selectSession = useCallback(
    async (sid: string) => {
      setActiveSessionId(sid);
      try {
        localStorage.setItem('rsam_ai_session_id', sid);
      } catch {
        /* ignore */
      }
      await loadSessionMessages(sid);
    },
    [loadSessionMessages]
  );

  // Initial load: cached audit + AI models + saved sessions + permanent AI memories
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [auditRes, modelsRes, sessRes, memRes] = await Promise.all([
          api.getFleetAudit().catch(() => null),
          api.getAiModels().catch(() => null),
          api.getAiSessions().catch(() => null),
          api.getAiMemories().catch(() => null),
        ]);
        if (!alive) return;
        if (auditRes && auditRes.scanned) {
          setAudit(auditRes);
        }
        if (modelsRes) {
          setAiModels(modelsRes.popular_presets || []);
          setAvailableModels(modelsRes.available_models || []);
          if (modelsRes.current_model) setSelectedModel(modelsRes.current_model);
        }
        if (memRes?.memories) {
          setMemories(memRes.memories);
        }
        if (sessRes?.sessions) {
          setSessions(sessRes.sessions);
          const storedId = (() => {
            try {
              return localStorage.getItem('rsam_ai_session_id') || '';
            } catch {
              return '';
            }
          })();
          const picked =
            sessRes.sessions.find((s) => s.session_id === storedId) || sessRes.sessions[0];
          if (picked) {
            setActiveSessionId(picked.session_id);
            try {
              localStorage.setItem('rsam_ai_session_id', picked.session_id);
            } catch {
              /* ignore */
            }
            const msgRes = await api.getAiSessionMessages(picked.session_id).catch(() => null);
            if (alive && msgRes?.messages && msgRes.messages.length > 0) {
              setMessages(msgRes.messages);
            }
          }
        }
      } catch {
        /* ignore */
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const handleNewSession = async () => {
    if (sending) return;
    try {
      const res = await api.createAiSession('Sesi Audit Baru');
      const created = res.session;
      setSessions((prev) => [created, ...prev]);
      setActiveSessionId(created.session_id);
      try {
        localStorage.setItem('rsam_ai_session_id', created.session_id);
      } catch {
        /* ignore */
      }
      setMessages([INITIAL_AI_GREETING]);
    } catch (e: any) {
      setScanError(e?.message || 'Gagal membuat sesi baru');
    }
  };

  const handleDeleteCurrentSession = async () => {
    if (!activeSessionId || sending) return;
    try {
      await api.deleteAiSession(activeSessionId);
      const remaining = sessions.filter((s) => s.session_id !== activeSessionId);
      setSessions(remaining);
      if (remaining.length > 0) {
        await selectSession(remaining[0].session_id);
      } else {
        setActiveSessionId('');
        try {
          localStorage.removeItem('rsam_ai_session_id');
        } catch {
          /* ignore */
        }
        setMessages([INITIAL_AI_GREETING]);
      }
    } catch (e: any) {
      setScanError(e?.message || 'Gagal menghapus sesi');
    }
  };

  const handleAddMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMemoryText.trim() || savingMemory) return;
    setSavingMemory(true);
    try {
      const res = await api.addAiMemory(newMemoryCat, newMemoryText.trim());
      setMemories(res.memories || []);
      setNewMemoryText('');
    } catch (err: any) {
      setScanError(err?.message || 'Gagal menyimpan memori AI');
    } finally {
      setSavingMemory(false);
    }
  };

  const handleDeleteMemory = async (id: number) => {
    try {
      const res = await api.deleteAiMemory(id);
      setMemories(res.memories || []);
    } catch (err: any) {
      setScanError(err?.message || 'Gagal menghapus memori AI');
    }
  };

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, sending]);

  const handlePickModel = async (modelId: string) => {
    setSelectedModel(modelId);
    setShowModelMenu(false);
    try {
      await api.saveAiModel(modelId);
      setModelNotice(`Model AI aktif: ${modelId}`);
      setTimeout(() => setModelNotice(null), 3000);
    } catch (e: any) {
      setModelNotice(`Gagal menyimpan model: ${e.message}`);
      setTimeout(() => setModelNotice(null), 4000);
    }
  };

  const currentModelLabel = useMemo(() => {
    const hit = aiModels.find((m) => m.id === selectedModel);
    return hit ? hit.name : selectedModel;
  }, [aiModels, selectedModel]);

  const handleScanAll = useCallback(async () => {
    if (scanning) return;
    setScanning(true);
    setScanError(null);
    try {
      const res = await api.scanFleetAudit();
      setAudit(res);
      const s = res.summary;
      if (s) {
        const nowStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        const summaryMsg =
          `Scan semua AP selesai dalam **${res.duration_sec} detik** (**${s.online_aps}/${s.total_aps} AP online**` +
          (s.offline_aps > 0 ? `, ${s.offline_aps} offline` : '') +
          `).\n\n` +
          `- **AP Lengkap & Sesuai Standar:** ${s.clean_aps} AP\n` +
          `- **AP Perlu Perhatian:** ${s.aps_with_issues} AP ` +
          `(SSID kurang: **${s.ssid_issue_aps}**, Password belum set: **${s.password_missing_aps}**, Password beda dari mayoritas: **${s.password_mismatch_aps}**, VLAN: **${s.vlan_issue_aps}**, Radio/Bridge: **${s.radio_issue_aps}**)\n\n` +
          `Silakan tanyakan detail apa saja, atau klik salah satu pertanyaan cepat di bawah!`;
        setMessages((prev) => [
          ...prev,
          {
            sender: 'ai',
            text: summaryMsg,
            time: nowStr,
            engine: 'Scan Semua AP',
            didScan: true,
          },
        ]);
      }
    } catch (err: any) {
      setScanError(err?.message || 'Gagal memindai seluruh AP');
    } finally {
      setScanning(false);
    }
  }, [scanning]);

  const handleSendChat = async (presetText?: string, forceScan = false) => {
    const text = (presetText ?? input).trim();
    if (!text || sending) return;

    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const historyForApi = messages
      .filter((m) => m.engine !== 'Siap Memindai')
      .slice(-8)
      .map((m) => ({
        role: m.sender === 'user' ? ('user' as const) : ('assistant' as const),
        content: m.text,
      }));

    setMessages((prev) => [...prev, { sender: 'user', text, time: nowTime }]);
    if (!presetText) setInput('');
    setSending(true);
    setScanError(null);

    try {
      const res = await api.sendFleetAiChat({
        message: text,
        session_id: activeSessionId || undefined,
        model: selectedModel,
        history: historyForApi,
        auto_scan: true,
        force_scan: forceScan,
      });
      if (res.session_id && res.session_id !== activeSessionId) {
        setActiveSessionId(res.session_id);
        try {
          localStorage.setItem('rsam_ai_session_id', res.session_id);
        } catch {
          /* ignore */
        }
      }
      if (res.audit && res.audit.scanned) {
        setAudit(res.audit);
      }
      if (res.memories) {
        setMemories(res.memories);
      }
      // Segarkan daftar sesi agar judul otomatis & jumlah pesan terbarui
      api.getAiSessions().then((sr) => {
        if (sr?.sessions) setSessions(sr.sessions);
      }).catch(() => {});

      setMessages((prev) => [
        ...prev,
        {
          sender: 'ai',
          text: res.reply,
          time: res.timestamp || nowTime,
          engine: res.engine,
          didScan: res.did_scan,
          proposals: res.proposed_actions || [],
          savedMemories: res.saved_memories || [],
        },
      ]);
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          sender: 'ai',
          text: `Maaf, gagal menghubungi asisten AI: ${err?.message || String(err)}`,
          time: nowTime,
          engine: 'Error',
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const filteredDevices = useMemo<FleetAuditDevice[]>(() => {
    if (!audit?.devices) return [];
    const q = apSearch.trim().toLowerCase();
    return audit.devices.filter((d) => {
      if (apFilter === 'issues' && !(d.online && (d.critical_count > 0 || d.warning_count > 0))) {
        return false;
      }
      if (apFilter === 'ssid_pwd' && !(d.online && (d.has_ssid_issue || d.has_password_issue))) {
        return false;
      }
      if (apFilter === 'radio_vlan' && !(d.online && (d.has_radio_issue || d.has_vlan_issue))) {
        return false;
      }
      if (apFilter === 'offline' && d.online) return false;
      if (apFilter === 'clean' && !(d.online && d.critical_count === 0 && d.warning_count === 0)) {
        return false;
      }
      if (!q) return true;
      return (
        d.device_name.toLowerCase().includes(q) ||
        d.host.toLowerCase().includes(q) ||
        d.group.toLowerCase().includes(q) ||
        d.wireless.some((w) => w.ssid.toLowerCase().includes(q))
      );
    });
  }, [audit, apFilter, apSearch]);

  const ssidPwdIssueIds = useMemo(() => {
    if (!audit?.devices) return [];
    return audit.devices
      .filter((d) => d.online && (d.has_ssid_issue || d.has_password_issue))
      .map((d) => d.device_id);
  }, [audit]);

  const summary = audit?.summary;

  return (
    <div className="space-y-4 sm:space-y-5 pb-12">
      {/* Top Tonal Hero Banner */}
      <div className="my-hero p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-11 h-11 rounded-2xl bg-white/80 text-[#11141c] flex items-center justify-center shrink-0">
            <Bot className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-lg font-extrabold text-[#11141c] tracking-tight">
                Asisten AI &amp; Audit Semua AP
              </h1>
              {audit?.scanned && summary ? (
                <span className="text-[11px] px-2.5 py-0.5 rounded-full font-mono bg-white/80 text-[#11141c] font-bold">
                  {summary.online_aps}/{summary.total_aps} AP · {audit.scanned_at_str}
                </span>
              ) : (
                <span className="text-[11px] px-2.5 py-0.5 rounded-full font-mono bg-white/70 text-[#475166] font-semibold">
                  Belum dipindai
                </span>
              )}
            </div>
            <p className="text-xs text-[#3b4459] mt-0.5 font-medium">
              Pindai seluruh AP sekaligus untuk memeriksa kelengkapan SSID, status &amp; kesamaan password, VLAN, radio, lalu diskusikan langsung dengan AI.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap shrink-0">
          {/* Model Selector */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowModelMenu((v) => !v)}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-full bg-white/85 hover:bg-white text-[#11141c] text-xs font-bold transition-colors cursor-pointer"
              title="Pilih model AI"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#6b5ce7] shrink-0" aria-hidden="true" />
              <span className="truncate max-w-[165px]">{currentModelLabel}</span>
              <ChevronDown className="w-3.5 h-3.5 text-[#646d7e] shrink-0" aria-hidden="true" />
            </button>

            {showModelMenu && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setShowModelMenu(false)} />
                <div className="absolute right-0 top-11 z-50 w-80 bg-white border border-[#dfe4ef] shadow-2xl rounded-2xl overflow-hidden">
                  <div className="px-4 py-2.5 bg-[#f7f8fb] border-b border-[#ebeff5]">
                    <p className="text-xs font-extrabold text-[#11141c]">Pilih Model AI</p>
                    <p className="text-[10.5px] text-[#646d7e]">
                      Digunakan untuk chat audit semua AP &amp; detail router
                    </p>
                  </div>
                  <div className="max-h-72 overflow-y-auto py-1">
                    {(aiModels.length
                      ? aiModels
                      : [{ id: 'auto/best-chat', name: 'Auto / Best Chat', desc: 'Otomatis' }]
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => handlePickModel(m.id)}
                        className={`w-full text-left px-3.5 py-2 hover:bg-[#f2f4f8] transition-colors cursor-pointer flex items-start gap-2.5 ${
                          selectedModel === m.id ? 'bg-[#edf2fa]' : ''
                        }`}
                      >
                        <div className="mt-0.5 shrink-0">
                          {selectedModel === m.id ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#2574db]" />
                          ) : (
                            <div className="w-3.5 h-3.5 rounded-full border border-[#c3cad9]" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#11141c] truncate">{m.name}</p>
                          <p className="text-[10.5px] text-[#646d7e] leading-snug">{m.desc}</p>
                          <p className="text-[9.5px] text-[#8b95a7] font-mono truncate">{m.id}</p>
                        </div>
                      </button>
                    ))}
                    {availableModels.length > 0 && (
                      <div className="px-3.5 pt-2 pb-2 border-t border-[#ebeff5] mt-1">
                        <p className="text-[9.5px] font-bold text-[#8b95a7] uppercase tracking-wider mb-1.5">
                          Model Lain Tersedia ({availableModels.length})
                        </p>
                        <div className="flex flex-wrap gap-1">
                          {availableModels.slice(0, 14).map((mid) => (
                            <button
                              key={mid}
                              type="button"
                              onClick={() => handlePickModel(mid)}
                              className="text-[9.5px] font-mono px-2 py-0.5 rounded-full bg-[#f2f4f8] hover:bg-[#e6eaf2] text-[#475166] cursor-pointer"
                            >
                              {mid}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Scan All APs Primary CTA */}
          <button
            type="button"
            onClick={handleScanAll}
            disabled={scanning}
            className="my-pill-dark px-4 py-2.5 text-xs flex items-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${scanning ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{scanning ? 'Memindai Semua AP...' : audit?.scanned ? 'Scan Ulang Semua AP' : 'Scan Semua AP'}</span>
          </button>
        </div>
      </div>

      {modelNotice && (
        <div className="px-4 py-2.5 rounded-2xl bg-[#e8f2fe] border border-[#c4ddf9] text-[#1d5db0] text-xs font-semibold">
          {modelNotice}
        </div>
      )}

      {scanError && (
        <div className="p-3.5 rounded-2xl bg-[#fdecef] border border-[#f5c2cd] text-[#b91c41] text-xs font-medium flex items-center gap-2.5">
          <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{scanError}</span>
        </div>
      )}

      {/* Bento Summary Tiles (shown after scan) */}
      {summary && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          <button
            type="button"
            onClick={() => {
              setRightTab('aps');
              setApFilter('ssid_pwd');
            }}
            className={`my-card-hover p-4 text-left flex items-center gap-3 cursor-pointer ${
              rightTab === 'aps' && apFilter === 'ssid_pwd' ? 'border-[#e79aad] bg-[#fff5f7]' : ''
            }`}
          >
            <span
              className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                summary.ssid_issue_aps > 0 ? 'bg-[#fdecef] text-[#d9385a]' : 'bg-[#e6f7f1] text-[#0e9f77]'
              }`}
            >
              <Wifi className="w-5 h-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <div
                className={`text-xl font-extrabold tabular-nums leading-none ${
                  summary.ssid_issue_aps > 0 ? 'text-[#c22548]' : 'text-[#11141c]'
                }`}
              >
                {summary.ssid_issue_aps}
              </div>
              <div className="text-[11px] text-[#646d7e] font-medium mt-1 truncate">
                AP SSID Kurang
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setRightTab('aps');
              setApFilter('ssid_pwd');
            }}
            className="my-card-hover p-4 text-left flex items-center gap-3 cursor-pointer"
          >
            <span
              className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                summary.password_issue_aps > 0 ? 'bg-[#fef5e6] text-[#c97a12]' : 'bg-[#e6f7f1] text-[#0e9f77]'
              }`}
            >
              {summary.password_missing_aps > 0 ? (
                <Unlock className="w-5 h-5" aria-hidden="true" />
              ) : (
                <Lock className="w-5 h-5" aria-hidden="true" />
              )}
            </span>
            <div className="min-w-0">
              <div
                className={`text-xl font-extrabold tabular-nums leading-none ${
                  summary.password_issue_aps > 0 ? 'text-[#b46808]' : 'text-[#11141c]'
                }`}
              >
                {summary.password_issue_aps}
              </div>
              <div className="text-[11px] text-[#646d7e] font-medium mt-1 truncate">
                Sandi Kosong/Beda
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setRightTab('aps');
              setApFilter('radio_vlan');
            }}
            className={`my-card-hover p-4 text-left flex items-center gap-3 cursor-pointer ${
              rightTab === 'aps' && apFilter === 'radio_vlan' ? 'border-[#9ec5f8] bg-[#f4f9ff]' : ''
            }`}
          >
            <span className="w-10 h-10 rounded-2xl bg-[#eef1f6] text-[#3b4459] flex items-center justify-center shrink-0">
              <ShieldAlert className="w-5 h-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <div className="text-xl font-extrabold text-[#11141c] tabular-nums leading-none">
                {summary.vlan_issue_aps + summary.radio_issue_aps}
              </div>
              <div className="text-[11px] text-[#646d7e] font-medium mt-1 truncate">
                VLAN / Radio / Bridge
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setRightTab('aps');
              setApFilter('offline');
            }}
            className={`my-card-hover p-4 text-left flex items-center gap-3 cursor-pointer ${
              rightTab === 'aps' && apFilter === 'offline' ? 'border-[#e79aad] bg-[#fff5f7]' : ''
            }`}
          >
            <span
              className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                summary.offline_aps > 0 ? 'bg-[#fdecef] text-[#d9385a]' : 'bg-[#eef1f6] text-[#3b4459]'
              }`}
            >
              <AlertTriangle className="w-5 h-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <div
                className={`text-xl font-extrabold tabular-nums leading-none ${
                  summary.offline_aps > 0 ? 'text-[#c22548]' : 'text-[#11141c]'
                }`}
              >
                {summary.offline_aps}
              </div>
              <div className="text-[11px] text-[#646d7e] font-medium mt-1 truncate">
                AP Offline
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setRightTab('aps');
              setApFilter('clean');
            }}
            className={`my-card-hover p-4 text-left flex items-center gap-3 cursor-pointer col-span-2 sm:col-span-1 ${
              rightTab === 'aps' && apFilter === 'clean' ? 'border-[#8fd5bd] bg-[#f2fbf7]' : ''
            }`}
          >
            <span className="w-10 h-10 rounded-2xl bg-[#e6f7f1] text-[#0e9f77] flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <div className="text-xl font-extrabold text-[#0b805f] tabular-nums leading-none">
                {summary.clean_aps}
              </div>
              <div className="text-[11px] text-[#646d7e] font-medium mt-1 truncate">
                AP Lengkap &amp; Sesuai
              </div>
            </div>
          </button>
        </div>
      )}

      {/* Main 2-Column Split: Left AI Chat, Right Audit Explorer */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* Left: Multi-turn Fleet AI Chat */}
        <section
          aria-label="Chat dengan Asisten AI"
          className="xl:col-span-7 my-card flex flex-col overflow-hidden"
          style={{ minHeight: '600px', maxHeight: 'calc(100vh - 210px)' }}
        >
          {/* Chat Header + Persistent Session Switcher */}
          <div className="px-4 sm:px-5 py-3 border-b border-[#ebeff5] space-y-2 shrink-0">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-xl bg-[#efebfd] text-[#6b5ce7] flex items-center justify-center shrink-0">
                  <MessageSquare className="w-4 h-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h2 className="text-sm font-extrabold text-[#11141c] truncate">
                      Chat Audit Semua AP
                    </h2>
                    <span
                      className="px-2 py-0.5 rounded-full bg-[#e6f7f1] text-[#0b805f] text-[9.5px] font-bold shrink-0"
                      title="Riwayat chat dan memori tersimpan otomatis di database"
                    >
                      Tersimpan
                    </span>
                  </div>
                  <p className="text-[11px] text-[#646d7e] truncate">
                    {audit?.scanned
                      ? `Scan ${audit.summary?.online_aps}/${audit.summary?.total_aps} AP (${audit.scanned_at_str}) · ${memories.length} memori aktif`
                      : `Akan memindai otomatis saat Anda bertanya · ${memories.length} memori aktif`}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleNewSession}
                  disabled={sending}
                  title="Buat sesi chat baru (sesi lama & memori AI tetap tersimpan)"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#edf2fa] hover:bg-[#dfe7f6] text-[#11141c] text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Plus className="w-3 h-3" aria-hidden="true" />
                  <span>Sesi Baru</span>
                </button>
                {activeSessionId && (
                  <button
                    type="button"
                    onClick={handleDeleteCurrentSession}
                    disabled={sending}
                    title="Hapus sesi chat ini"
                    className="w-7 h-7 rounded-full bg-[#f2f4f8] hover:bg-[#fdecef] text-[#646d7e] hover:text-[#c22548] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>

            {sessions.length > 0 && (
              <div className="flex items-center gap-2">
                <span className="text-[10.5px] font-bold text-[#646d7e] shrink-0">Sesi:</span>
                <select
                  value={activeSessionId}
                  onChange={(e) => selectSession(e.target.value)}
                  disabled={sending}
                  aria-label="Pilih riwayat sesi chat AI"
                  className="flex-1 min-w-0 px-3 py-1 rounded-full bg-[#f2f4f8] border border-[#e3e7f0] text-[11px] font-semibold text-[#11141c] focus:outline-none focus:border-[#4a5568] truncate cursor-pointer"
                >
                  {sessions.map((s) => (
                    <option key={s.session_id} value={s.session_id}>
                      {s.title} ({s.message_count} pesan · {s.updated_at_str})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Quick Prompt Chips */}
          <div className="px-4 py-2.5 bg-[#f7f8fb] border-b border-[#ebeff5] flex flex-wrap gap-1.5 shrink-0">
            {QUICK_PROMPTS.map((q, idx) => (
              <button
                key={idx}
                type="button"
                disabled={sending || scanning}
                onClick={() => handleSendChat(q)}
                className="px-3 py-1.5 rounded-full bg-white hover:bg-[#edf2fa] border border-[#dfe4ef] text-[#333c4d] hover:text-[#11141c] text-[11px] font-medium transition-colors cursor-pointer disabled:opacity-50"
              >
                {q}
              </button>
            ))}
          </div>

          {/* Messages Thread */}
          <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-4 space-y-3.5">
            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex items-start gap-2.5 ${
                  msg.sender === 'user' ? 'justify-end' : 'justify-start'
                }`}
              >
                {msg.sender === 'ai' && (
                  <div className="w-8 h-8 rounded-2xl bg-[#efebfd] text-[#6b5ce7] flex items-center justify-center shrink-0 mt-0.5">
                    <Bot className="w-4 h-4" aria-hidden="true" />
                  </div>
                )}

                <div className={`max-w-[88%] space-y-2.5 ${msg.sender === 'user' ? '' : 'flex-1 min-w-0'}`}>
                  <div
                    className={`rounded-2xl px-4 py-3 ${
                      msg.sender === 'user'
                        ? 'bg-[#1b202c] text-white'
                        : 'bg-[#f4f6fa] border border-[#e6eaf2] text-[#11141c]'
                    }`}
                  >
                    <FormattedMessage text={msg.text} />
                    <div
                      className={`flex items-center justify-between gap-3 text-[10px] mt-2 pt-1.5 border-t ${
                        msg.sender === 'user'
                          ? 'border-white/15 text-white/70'
                          : 'border-[#e3e7f0] text-[#646d7e]'
                      }`}
                    >
                      <span className="font-mono flex items-center gap-1 font-semibold">
                        {msg.sender === 'ai' && msg.engine ? (
                          <>
                            <Sparkles className="w-2.5 h-2.5 text-[#6b5ce7]" aria-hidden="true" />
                            <span>{msg.engine}</span>
                            {msg.didScan && (
                              <span className="ml-1 px-1.5 py-0.2 rounded-full bg-[#e6f7f1] text-[#0b805f] text-[9px]">
                                +Scan Baru
                              </span>
                            )}
                          </>
                        ) : null}
                      </span>
                      <span className="font-mono">{msg.time}</span>
                    </div>
                  </div>

                  {msg.sender === 'ai' && msg.savedMemories && msg.savedMemories.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {msg.savedMemories.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setRightTab('memory')}
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#efebfd] hover:bg-[#e2dbfc] border border-[#d6cdfa] text-[#5544d4] text-[10.5px] font-bold transition-colors cursor-pointer text-left"
                          title="Klik untuk melihat di tab Memori AI"
                        >
                          <BookmarkCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span className="truncate max-w-[340px]">
                            Tersimpan di Memori: {m.content}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  {msg.sender === 'ai' && msg.proposals && msg.proposals.length > 0 && (
                    <div className="space-y-2.5">
                      {msg.proposals.map((prop) => (
                        <AiProposalCard
                          key={prop.proposal_id}
                          proposal={prop}
                          onAuditUpdated={(freshAudit) => setAudit(freshAudit)}
                        />
                      ))}
                    </div>
                  )}
                </div>

                {msg.sender === 'user' && (
                  <div className="w-8 h-8 rounded-2xl bg-[#d7dfef] text-[#11141c] flex items-center justify-center shrink-0 mt-0.5">
                    <User className="w-4 h-4" aria-hidden="true" />
                  </div>
                )}
              </div>
            ))}

            {sending && (
              <div className="flex items-center gap-2.5 text-xs text-[#475166] pl-10 py-1">
                <RefreshCw className="w-4 h-4 text-[#6b5ce7] animate-spin shrink-0" aria-hidden="true" />
                <span className="font-medium">
                  {audit?.scanned
                    ? 'AI sedang menganalisis hasil scan semua AP...'
                    : 'AI sedang memindai seluruh AP lalu menyiapkan analisis...'}
                </span>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendChat();
            }}
            className="px-4 py-3 bg-white border-t border-[#ebeff5] flex items-center gap-2 shrink-0"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={sending || scanning}
              placeholder="Tanyakan apa saja soal SSID, password, VLAN, atau AP tertentu..."
              className="flex-1 bg-[#f2f4f8] border border-[#dfe4ef] focus:border-[#4a5568] focus:bg-white rounded-full px-4 py-2.5 text-xs text-[#11141c] placeholder:text-[#8b95a7] focus:outline-none transition-colors"
            />
            <button
              type="submit"
              disabled={!input.trim() || sending || scanning}
              className="my-pill-dark px-4 py-2.5 text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45 shrink-0"
            >
              <Send className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Kirim</span>
            </button>
          </form>
        </section>

        {/* Right: Structured SSID & Per-AP Audit Inspector */}
        <section
          aria-label="Ringkasan Hasil Scan AP"
          className="xl:col-span-5 my-card flex flex-col overflow-hidden"
          style={{ minHeight: '600px', maxHeight: 'calc(100vh - 210px)' }}
        >
          {/* Tabs + Shortcut to Bulk Wi-Fi Sync */}
          <div className="px-4 py-3 border-b border-[#ebeff5] flex items-center justify-between gap-2 flex-wrap shrink-0">
            <div className="inline-flex items-center p-1 bg-[#f2f4f8] rounded-full border border-[#e6eaf2] text-xs font-semibold flex-wrap">
              <button
                type="button"
                onClick={() => setRightTab('ssids')}
                className={`px-2.5 py-1 rounded-full transition-colors cursor-pointer ${
                  rightTab === 'ssids'
                    ? 'bg-white text-[#11141c] font-bold shadow-xs'
                    : 'text-[#646d7e] hover:text-[#11141c]'
                }`}
              >
                SSID ({audit?.ssid_baselines?.length ?? 0})
              </button>
              <button
                type="button"
                onClick={() => setRightTab('aps')}
                className={`px-2.5 py-1 rounded-full transition-colors cursor-pointer ${
                  rightTab === 'aps'
                    ? 'bg-white text-[#11141c] font-bold shadow-xs'
                    : 'text-[#646d7e] hover:text-[#11141c]'
                }`}
              >
                AP ({audit?.devices?.length ?? 0})
              </button>
              <button
                type="button"
                onClick={() => setRightTab('memory')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full transition-colors cursor-pointer ${
                  rightTab === 'memory'
                    ? 'bg-white text-[#5544d4] font-bold shadow-xs'
                    : 'text-[#646d7e] hover:text-[#11141c]'
                }`}
              >
                <Brain className="w-3 h-3" aria-hidden="true" />
                <span>Memori ({memories.length})</span>
              </button>
            </div>

            {ssidPwdIssueIds.length > 0 && rightTab !== 'memory' && (
              <button
                type="button"
                onClick={() => onOpenWifiSyncModal(ssidPwdIssueIds)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#e6f7f1] hover:bg-[#d1f0e6] text-[#0b805f] text-[11px] font-bold transition-colors cursor-pointer"
                title="Buka Sinkronisasi Wi-Fi dengan AP bermasalah SSID/sandi otomatis terpilih"
              >
                <Wrench className="w-3 h-3" aria-hidden="true" />
                <span>Perbaiki {ssidPwdIssueIds.length} AP</span>
              </button>
            )}
          </div>

          {rightTab === 'memory' ? (
            <div className="flex-1 flex flex-col overflow-hidden text-xs">
              {/* Add Memory Form */}
              <form
                onSubmit={handleAddMemory}
                className="p-4 border-b border-[#ebeff5] bg-[#f7f8fb] space-y-2.5 shrink-0"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-extrabold text-[#11141c] flex items-center gap-1.5">
                    <Brain className="w-4 h-4 text-[#6b5ce7]" aria-hidden="true" />
                    <span>Memori Permanen AI</span>
                  </span>
                  <select
                    value={newMemoryCat}
                    onChange={(e) => setNewMemoryCat(e.target.value as AiMemoryItem['category'])}
                    className="px-2.5 py-1 rounded-full bg-white border border-[#dfe4ef] text-[11px] font-semibold text-[#333c4d] focus:outline-none cursor-pointer"
                  >
                    <option value="exception">Pengecualian AP</option>
                    <option value="rule">Aturan Standar</option>
                    <option value="preference">Preferensi</option>
                    <option value="note">Catatan</option>
                  </select>
                </div>
                <p className="text-[11px] text-[#646d7e] leading-snug">
                  Semua aturan di sini selalu diingat AI di setiap sesi chat agar Anda tidak perlu mengulanginya. Anda juga bisa mengetik <b>&ldquo;ingat ya, ...&rdquo;</b> langsung di chat.
                </p>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newMemoryText}
                    onChange={(e) => setNewMemoryText(e.target.value)}
                    placeholder="Contoh: APM-KEUANGAN-KASIR khusus SSID RSAM Kasir, jangan diubah"
                    className="flex-1 px-3.5 py-2 rounded-full bg-white border border-[#dfe4ef] focus:border-[#4a5568] text-xs text-[#11141c] placeholder:text-[#8b95a7] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={savingMemory || newMemoryText.trim().length < 4}
                    className="my-pill-dark px-3.5 py-2 text-[11px] font-bold cursor-pointer disabled:opacity-45 shrink-0"
                  >
                    {savingMemory ? 'Menyimpan...' : 'Simpan'}
                  </button>
                </div>
              </form>

              {/* Saved Memories List */}
              <div className="flex-1 overflow-y-auto p-4 space-y-2">
                {memories.length === 0 ? (
                  <div className="py-10 px-4 text-center space-y-2 text-[#646d7e]">
                    <div className="w-10 h-10 rounded-2xl bg-[#efebfd] text-[#6b5ce7] flex items-center justify-center mx-auto">
                      <Brain className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div className="font-bold text-[#11141c] text-xs">
                      Belum ada catatan memori permanen
                    </div>
                    <p className="text-[11px] max-w-xs mx-auto leading-relaxed">
                      Tambahkan pengecualian AP (misal: <i>&ldquo;APM-MR-SW memang khusus Meeting Room Lt3&rdquo;</i>) atau aturan standar supaya AI langsung paham di setiap audit.
                    </p>
                  </div>
                ) : (
                  memories.map((m) => {
                    const catMeta =
                      m.category === 'exception'
                        ? { lbl: 'Pengecualian', cls: 'bg-[#fef5e6] text-[#b46808]' }
                        : m.category === 'rule'
                        ? { lbl: 'Aturan', cls: 'bg-[#e8f2fe] text-[#2574db]' }
                        : m.category === 'preference'
                        ? { lbl: 'Preferensi', cls: 'bg-[#efebfd] text-[#5544d4]' }
                        : { lbl: 'Catatan', cls: 'bg-[#eef1f6] text-[#475166]' };
                    return (
                      <div
                        key={m.id}
                        className="p-3 rounded-2xl bg-[#f7f8fb] border border-[#e6eaf2] flex items-start justify-between gap-2.5"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className={`px-2 py-0.5 rounded-full text-[9.5px] font-bold ${catMeta.cls}`}>
                              {catMeta.lbl}
                            </span>
                            <span className="text-[10px] font-mono text-[#8b95a7]">
                              {m.source === 'ai' ? 'Otomatis AI' : m.source === 'user' ? 'Dari Chat' : 'Manual'}
                              {m.updated_at_str ? ` · ${m.updated_at_str}` : ''}
                            </span>
                          </div>
                          <p className="text-xs text-[#11141c] leading-relaxed break-words">
                            {m.content}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteMemory(m.id)}
                          title="Hapus memori ini"
                          className="w-7 h-7 rounded-full hover:bg-[#fdecef] text-[#8b95a7] hover:text-[#c22548] flex items-center justify-center transition-colors cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          ) : !audit?.scanned ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-[#eef1f6] text-[#475166] flex items-center justify-center">
                <Radio className="w-6 h-6" aria-hidden="true" />
              </div>
              <div className="text-sm font-extrabold text-[#11141c]">
                Belum Ada Data Scan
              </div>
              <p className="text-xs text-[#646d7e] max-w-xs leading-relaxed">
                Klik <b>Scan Semua AP</b> untuk memeriksa seluruh SSID, status password, hash sandi, VLAN, dan kondisi radio dari setiap AP.
              </p>
              <button
                type="button"
                onClick={handleScanAll}
                disabled={scanning}
                className="my-pill-dark px-4 py-2 text-xs inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${scanning ? 'animate-spin' : ''}`} />
                <span>{scanning ? 'Memindai...' : 'Scan Semua AP Sekarang'}</span>
              </button>
            </div>
          ) : rightTab === 'ssids' ? (
            <div className="flex-1 overflow-y-auto p-4 space-y-2.5 text-xs">
              {audit.ssid_baselines.length === 0 ? (
                <div className="py-12 text-center text-[#646d7e]">
                  Tidak ada SSID terdeteksi di AP yang online.
                </div>
              ) : (
                audit.ssid_baselines.map((b) => {
                  const hasMismatch = b.expected_password_set && b.password_hash_variants.length > 1;
                  const hasOpenHole = b.expected_password_set && b.open_ifaces > 0;
                  return (
                    <div
                      key={b.ssid}
                      className="p-3.5 rounded-2xl bg-[#f7f8fb] border border-[#e6eaf2] space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-extrabold text-[#11141c] text-[13px] truncate">
                              {b.ssid}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[9.5px] font-bold ${
                                b.is_standard
                                  ? 'bg-[#e8f2fe] text-[#2574db]'
                                  : 'bg-[#eef1f6] text-[#646d7e]'
                              }`}
                            >
                              {b.is_standard ? 'Standar' : 'Non-Standar'}
                            </span>
                          </div>
                          <div className="text-[11px] text-[#646d7e] font-mono mt-0.5">
                            Aktif di <b className="text-[#11141c]">{b.ap_count}/{summary?.online_aps}</b> AP
                            {' · '}2.4G: {b.band_2g_ap_count} · 5G: {b.band_5g_ap_count} · {b.majority_vlan}
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={sending}
                          onClick={() =>
                            handleSendChat(
                              `Cek detail SSID "${b.ssid}": AP mana yang belum punya SSID ini, belum ada password, atau password/VLAN-nya berbeda?`
                            )
                          }
                          className="px-2.5 py-1 rounded-full bg-white hover:bg-[#edf2fa] border border-[#dfe4ef] text-[10.5px] font-bold text-[#333c4d] cursor-pointer shrink-0"
                        >
                          Tanya AI
                        </button>
                      </div>

                      {/* Password & Missing Badges */}
                      <div className="flex flex-wrap gap-1.5 text-[10.5px] font-mono">
                        {b.expected_password_set ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#e6f7f1] text-[#0b805f] font-bold">
                            <Lock className="w-3 h-3" aria-hidden="true" />
                            Sandi Terset · Mayoritas #{b.majority_password_hash}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#eef1f6] text-[#475166] font-bold">
                            <Unlock className="w-3 h-3" aria-hidden="true" />
                            Open / Tanpa Sandi
                          </span>
                        )}

                        {b.missing_ap_count > 0 && (
                          <span className="px-2.5 py-0.5 rounded-full bg-[#fdecef] text-[#c22548] font-bold">
                            Kurang di {b.missing_ap_count} AP
                          </span>
                        )}

                        {hasOpenHole && (
                          <span className="px-2.5 py-0.5 rounded-full bg-[#fdecef] text-[#c22548] font-bold">
                            {b.open_ifaces} radio belum ber-password!
                          </span>
                        )}

                        {hasMismatch && (
                          <span className="px-2.5 py-0.5 rounded-full bg-[#fef5e6] text-[#b46808] font-bold">
                            {b.password_hash_variants.length} variasi sandi berbeda
                          </span>
                        )}
                      </div>

                      {hasMismatch && (
                        <div className="text-[10.5px] text-[#646d7e] bg-white rounded-xl p-2 border border-[#ebeff5] space-y-0.5 font-mono">
                          {b.password_hash_variants.map((v) => (
                            <div key={v.hash} className="truncate">
                              <b className="text-[#11141c]">#{v.hash}</b> ({v.ap_count} AP):{' '}
                              {v.sample_aps.join(', ')}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          ) : (
            <div className="flex-1 flex flex-col overflow-hidden">
              {/* Filter & Search Toolbar */}
              <div className="px-4 py-2.5 border-b border-[#ebeff5] space-y-2 shrink-0 bg-[#f7f8fb]">
                <div className="relative">
                  <Search
                    className="w-3.5 h-3.5 text-[#8b95a7] absolute left-3 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={apSearch}
                    onChange={(e) => setApSearch(e.target.value)}
                    placeholder="Cari nama AP, IP, atau SSID..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-full bg-white border border-[#dfe4ef] text-xs font-mono text-[#11141c] placeholder:font-sans focus:border-[#4a5568] focus:outline-none"
                  />
                </div>
                <div className="flex flex-wrap gap-1 text-[10.5px] font-bold">
                  {(
                    [
                      ['issues', `Bermasalah (${summary?.aps_with_issues ?? 0})`],
                      ['ssid_pwd', 'SSID/Sandi'],
                      ['radio_vlan', 'Radio/VLAN'],
                      ['offline', `Offline (${summary?.offline_aps ?? 0})`],
                      ['clean', `Lengkap (${summary?.clean_aps ?? 0})`],
                      ['all', 'Semua'],
                    ] as Array<[ApListFilter, string]>
                  ).map(([k, lbl]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setApFilter(k)}
                      className={`px-2.5 py-1 rounded-full transition-colors cursor-pointer ${
                        apFilter === k
                          ? 'bg-[#1b202c] text-white'
                          : 'bg-white border border-[#e3e7f0] text-[#475166] hover:text-[#11141c]'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              {/* Filtered AP Cards */}
              <div className="flex-1 overflow-y-auto p-3.5 space-y-2 text-xs">
                {filteredDevices.length === 0 ? (
                  <div className="py-12 text-center text-[#646d7e]">
                    Tidak ada AP yang cocok dengan filter ini.
                  </div>
                ) : (
                  filteredDevices.map((ap) => {
                    const expanded = expandedApId === ap.device_id;
                    const sevBadge = !ap.online
                      ? { txt: 'Offline', cls: 'bg-[#fdecef] text-[#c22548]' }
                      : ap.critical_count > 0
                      ? { txt: `${ap.critical_count} Kritis`, cls: 'bg-[#fdecef] text-[#c22548]' }
                      : ap.warning_count > 0
                      ? { txt: `${ap.warning_count} Peringatan`, cls: 'bg-[#fef5e6] text-[#b46808]' }
                      : { txt: 'Lengkap', cls: 'bg-[#e6f7f1] text-[#0b805f]' };

                    return (
                      <div
                        key={ap.device_id}
                        className="rounded-2xl bg-[#f7f8fb] border border-[#e6eaf2] overflow-hidden"
                      >
                        <button
                          type="button"
                          onClick={() => setExpandedApId(expanded ? null : ap.device_id)}
                          className="w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-2 hover:bg-[#eff2f8] transition-colors cursor-pointer"
                        >
                          <div className="min-w-0">
                            <div className="font-extrabold text-[#11141c] truncate">
                              {ap.device_name}
                            </div>
                            <div className="text-[10.5px] font-mono text-[#646d7e] truncate">
                              {ap.host}
                              {ap.board ? ` · ${ap.board}` : ''}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${sevBadge.cls}`}>
                              {sevBadge.txt}
                            </span>
                            <ChevronDown
                              className={`w-3.5 h-3.5 text-[#8b95a7] transition-transform ${
                                expanded ? 'rotate-180' : ''
                              }`}
                            />
                          </div>
                        </button>

                        {/* Compact issue preview even when collapsed */}
                        {!expanded && ap.issues.filter((i) => i.severity !== 'info').length > 0 && (
                          <div className="px-3.5 pb-2.5 text-[10.5px] text-[#475166] truncate">
                            • {ap.issues.find((i) => i.severity !== 'info')?.message}
                          </div>
                        )}

                        {expanded && (
                          <div className="px-3.5 pb-3 pt-2 bg-white border-t border-[#ebeff5] space-y-2.5">
                            {ap.online && ap.wireless.length > 0 && (
                              <div className="space-y-1">
                                <div className="text-[10px] font-bold uppercase tracking-wider text-[#8b95a7]">
                                  Radio &amp; SSID
                                </div>
                                {ap.wireless.map((w) => (
                                  <div
                                    key={w.name}
                                    className="px-2.5 py-1.5 rounded-xl bg-[#f7f8fb] flex items-center justify-between gap-2 text-[10.5px] font-mono"
                                  >
                                    <div className="min-w-0 truncate">
                                      <span className="font-bold text-[#11141c]">
                                        {w.ssid || '(kosong)'}
                                      </span>{' '}
                                      <span className="text-[#646d7e]">
                                        ({w.name} · {w.band} · {w.vlan_label})
                                      </span>
                                      {w.disabled && (
                                        <span className="ml-1 text-[#c22548] font-bold">[OFF]</span>
                                      )}
                                    </div>
                                    <span
                                      className={`shrink-0 px-2 py-0.5 rounded-full text-[9.5px] font-bold ${
                                        w.password_set
                                          ? 'bg-[#e6f7f1] text-[#0b805f]'
                                          : 'bg-[#eef1f6] text-[#475166]'
                                      }`}
                                    >
                                      {w.password_set ? `#${w.password_hash}` : 'Open'}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            )}

                            {ap.issues.length > 0 && (
                              <div className="space-y-1">
                                <div className="text-[10px] font-bold uppercase tracking-wider text-[#8b95a7]">
                                  Temuan
                                </div>
                                {ap.issues.map((iss, idx) => (
                                  <div
                                    key={idx}
                                    className={`text-[11px] px-2.5 py-1.5 rounded-xl ${
                                      iss.severity === 'critical'
                                        ? 'bg-[#fdecef] text-[#9b1c38]'
                                        : iss.severity === 'warning'
                                        ? 'bg-[#fef5e6] text-[#945305]'
                                        : 'bg-[#f2f4f8] text-[#475166]'
                                    }`}
                                  >
                                    {iss.message}
                                  </div>
                                ))}
                              </div>
                            )}

                            <div className="flex items-center gap-2 pt-1">
                              <button
                                type="button"
                                disabled={sending}
                                onClick={() =>
                                  handleSendChat(
                                    `Jelaskan kekurangan settingan pada AP ${ap.device_name} (${ap.host}) dan langkah perbaikannya.`
                                  )
                                }
                                className="flex-1 px-3 py-1.5 rounded-full bg-[#efebfd] hover:bg-[#e2dbfc] text-[#5544d4] text-[11px] font-bold transition-colors cursor-pointer"
                              >
                                Tanya AI soal AP ini
                              </button>
                              <button
                                type="button"
                                onClick={() => onSelectDevice(ap.device_id)}
                                className="px-3 py-1.5 rounded-full bg-[#f2f4f8] hover:bg-[#e6eaf2] text-[#333c4d] text-[11px] font-bold inline-flex items-center gap-1 transition-colors cursor-pointer"
                              >
                                <span>Buka AP</span>
                                <ExternalLink className="w-3 h-3" aria-hidden="true" />
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
