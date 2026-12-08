import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { formatDate } from '../utils/formatters.ts';
import { downloadWithAuth } from '../utils/authenticatedDownload.ts';

interface TeamsViewProps {
  persona?: string;
}

interface PersonaInfo {
  name: string;
  email: string;
  role: string;
  initial: string;
  department: string;
  location: string;
}

const PERSONAS_MAP: Record<string, PersonaInfo> = {
  'director@asperion.in': {
    name: 'Director Varadi Vijay',
    email: 'director@asperion.in',
    role: 'Director & Founder',
    initial: 'V',
    department: 'Executive Management',
    location: 'Bangalore HQ',
  },
  'finance@asperion.in': {
    name: 'Priya Raman',
    email: 'finance@asperion.in',
    role: 'Finance & Tax Head',
    initial: 'P',
    department: 'Finance & Accounts',
    location: 'Bangalore HQ',
  },
  'hr@asperion.in': {
    name: 'Ananya Deshmukh',
    email: 'hr@asperion.in',
    role: 'People & HR Lead',
    initial: 'A',
    department: 'Human Resources',
    location: 'Bangalore HQ',
  },
  'delivery@asperion.in': {
    name: 'Karthik Iyer',
    email: 'delivery@asperion.in',
    role: 'PMO Delivery Lead',
    initial: 'K',
    department: 'Project Management Office',
    location: 'Bangalore HQ',
  },
  'soc@asperion.in': {
    name: 'Vikramaditya Rao',
    email: 'soc@asperion.in',
    role: 'CISO / SecOps Sentinel',
    initial: 'V',
    department: 'Cybersecurity SOC',
    location: 'Bangalore HQ',
  },
  'employee@asperion.in': {
    name: 'Arjun Sharma',
    email: 'employee@asperion.in',
    role: 'Senior Full-Stack Engineer',
    initial: 'A',
    department: 'Engineering & DevSecOps',
    location: 'Bangalore HQ',
  },
  'client@zenith.com': {
    name: 'David Vance',
    email: 'client@zenith.com',
    role: 'Client Delivery Partner',
    initial: 'D',
    department: 'Zenith Global Enterprise',
    location: 'Remote / Client',
  },
  'vendor@nexuscables.in': {
    name: 'Rajesh Gupta',
    email: 'vendor@nexuscables.in',
    role: 'Hardware Vendor Lead',
    initial: 'R',
    department: 'Nexus Micro Systems',
    location: 'Remote / Vendor',
  },
};

export const TeamsView: React.FC<TeamsViewProps> = ({ persona = 'director@asperion.in' }) => {
  const currentUser: PersonaInfo = PERSONAS_MAP[persona] || PERSONAS_MAP['director@asperion.in'];

  const [channels, setChannels] = useState<any[]>([]);
  const [activeChannel, setActiveChannel] = useState<any | null>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [presence, setPresence] = useState<any[]>([]);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [overview, setOverview] = useState({
    total_channels: 0,
    online_count: 0,
    total_messages: 0,
    active_huddles_count: 0,
  });

  const [messageInput, setMessageInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [systemDocuments, setSystemDocuments] = useState<
    { embed_type: string; embed_id: number; title: string; url: string }[]
  >([]);
  const [selectedAttachment, setSelectedAttachment] = useState<{
    embed_type: string;
    embed_id: number;
    title: string;
    url: string;
  } | null>(null);
  const [myPresence, setMyPresence] = useState('ONLINE');
  const [isSending, setIsSending] = useState(false);
  const [isCreatingChannel, setIsCreatingChannel] = useState(false);

  // Modals
  const [isHuddleModalOpen, setIsHuddleModalOpen] = useState(false);
  const [activeHuddle, setActiveHuddle] = useState<any | null>(null);
  const [isNewChannelModalOpen, setIsNewChannelModalOpen] = useState(false);
  const [isHuddleMicActive, setIsHuddleMicActive] = useState(true);
  const [isHuddleCamActive, setIsHuddleCamActive] = useState(true);
  const [isHuddleScreenSharing, setIsHuddleScreenSharing] = useState(false);

  const [newChannelForm, setNewChannelForm] = useState({
    name: '',
    display_name: '',
    channel_type: 'PUBLIC',
    description: '',
    topic: '',
  });

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  // Fetch initial Channels, Overview & Presence
  const fetchOverviewAndChannels = async () => {
    try {
      const [ovRes, chRes, prRes, docRes] = await Promise.all([
        axios.get('/api/v1/communications/overview').catch(() => null),
        axios.get('/api/v1/communications/channels').catch(() => null),
        axios.get('/api/v1/communications/presence').catch(() => null),
        axios.get('/api/v1/communications/documents').catch(() => null),
      ]);

      if (ovRes?.data) setOverview(ovRes.data);
      if (prRes?.data && Array.isArray(prRes.data)) setPresence(prRes.data);
      if (docRes?.data && Array.isArray(docRes.data)) setSystemDocuments(docRes.data);

      if (chRes?.data && Array.isArray(chRes.data) && chRes.data.length > 0) {
        setChannels(chRes.data);
        if (!activeChannel) {
          // Default to announcements, general, or first channel
          const defaultCh =
            chRes.data.find((c: any) => c.slug === 'announcements') ||
            chRes.data.find((c: any) => c.slug === 'general') ||
            chRes.data[0];
          setActiveChannel(defaultCh);
        }
      }
    } catch (e) {
      console.error('Failed to load Teams data:', e);
    }
  };

  // Fetch messages for active channel
  const fetchMessages = async (channelId: number, autoScroll = false) => {
    try {
      const res = await axios.get(`/api/v1/communications/channels/${channelId}/messages`);
      if (res?.data && Array.isArray(res.data)) {
        setMessages(res.data);
        if (autoScroll) {
          axios.post(`/api/v1/communications/channels/${channelId}/read`).catch(() => {});
          setChannels((prev) => prev.map((c) => (c.id === channelId ? { ...c, unread_count: 0 } : c)));
          setTimeout(() => {
            messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
          }, 100);
        }
      }
    } catch (e) {
      console.error('Failed to fetch messages:', e);
    }
  };

  useEffect(() => {
    fetchOverviewAndChannels();
  }, []);

  useEffect(() => {
    if (activeChannel?.id) {
      fetchMessages(activeChannel.id, true);
    }
  }, [activeChannel?.id]);

  // Periodic polling for incoming messages & presence updates
  useEffect(() => {
    const interval = setInterval(() => {
      if (activeChannel?.id) {
        fetchMessages(activeChannel.id, false);
      }
      axios
        .get('/api/v1/communications/overview')
        .then((r) => {
          if (r?.data) setOverview(r.data);
        })
        .catch(() => {});
    }, 4000);
    return () => clearInterval(interval);
  }, [activeChannel?.id]);

  // Handle Presence change
  const handlePresenceChange = async (newStatus: string) => {
    setMyPresence(newStatus);
    try {
      await axios.patch(`/api/v1/communications/presence?user_email=${encodeURIComponent(currentUser.email)}`, {
        status: newStatus,
        status_message: newStatus === 'ONLINE' ? 'Available' : newStatus === 'IN_MEETING' ? 'In Strategic Meeting' : 'Do Not Disturb',
        location_tag: currentUser.location,
      });
      // Refresh presence
      const prRes = await axios.get('/api/v1/communications/presence').catch(() => null);
      if (prRes?.data) setPresence(prRes.data);
    } catch (e) {
      console.error('Error updating presence:', e);
    }
  };

  // Helper: Text snippet formatting
  const insertSnippet = (type: 'bold' | 'italic' | 'code') => {
    if (type === 'bold') setMessageInput((prev) => `${prev} **bold text** `);
    else if (type === 'italic') setMessageInput((prev) => `${prev} *italic text* `);
    else if (type === 'code') setMessageInput((prev) => `${prev} \`code_snippet()\` `);
  };

  // Helper: Select Embed Document
  const handleSelectEmbed = (val: string) => {
    if (!val) {
      setSelectedAttachment(null);
      return;
    }
    const [etype, idStr] = val.split(':');
    const eid = Number(idStr);
    const found = systemDocuments.find((d) => d.embed_type === etype && d.embed_id === eid);
    if (found) {
      setSelectedAttachment(found);
      setErrorBanner(null);
    }
  };

  // Send Message Handler
  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const content = messageInput.trim();
    if (!content && !selectedAttachment) {
      setErrorBanner('Cannot send an empty message without a document attachment.');
      return;
    }
    if (!activeChannel?.id || isSending) return;

    setErrorBanner(null);
    setIsSending(true);

    const payload = {
      content: content,
      message_type: selectedAttachment ? 'DOCUMENT_EMBED' : 'TEXT',
      embed_type: selectedAttachment?.embed_type || null,
      embed_id: selectedAttachment?.embed_id || null,
      embed_title: selectedAttachment?.title || null,
      embed_url: selectedAttachment?.url || null,
      sender_name: currentUser.name,
      sender_email: currentUser.email,
      sender_role: currentUser.role,
    };

    try {
      const res = await axios.post(`/api/v1/communications/channels/${activeChannel.id}/messages`, payload);
      if (res?.data) {
        setMessages((prev) => (prev.some((m) => m.id === res.data.id) ? prev : [...prev, res.data]));
        setMessageInput('');
        setSelectedAttachment(null);

        // Backend already creates Sentinel bot reply for '/' or '@sentinel'; refresh messages to display it
        if (content.startsWith('/') || content.toLowerCase().includes('@sentinel')) {
          await fetchMessages(activeChannel.id, true);
        }

        setTimeout(() => {
          messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
        }, 100);

        // Update overview count
        setOverview((prev) => ({ ...prev, total_messages: prev.total_messages + 1 }));
      }
    } catch (err: any) {
      const detail = err.response?.data?.detail;
      const status = err.response?.status;
      setErrorBanner(
        detail
          ? `Failed to send message: ${detail}`
          : status === 500
          ? 'Failed to send message: Backend server unavailable or internal error (HTTP 500). Please ensure the FastAPI server is running and retry.'
          : `Failed to send message: ${err.message}`
      );
    } finally {
      setIsSending(false);
    }
  };

  // Toggle Message Reaction
  const handleToggleReaction = async (messageId: number, emoji: string) => {
    try {
      const res = await axios.post(`/api/v1/communications/messages/${messageId}/reactions`, {
        emoji: emoji,
        user_name: currentUser.name,
      });
      if (res?.data) {
        setMessages((prev) => prev.map((m) => (m.id === messageId ? res.data : m)));
      }
    } catch (e) {
      console.error('Error toggling reaction:', e);
    }
  };

  // Start & Control Live Virtual Huddle
  const handleStartHuddle = async () => {
    setIsHuddleModalOpen(true);
    if (!activeChannel?.id) return;
    try {
      const res = await axios.post('/api/v1/communications/huddle/start', {
        channel_id: activeChannel.id,
        huddle_title: `${activeChannel.display_name || activeChannel.slug} Live Sync`,
        started_by_name: currentUser.name,
      });
      if (res?.data) {
        setActiveHuddle(res.data);
        fetchMessages(activeChannel.id, true);
        axios.get('/api/v1/communications/overview').then((r) => r?.data && setOverview(r.data)).catch(() => {});
      }
    } catch {
      // keep modal open even if huddle start fails
    }
  };

  const handleHuddleAction = async (action: 'MUTE' | 'UNMUTE' | 'SHARE_SCREEN' | 'STOP_SCREEN' | 'LEAVE') => {
    if (action === 'LEAVE') {
      setIsHuddleModalOpen(false);
    }
    if (!activeHuddle?.id) return;
    try {
      const res = await axios.post(`/api/v1/communications/huddle/${activeHuddle.id}/action`, {
        action,
        participant_name: currentUser.name,
      });
      if (res?.data) setActiveHuddle(res.data);
      if (action === 'LEAVE') {
        setActiveHuddle(null);
        axios.get('/api/v1/communications/overview').then((r) => r?.data && setOverview(r.data)).catch(() => {});
      }
    } catch {
      // ignore
    }
  };

  // Toggle Message Pin
  const handleTogglePin = async (messageId: number) => {
    try {
      const res = await axios.patch(`/api/v1/communications/messages/${messageId}/pin`);
      if (res?.data) {
        setMessages((prev) => prev.map((m) => (m.id === messageId ? res.data : m)));
      }
    } catch (e) {
      console.error('Error toggling pin:', e);
    }
  };

  // Edit Message
  const handleEditMessage = async (messageId: number, currentContent: string) => {
    const updated = window.prompt('Edit message:', currentContent);
    if (updated === null || !updated.trim() || updated.trim() === currentContent) return;
    try {
      const res = await axios.patch(`/api/v1/communications/messages/${messageId}`, { content: updated.trim() });
      if (res?.data) {
        setMessages((prev) => prev.map((m) => (m.id === messageId ? res.data : m)));
      }
    } catch (err: any) {
      setErrorBanner('Failed to edit message: ' + (err.response?.data?.detail || err.message));
    }
  };

  // Delete Message
  const handleDeleteMessage = async (messageId: number) => {
    try {
      await axios.delete(`/api/v1/communications/messages/${messageId}`);
      setMessages((prev) =>
        prev.map((m) => (m.id === messageId ? { ...m, is_deleted: true, content: '[Message deleted]' } : m))
      );
    } catch (err: any) {
      setErrorBanner('Failed to delete message: ' + (err.response?.data?.detail || err.message));
    }
  };

  // Upload File Attachment
  const handleUploadAttachment = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeChannel?.id) return;
    const formData = new FormData();
    formData.append('file', file);
    try {
      await axios.post(`/api/v1/communications/channels/${activeChannel.id}/attachments`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      await fetchMessages(activeChannel.id, true);
    } catch (err: any) {
      setErrorBanner('File upload failed: ' + (err.response?.data?.detail || err.message));
    } finally {
      e.target.value = '';
    }
  };

  // Create Channel
  const handleCreateChannel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newChannelForm.name.trim() || isCreatingChannel) return;

    setIsCreatingChannel(true);
    try {
      const res = await axios.post('/api/v1/communications/channels', {
        name: newChannelForm.name,
        display_name: newChannelForm.display_name || newChannelForm.name,
        channel_type: newChannelForm.channel_type,
        description: newChannelForm.description,
        topic: newChannelForm.topic || newChannelForm.description,
        created_by_name: currentUser.name,
      });
      if (res?.data) {
        setChannels((prev) => [...prev, res.data]);
        setActiveChannel(res.data);
        setIsNewChannelModalOpen(false);
        setNewChannelForm({ name: '', display_name: '', channel_type: 'PUBLIC', description: '', topic: '' });
      }
    } catch (err: any) {
      setErrorBanner('Failed to create channel: ' + (err.response?.data?.detail || err.message));
    } finally {
      setIsCreatingChannel(false);
    }
  };

  // Filter channels
  const filteredChannels = channels.filter((c) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return c.slug.toLowerCase().includes(q) || c.display_name.toLowerCase().includes(q) || (c.description && c.description.toLowerCase().includes(q));
  });

  const departmentChannels = filteredChannels.filter((c) => c.channel_type !== 'DIRECT_MESSAGE');
  const directMessages = filteredChannels.filter((c) => c.channel_type === 'DIRECT_MESSAGE');

  return (
    <div className="w-full">
      <section id="view-teams" className="module-view space-y-5">
        {errorBanner && (
          <div className="px-4 py-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium flex items-center justify-between shadow-sm">
            <span>{errorBanner}</span>
            <button onClick={() => setErrorBanner(null)} className="ml-4 font-bold opacity-70 hover:opacity-100">
              <i className="fa-solid fa-xmark"></i>
            </button>
          </div>
        )}
        {/* Balanced Two-Column Enterprise Communications Header */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 bg-slate-900 p-5 sm:p-6 rounded-2xl border border-slate-800 text-white shadow-md">
          {/* Main Content Area */}
          <div className="lg:col-span-8 flex flex-col justify-between gap-4">
            <div className="flex items-start sm:items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-slate-950 border border-cyan-500/30 p-1.5 flex items-center justify-center shrink-0 shadow-sm">
                <img src="/static/img/logo.png" alt="Asperion Brand" className="w-full h-full object-contain" />
              </div>
              <div className="min-w-0">
                <h2 className="text-lg sm:text-2xl font-bold text-white tracking-tight">
                  Asperion Teams &amp; Enterprise Communications Hub
                </h2>
                <p className="text-xs sm:text-sm text-slate-300 mt-1 leading-relaxed">
                  Unified workspace collaboration: Departmental channels, 1:1 direct messaging, live virtual conference huddles, interactive document embedding &amp; autonomous Sentinel AI Bot.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-slate-950 text-indigo-300 border border-indigo-500/30">
                ISO 27001 AUDIT READY
              </span>
              <span className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-slate-950 text-cyan-300 border border-cyan-500/30">
                SENTINEL AI BOT ACTIVE
              </span>
              <span className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-slate-950 text-emerald-300 border border-emerald-500/30">
                VIRTUAL HUDDLES &amp; SCREENSHARE
              </span>
              <span className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-slate-950 text-purple-300 border border-purple-500/30">
                DOCUMENT EMBEDS
              </span>
            </div>
          </div>

          {/* Right-Side Information & Controls Panel */}
          <div className="lg:col-span-4 bg-slate-950/80 rounded-xl border border-slate-800 p-4 flex flex-col justify-between gap-3.5">
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-800/80">
              <div className="flex items-center gap-2 text-xs text-slate-300">
                <span
                  className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                    myPresence === 'ONLINE'
                      ? 'bg-emerald-400 animate-pulse'
                      : myPresence === 'IN_MEETING'
                      ? 'bg-amber-400'
                      : myPresence === 'FOCUS_DND'
                      ? 'bg-rose-400'
                      : 'bg-slate-400'
                  }`}
                ></span>
                <span className="font-semibold text-slate-200">My Status:</span>
              </div>
              <select
                id="teams-my-presence-select"
                value={myPresence}
                onChange={(e) => handlePresenceChange(e.target.value)}
                className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1 text-xs text-emerald-400 font-semibold focus:outline-none focus:ring-1 focus:ring-cyan-500"
              >
                <option value="ONLINE">🟢 Available (HQ)</option>
                <option value="IN_MEETING">🟡 In Meeting</option>
                <option value="FOCUS_DND">🔴 Focus Mode (DND)</option>
                <option value="AWAY">⚪ Away</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                onClick={handleStartHuddle}
                className="w-full px-3 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs rounded-lg transition shadow-sm flex items-center justify-center gap-1.5"
              >
                <i className="fa-solid fa-headset"></i> Instant Huddle
              </button>
              <button
                onClick={() => setIsNewChannelModalOpen(true)}
                className="w-full px-3 py-2 bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs rounded-lg transition shadow-sm flex items-center justify-center gap-1.5"
              >
                <i className="fa-solid fa-plus-circle"></i> New Channel
              </button>
            </div>
          </div>
        </div>

        {/* 4 KPI Metrics Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between text-slate-400 mb-1">
              <span className="text-[10px] font-bold uppercase tracking-wider">Active Channels</span>
              <i className="fa-solid fa-hashtag text-indigo-500"></i>
            </div>
            <div id="teams-stat-channels" className="text-xl font-black text-slate-900 mt-1">
              {overview.total_channels || channels.length} Channels
            </div>
            <div className="text-[10px] text-slate-500 mt-0.5">Public, DMs &amp; War Rooms</div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between text-slate-400 mb-1">
              <span className="text-[10px] font-bold uppercase tracking-wider">Team Presence</span>
              <i className="fa-solid fa-users text-emerald-500"></i>
            </div>
            <div id="teams-stat-online" className="text-xl font-black text-emerald-600 mt-1">
              {overview.online_count || 6} Online
            </div>
            <div className="text-[10px] text-emerald-600 font-semibold mt-0.5">Verified Active Roster</div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between text-slate-400 mb-1">
              <span className="text-[10px] font-bold uppercase tracking-wider">Messages Dispatched</span>
              <i className="fa-solid fa-comments text-blue-500"></i>
            </div>
            <div id="teams-stat-messages" className="text-xl font-black text-slate-900 mt-1">
              {overview.total_messages || messages.length} Messages
            </div>
            <div className="text-[10px] text-slate-500 mt-0.5">Today across all threads</div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between text-slate-400 mb-1">
              <span className="text-[10px] font-bold uppercase tracking-wider">Virtual Huddles &amp; War Rooms</span>
              <i className="fa-solid fa-tower-broadcast text-purple-500"></i>
            </div>
            <div id="teams-stat-huddles" className="text-xl font-black text-purple-700 mt-1">
              {overview.active_huddles_count || 1} Huddle Active
            </div>
            <div className="text-[10px] text-purple-600 font-semibold mt-0.5">Live Audio &amp; Screen Share</div>
          </div>
        </div>

        {/* Main Teams Two-Column Layout */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col md:flex-row h-[720px]">
          {/* Left Sidebar Rail: Channels, DMs, War Rooms & Roster */}
          <div className="w-full md:w-80 bg-slate-900 text-slate-300 flex flex-col border-r border-slate-800 shrink-0">
            {/* Search & Fast Filters */}
            <div className="p-3.5 border-b border-slate-800">
              <div className="relative">
                <i className="fa-solid fa-magnifying-glass absolute left-3 top-2.5 text-slate-500 text-xs"></i>
                <input
                  id="teams-search-channels"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  type="text"
                  placeholder="Jump to channel or person..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-8 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            {/* Scrollable Channels & DMs List */}
            <div className="flex-1 overflow-y-auto p-3 space-y-4 text-xs">
              {/* Section: Departmental Channels */}
              <div>
                <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400 px-2 mb-1.5">
                  <span className="flex items-center gap-1.5">
                    <i className="fa-solid fa-layer-group text-indigo-400"></i> Channels ({departmentChannels.length})
                  </span>
                  <button onClick={() => setIsNewChannelModalOpen(true)} className="hover:text-white transition p-0.5" title="Add Channel">
                    <i className="fa-solid fa-plus"></i>
                  </button>
                </div>
                <div id="teams-channels-list" className="space-y-0.5">
                  {departmentChannels.map((ch) => {
                    const isActive = activeChannel?.id === ch.id;
                    const isWarRoom = ch.channel_type === 'WAR_ROOM';
                    return (
                      <button
                        key={ch.id}
                        onClick={() => setActiveChannel(ch)}
                        className={`w-full text-left px-2.5 py-2 rounded-lg flex items-center justify-between gap-2 transition ${
                          isActive
                            ? 'bg-indigo-600 text-white font-bold shadow-sm'
                            : 'hover:bg-slate-800/80 text-slate-300'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className={`text-xs ${isActive ? 'text-white' : isWarRoom ? 'text-rose-400' : 'text-slate-400'}`}>
                            {isWarRoom ? <i className="fa-solid fa-shield-virus"></i> : '#'}
                          </span>
                          <span className="truncate">{ch.slug}</span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {isWarRoom && (
                            <span className="px-1.5 py-0.5 rounded text-[8px] font-bold bg-rose-500/20 text-rose-300 border border-rose-500/30">
                              WAR ROOM
                            </span>
                          )}
                          {ch.is_pinned && (
                            <i className="fa-solid fa-thumbtack text-[10px] text-amber-400"></i>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Section: Direct Messages */}
              {directMessages.length > 0 && (
                <div>
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400 px-2 mb-1.5">
                    <span className="flex items-center gap-1.5">
                      <i className="fa-solid fa-user-group text-emerald-400"></i> Direct Messages
                    </span>
                  </div>
                  <div id="teams-dms-list" className="space-y-0.5">
                    {directMessages.map((dm) => {
                      const isActive = activeChannel?.id === dm.id;
                      return (
                        <button
                          key={dm.id}
                          onClick={() => setActiveChannel(dm)}
                          className={`w-full text-left px-2.5 py-2 rounded-lg flex items-center gap-2 transition ${
                            isActive ? 'bg-indigo-600 text-white font-bold' : 'hover:bg-slate-800/80 text-slate-300'
                          }`}
                        >
                          <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0"></span>
                          <span className="truncate">{dm.display_name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Section: Team Live Presence */}
              <div className="pt-2 border-t border-slate-800">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-2 mb-2">
                  <i className="fa-solid fa-satellite-dish text-cyan-400 mr-1"></i> Live Team Presence ({presence.length || 6})
                </div>
                <div id="teams-presence-roster" className="space-y-1.5 px-1">
                  {presence.map((p) => {
                    const statusDot =
                      p.status === 'ONLINE'
                        ? 'bg-emerald-400'
                        : p.status === 'IN_MEETING'
                        ? 'bg-amber-400'
                        : p.status === 'FOCUS_DND'
                        ? 'bg-rose-400'
                        : 'bg-slate-500';
                    return (
                      <div key={p.id} className="flex items-center justify-between p-1.5 rounded-lg hover:bg-slate-800/60 transition text-[11px]">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className={`w-2 h-2 rounded-full ${statusDot} shrink-0`}></span>
                          <div className="truncate">
                            <span className="font-semibold text-slate-200 block truncate">{p.employee_name}</span>
                            <span className="text-[9px] text-slate-400 block truncate">{p.status_message}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* DYNAMIC User Profile Card in Left Rail based on Active User */}
            <div className="p-3 bg-slate-950/80 border-t border-slate-800 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-full bg-indigo-600 text-white font-bold flex items-center justify-center text-xs shrink-0 relative shadow">
                  {currentUser.initial}
                  <span
                    className={`w-2.5 h-2.5 rounded-full border-2 border-slate-950 absolute -bottom-0.5 -right-0.5 ${
                      myPresence === 'ONLINE' ? 'bg-emerald-400' : 'bg-amber-400'
                    }`}
                  ></span>
                </div>
                <div className="min-w-0">
                  <div className="font-bold text-white truncate text-xs">{currentUser.name}</div>
                  <div className="text-[10px] text-slate-400 truncate">
                    {currentUser.role} &bull; {currentUser.location}
                  </div>
                </div>
              </div>
              <button
                onClick={handleStartHuddle}
                className="w-7 h-7 rounded-lg bg-slate-800 hover:bg-indigo-600 text-slate-300 hover:text-white flex items-center justify-center transition"
                title="Start Virtual Huddle"
              >
                <i className="fa-solid fa-headset text-xs"></i>
              </button>
            </div>
          </div>

          {/* Right Conversation Workspace Pane */}
          <div className="flex-1 flex flex-col bg-white overflow-hidden">
            {/* Channel Header Bar */}
            <div className="p-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50/70">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  id="teams-channel-avatar-icon"
                  className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-base shrink-0 ${
                    activeChannel?.channel_type === 'WAR_ROOM'
                      ? 'bg-rose-100 text-rose-700'
                      : 'bg-indigo-100 text-indigo-700'
                  }`}
                >
                  {activeChannel?.channel_type === 'WAR_ROOM' ? <i className="fa-solid fa-shield-virus text-sm"></i> : '#'}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 id="teams-current-channel-name" className="font-bold text-slate-900 text-sm truncate">
                      #{activeChannel?.slug || 'general'} {activeChannel?.display_name ? `(${activeChannel.display_name})` : ''}
                    </h3>
                    <span
                      id="teams-current-channel-type"
                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        activeChannel?.channel_type === 'WAR_ROOM'
                          ? 'bg-rose-100 text-rose-800 border border-rose-200'
                          : 'bg-blue-100 text-blue-800'
                      }`}
                    >
                      {activeChannel?.channel_type ? activeChannel.channel_type.replace(/_/g, ' ') : 'PUBLIC'}
                    </span>
                  </div>
                  <p id="teams-current-channel-topic" className="text-xs text-slate-500 truncate">
                    {activeChannel?.topic || activeChannel?.description || 'Enterprise Workspace Channel'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleStartHuddle}
                  id="teams-btn-active-huddle"
                  className="px-3 py-1.5 bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 rounded-lg text-xs font-bold transition flex items-center gap-1.5 shadow-sm"
                >
                  <i className="fa-solid fa-headset animate-pulse text-purple-600"></i> Huddle Active (Join)
                </button>
                <button
                  onClick={() => {
                    setMessageInput('/status');
                  }}
                  className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold transition"
                  title="Ask Sentinel AI Bot"
                >
                  <i className="fa-solid fa-robot text-cyan-600 mr-1"></i> Bot
                </button>
                <button
                  onClick={() => {
                    if (activeChannel?.id) fetchMessages(activeChannel.id, true);
                  }}
                  className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold transition"
                  title="Refresh Feed"
                >
                  <i className="fa-solid fa-rotate text-xs"></i>
                </button>
              </div>
            </div>

            {/* Pinned Announcement Banner (if any) */}
            {activeChannel?.is_pinned && (
              <div id="teams-pinned-banner" className="px-4 py-2 bg-amber-50 border-b border-amber-200 flex items-center justify-between text-xs text-amber-900">
                <div className="flex items-center gap-2 truncate">
                  <i className="fa-solid fa-thumbtack text-amber-600"></i>
                  <span className="font-bold">Pinned:</span>
                  <span id="teams-pinned-text" className="truncate">
                    {activeChannel.description || activeChannel.topic}
                  </span>
                </div>
                <span className="text-[10px] font-mono text-amber-700 font-bold shrink-0 ml-2">24/7</span>
              </div>
            )}

            {/* Scrollable Message Stream */}
            <div id="teams-messages-container" className="flex-1 overflow-y-auto p-4 space-y-3.5 bg-slate-50/30">
              {messages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center p-8 text-slate-400">
                  <i className="fa-solid fa-comments text-4xl mb-3 text-slate-300"></i>
                  <h4 className="font-bold text-sm text-slate-600">No messages in this channel yet</h4>
                  <p className="text-xs text-slate-400 max-w-sm mt-1">
                    Start the conversation or ask the Sentinel AI Bot with{' '}
                    <code className="bg-slate-200 px-1 py-0.5 rounded text-[11px]">/status</code> or{' '}
                    <code className="bg-slate-200 px-1 py-0.5 rounded text-[11px]">/kpi</code>.
                  </p>
                </div>
              ) : (
                messages.map((m) => {
                  const isBot = m.message_type === 'SYSTEM_BOT';
                  const isMe = m.sender_email === currentUser.email;
                  const avatarLetter = (m.sender_name || 'U').charAt(0).toUpperCase();
                  const avatarBg = isBot ? 'bg-cyan-600' : isMe ? 'bg-indigo-600' : 'bg-slate-700';

                  const roleBadgeClass = isBot
                    ? 'bg-cyan-100 text-cyan-800 border-cyan-200'
                    : (m.sender_role || '').includes('Director')
                    ? 'bg-indigo-100 text-indigo-800 border-indigo-200'
                    : (m.sender_role || '').includes('Engineer') || (m.sender_role || '').includes('Lead')
                    ? 'bg-blue-100 text-blue-800 border-blue-200'
                    : 'bg-slate-100 text-slate-700 border-slate-200';

                  const reactions = m.reactions || {};

                  return (
                    <div
                      key={m.id}
                      className={`flex items-start gap-3 group transition p-2.5 rounded-xl hover:bg-white/90 ${
                        m.is_pinned ? 'bg-amber-50/50 border-l-2 border-amber-400 pl-3' : ''
                      }`}
                    >
                      <div className={`w-8 h-8 rounded-full ${avatarBg} text-white font-bold flex items-center justify-center text-xs shrink-0 shadow-sm`}>
                        {isBot ? <i className="fa-solid fa-robot text-xs"></i> : avatarLetter}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-slate-900 text-xs">{m.sender_name}</span>
                            <span className={`px-1.5 py-0.2 rounded text-[9px] font-semibold border ${roleBadgeClass}`}>
                              {m.sender_role}
                            </span>
                            <span className="text-[10px] text-slate-400 font-mono">{formatDate(m.created_at)}</span>
                          </div>
                          <div className="opacity-0 group-hover:opacity-100 flex items-center gap-1.5 transition">
                            <button
                              onClick={() => handleToggleReaction(m.id, '👍')}
                              className="text-slate-400 hover:text-slate-700 px-1 text-xs"
                              title="React 👍"
                            >
                              👍
                            </button>
                            <button
                              onClick={() => handleToggleReaction(m.id, '🚀')}
                              className="text-slate-400 hover:text-slate-700 px-1 text-xs"
                              title="React 🚀"
                            >
                              🚀
                            </button>
                            <button
                              onClick={() => handleToggleReaction(m.id, '❤️')}
                              className="text-slate-400 hover:text-slate-700 px-1 text-xs"
                              title="React ❤️"
                            >
                              ❤️
                            </button>
                            <button
                              onClick={() => handleTogglePin(m.id)}
                              className={`${m.is_pinned ? 'text-amber-500' : 'text-slate-400 hover:text-slate-600'} px-1`}
                              title={m.is_pinned ? 'Unpin' : 'Pin Message'}
                            >
                              <i className="fa-solid fa-thumbtack text-xs"></i>
                            </button>
                            {!m.is_deleted &&
                              (m.sender_email?.toLowerCase() === currentUser.email?.toLowerCase() ||
                                currentUser.role === 'DIRECTOR') && (
                                <>
                                  <button
                                    onClick={() => handleEditMessage(m.id, m.content)}
                                    className="text-slate-400 hover:text-indigo-600 px-1"
                                    title="Edit Message"
                                  >
                                    <i className="fa-solid fa-pen text-[11px]"></i>
                                  </button>
                                  <button
                                    onClick={() => handleDeleteMessage(m.id)}
                                    className="text-slate-400 hover:text-rose-600 px-1"
                                    title="Delete Message"
                                  >
                                    <i className="fa-solid fa-trash text-[11px]"></i>
                                  </button>
                                </>
                              )}
                          </div>
                        </div>

                        {/* Content text */}
                        <div className="text-xs text-slate-800 mt-1 leading-relaxed whitespace-pre-line">
                          {m.content}
                          {m.is_edited && !m.is_deleted && (
                            <span className="ml-1.5 text-[10px] text-slate-400 italic">(edited)</span>
                          )}
                        </div>

                        {/* Embed document card */}
                        {m.embed_type && m.embed_title && (
                          <div className="mt-2 p-3 bg-white rounded-xl border border-indigo-200 shadow-sm flex items-center justify-between gap-3 max-w-lg">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <i
                                className={`fa-solid text-lg shrink-0 ${
                                  m.embed_type === 'OFFER_LETTER'
                                    ? 'fa-file-lines text-purple-600'
                                    : m.embed_type === 'PURCHASE_ORDER'
                                    ? 'fa-file-invoice text-emerald-600'
                                    : m.embed_type === 'INCIDENT_WAR_ROOM'
                                    ? 'fa-shield-halved text-rose-600'
                                    : 'fa-file-certificate text-blue-600'
                                }`}
                              ></i>
                              <div className="min-w-0">
                                <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 block">
                                  {m.embed_type.replace(/_/g, ' ')}
                                </span>
                                <span className="font-bold text-slate-900 text-xs truncate block">{m.embed_title}</span>
                              </div>
                            </div>
                            {m.embed_url && (
                              <button
                                type="button"
                                onClick={() =>
                                  m.embed_url.startsWith('/api/v1/')
                                    ? downloadWithAuth(m.embed_url, undefined, true).catch(() => {})
                                    : window.open(m.embed_url, '_blank', 'noopener,noreferrer')
                                }
                                className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-500 text-white rounded text-[10px] font-bold transition flex items-center gap-1 shrink-0"
                              >
                                <i className="fa-solid fa-arrow-up-right-from-square"></i> Preview
                              </button>
                            )}
                          </div>
                        )}

                        {/* Reaction pills */}
                        {Object.keys(reactions).length > 0 && (
                          <div className="flex flex-wrap items-center gap-1.5 mt-2">
                            {Object.entries(reactions).map(([emoji, users]: [string, any]) => (
                              <button
                                key={emoji}
                                onClick={() => handleToggleReaction(m.id, emoji)}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white border border-slate-200 hover:border-indigo-400 shadow-xs transition"
                                title={Array.isArray(users) ? users.join(', ') : ''}
                              >
                                <span>{emoji}</span>
                                <span className="text-slate-600 font-bold">{Array.isArray(users) ? users.length : 1}</span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Message Composer Bar */}
            <div className="p-3 bg-white border-t border-slate-200">
              <form onSubmit={handleSendMessage} className="space-y-2">
                {/* Formatting & Attachment Action Bar */}
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      onClick={() => insertSnippet('bold')}
                      className="p-1 hover:text-slate-800 hover:bg-slate-100 rounded"
                      title="Bold"
                    >
                      <i className="fa-solid fa-bold text-xs"></i>
                    </button>
                    <button
                      type="button"
                      onClick={() => insertSnippet('italic')}
                      className="p-1 hover:text-slate-800 hover:bg-slate-100 rounded"
                      title="Italic"
                    >
                      <i className="fa-solid fa-italic text-xs"></i>
                    </button>
                    <button
                      type="button"
                      onClick={() => insertSnippet('code')}
                      className="p-1 hover:text-slate-800 hover:bg-slate-100 rounded"
                      title="Code Block"
                    >
                      <i className="fa-solid fa-code text-xs"></i>
                    </button>
                    <span className="text-slate-300">|</span>
                    {/* Quick Embed Dropdown */}
                    <select
                      id="teams-quick-embed-select"
                      value={selectedAttachment ? `${selectedAttachment.embed_type}:${selectedAttachment.embed_id}` : ''}
                      onChange={(e) => handleSelectEmbed(e.target.value)}
                      className="text-[11px] border border-slate-200 rounded px-2 py-0.5 bg-slate-50 text-slate-700 font-medium max-w-[260px]"
                    >
                      <option value="">📎 Attach Official System Document...</option>
                      {systemDocuments.map((doc) => (
                        <option key={`${doc.embed_type}:${doc.embed_id}`} value={`${doc.embed_type}:${doc.embed_id}`}>
                          {doc.embed_type.replace(/_/g, ' ')} — {doc.title}
                        </option>
                      ))}
                    </select>
                    <label
                      className="cursor-pointer inline-flex items-center gap-1 px-2 py-0.5 rounded border border-slate-200 bg-slate-50 hover:bg-indigo-50 hover:border-indigo-200 text-[11px] font-medium text-slate-700"
                      title="Upload File (PDF, PNG, JPG, TXT, CSV, DOCX, XLSX, MD up to 5MB)"
                    >
                      <i className="fa-solid fa-cloud-arrow-up text-indigo-600 text-[11px]"></i>
                      <span>Upload File</span>
                      <input type="file" className="hidden" onChange={handleUploadAttachment} />
                    </label>
                  </div>
                  <div className="hidden sm:flex items-center gap-1.5">
                    <span className="text-[10px] text-slate-400 font-mono">
                      Posting as <strong>{currentUser.name}</strong> &bull; Press <strong>Enter</strong> to send
                    </span>
                  </div>
                </div>

                {/* Selected Document Attachment Chip */}
                {selectedAttachment && (
                  <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-indigo-50 border border-indigo-200 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <i className="fa-solid fa-paperclip text-indigo-600 shrink-0"></i>
                      <span className="px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800 text-[10px] font-bold uppercase shrink-0">
                        {selectedAttachment.embed_type.replace(/_/g, ' ')}
                      </span>
                      <span className="font-semibold text-slate-800 truncate">{selectedAttachment.title}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedAttachment(null)}
                      className="text-slate-400 hover:text-rose-600 p-1 shrink-0"
                      title="Remove attachment"
                    >
                      <i className="fa-solid fa-xmark"></i>
                    </button>
                  </div>
                )}

                {/* Text Input & Send Button */}
                <div className="flex items-end gap-2">
                  <textarea
                    id="teams-message-input"
                    rows={1}
                    value={messageInput}
                    onChange={(e) => setMessageInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleSendMessage();
                      }
                    }}
                    placeholder={`Message #${activeChannel?.slug || 'general'} as ${currentUser.name}, or type /status, /kpi, /certin... (Shift+Enter for newline)`}
                    className="flex-1 px-3.5 py-2.5 border border-slate-300 rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white resize-none max-h-32"
                  />
                  <button
                    type="submit"
                    disabled={isSending || (!messageInput.trim() && !selectedAttachment)}
                    className={`px-5 py-2.5 bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 text-white font-bold text-xs rounded-xl transition shadow flex items-center gap-1.5 shrink-0 ${
                      isSending || (!messageInput.trim() && !selectedAttachment) ? 'opacity-50 cursor-not-allowed' : ''
                    }`}
                  >
                    <i className="fa-solid fa-paper-plane"></i> {isSending ? 'Sending...' : 'Send'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </section>

      {/* MODAL 1: Instant Virtual Conference Huddle */}
      {isHuddleModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="bg-slate-900 rounded-2xl shadow-2xl border border-slate-700 max-w-2xl w-full overflow-hidden text-white">
            <div className="p-4 bg-gradient-to-r from-slate-950 via-slate-900 to-indigo-950 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <i className="fa-solid fa-headset text-indigo-400 text-base"></i>
                <div>
                  <h3 className="font-bold text-sm">Virtual Workspace Huddle</h3>
                  <span className="text-[10px] text-emerald-400 font-mono">
                    Channel: #{activeChannel?.slug || 'general'} &bull; WebRTC Encrypted
                  </span>
                </div>
              </div>
              <button onClick={() => setIsHuddleModalOpen(false)} className="text-slate-400 hover:text-white p-1">
                <i className="fa-solid fa-xmark text-sm"></i>
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="bg-slate-950 rounded-xl p-4 border border-slate-800 flex flex-col items-center justify-center h-36 relative">
                  <div className="w-12 h-12 rounded-full bg-indigo-600 font-bold flex items-center justify-center text-lg mb-2">
                    {currentUser.initial}
                  </div>
                  <span className="text-xs font-bold text-white text-center">{currentUser.name}</span>
                  <span className="text-[10px] text-slate-400">Host</span>
                  <span className="absolute top-2 right-2 px-1.5 py-0.5 rounded text-[8px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                    {isHuddleMicActive ? 'MIC ON' : 'MUTED'}
                  </span>
                </div>
                <div className="bg-slate-950 rounded-xl p-4 border border-slate-800 flex flex-col items-center justify-center h-36 relative">
                  <div className="w-12 h-12 rounded-full bg-teal-600 font-bold flex items-center justify-center text-lg mb-2">
                    <i className="fa-solid fa-robot"></i>
                  </div>
                  <span className="text-xs font-bold text-white text-center">Asperion Sentinel AI Bot</span>
                  <span className="text-[10px] text-cyan-400 font-mono">AI Co-Pilot</span>
                  <span className="absolute bottom-2 text-[9px] text-emerald-400 bg-emerald-950/60 px-1.5 py-0.5 rounded border border-emerald-800">
                    Live Transcription
                  </span>
                </div>
                <div className="bg-slate-950 rounded-xl p-4 border border-slate-800 flex flex-col items-center justify-center h-36 relative">
                  <div className="w-12 h-12 rounded-full bg-purple-600 font-bold flex items-center justify-center text-lg mb-2">
                    D
                  </div>
                  <span className="text-xs font-bold text-white text-center">DevOps &amp; SRE Lead</span>
                  <span className="text-[10px] text-slate-400">Engineering</span>
                  <span className="absolute top-2 right-2 px-1.5 py-0.5 rounded text-[8px] font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                    ACTIVE
                  </span>
                </div>
              </div>

              {/* Controls */}
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    const next = !isHuddleMicActive;
                    setIsHuddleMicActive(next);
                    handleHuddleAction(next ? 'UNMUTE' : 'MUTE');
                  }}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 ${
                    isHuddleMicActive ? 'bg-slate-800 hover:bg-slate-700 text-white' : 'bg-rose-600 text-white'
                  }`}
                >
                  <i className={`fa-solid ${isHuddleMicActive ? 'fa-microphone' : 'fa-microphone-slash'}`}></i>
                  {isHuddleMicActive ? 'Mute Mic' : 'Unmute Mic'}
                </button>
                <button
                  type="button"
                  onClick={() => setIsHuddleCamActive(!isHuddleCamActive)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 ${
                    isHuddleCamActive ? 'bg-slate-800 hover:bg-slate-700 text-white' : 'bg-slate-800 text-slate-500'
                  }`}
                >
                  <i className={`fa-solid ${isHuddleCamActive ? 'fa-video' : 'fa-video-slash'}`}></i>
                  {isHuddleCamActive ? 'Turn Off Cam' : 'Turn On Cam'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next = !isHuddleScreenSharing;
                    setIsHuddleScreenSharing(next);
                    handleHuddleAction(next ? 'SHARE_SCREEN' : 'STOP_SCREEN');
                  }}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 ${
                    isHuddleScreenSharing ? 'bg-cyan-600 text-white' : 'bg-slate-800 hover:bg-slate-700 text-white'
                  }`}
                >
                  <i className="fa-solid fa-arrow-up-from-bracket"></i>
                  {isHuddleScreenSharing ? 'Stop Sharing' : 'Share Screen'}
                </button>
                <button
                  type="button"
                  onClick={() => handleHuddleAction('LEAVE')}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-bold transition flex items-center gap-2"
                >
                  <i className="fa-solid fa-phone-slash"></i> Leave Huddle
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: Create New Channel */}
      {isNewChannelModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full overflow-hidden text-slate-800">
            <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <i className="fa-solid fa-hashtag text-indigo-400"></i>
                <h3 className="font-bold text-sm">Create New Communications Channel</h3>
              </div>
              <button onClick={() => setIsNewChannelModalOpen(false)} className="text-slate-400 hover:text-white p-1">
                <i className="fa-solid fa-xmark text-sm"></i>
              </button>
            </div>
            <form onSubmit={handleCreateChannel} className="p-5 space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Channel Name (slug)</label>
                <div className="flex items-center">
                  <span className="px-3 py-2 bg-slate-100 border border-r-0 border-slate-300 rounded-l-lg text-slate-500 font-bold">
                    #
                  </span>
                  <input
                    type="text"
                    required
                    value={newChannelForm.name}
                    onChange={(e) =>
                      setNewChannelForm({
                        ...newChannelForm,
                        name: e.target.value.toLowerCase().replace(/[^a-z0-9-_]/g, ''),
                        display_name: newChannelForm.display_name || e.target.value,
                      })
                    }
                    placeholder="e.g. cloud-migration-taskforce"
                    className="flex-1 p-2 border border-slate-300 rounded-r-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Display Title</label>
                <input
                  type="text"
                  required
                  value={newChannelForm.display_name}
                  onChange={(e) => setNewChannelForm({ ...newChannelForm, display_name: e.target.value })}
                  placeholder="e.g. Cloud Migration Taskforce"
                  className="w-full p-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Channel Type</label>
                <select
                  value={newChannelForm.channel_type}
                  onChange={(e) => setNewChannelForm({ ...newChannelForm, channel_type: e.target.value })}
                  className="w-full p-2 border border-slate-300 rounded-lg bg-slate-50 font-medium"
                >
                  <option value="PUBLIC">Public Departmental Channel</option>
                  <option value="PRIVATE">Private Confidential Channel</option>
                  <option value="WAR_ROOM">Incident Response War Room</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Topic / Scope</label>
                <textarea
                  rows={2}
                  value={newChannelForm.description}
                  onChange={(e) =>
                    setNewChannelForm({
                      ...newChannelForm,
                      description: e.target.value,
                      topic: e.target.value,
                    })
                  }
                  placeholder="What is this channel for?"
                  className="w-full p-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                ></textarea>
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t">
                <button
                  type="button"
                  onClick={() => setIsNewChannelModalOpen(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCreatingChannel}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-lg transition disabled:opacity-60"
                >
                  {isCreatingChannel ? 'Creating...' : 'Create Channel'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default TeamsView;
