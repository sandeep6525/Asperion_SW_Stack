import React, { useState } from 'react';
import axios from 'axios';

type CryptoTab = 'hashing' | 'aes-gcm' | 'signatures' | 'merkle';

export const CryptoToolsView: React.FC = () => {
  const [activeTab, setActiveTab] = useState<CryptoTab>('hashing');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Hashing & HMAC
  const [hashAlgo, setHashAlgo] = useState('SHA-256');
  const [hashInput, setHashInput] = useState('ASPERION DIGITAL TECHNOLOGIES (OPC) PRIVATE LIMITED');
  const [hashOutput, setHashOutput] = useState<{ digest: string; algorithm: string; length_bits: number } | null>(null);

  const [hmacKey, setHmacKey] = useState('asperion-secret-hmac-key-2026');
  const [hmacInput, setHmacInput] = useState('INVOICE-2026-001|INR-150000');
  const [hmacOutput, setHmacOutput] = useState('');

  // AES-256-GCM
  const [aesPassphrase, setAesPassphrase] = useState('Asperion-Vault-2026-Key!');
  const [aesPlaintext, setAesPlaintext] = useState('Confidential Board Resolution Payload');
  const [aesAad, setAesAad] = useState('CIN:U85500KA2026OPC222069');
  const [aesNonceB64, setAesNonceB64] = useState('');
  const [aesCiphertextB64, setAesCiphertextB64] = useState('');
  const [aesDecryptPassphrase, setAesDecryptPassphrase] = useState('Asperion-Vault-2026-Key!');
  const [aesDecrypted, setAesDecrypted] = useState('');

  // Digital Signatures
  const [sigAlgo, setSigAlgo] = useState<'Ed25519' | 'RSA-PSS'>('Ed25519');
  const [privateKeyPem, setPrivateKeyPem] = useState('');
  const [publicKeyPem, setPublicKeyPem] = useState('');
  const [keyFingerprint, setKeyFingerprint] = useState('');
  const [signMessage, setSignMessage] = useState('Asperion Board Resolution ADT/RES/2026/001 approved');
  const [signatureB64, setSignatureB64] = useState('');
  const [verifyResult, setVerifyResult] = useState<{ is_valid: boolean; status: string } | null>(null);

  // Merkle Tree & CSPRNG
  const [merkleLeaves, setMerkleLeaves] = useState('INVOICE-001\nBOARD-RES-001\nPAYROLL-MAY-2026\nSRE-BACKUP-SNAP-01');
  const [merkleResult, setMerkleResult] = useState<{ merkle_root: string; audit_cert: string; leaf_count: number } | null>(null);
  const [csprngToken, setCsprngToken] = useState<{ token: string; entropy_bits: number } | null>(null);

  const showFeedback = (type: 'success' | 'error', message: string) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 5000);
  };

  const handleHash = async () => {
    setBusy(true);
    try {
      const res = await axios.post('/api/v1/crypto/hash', { algorithm: hashAlgo, data: hashInput });
      setHashOutput({
        digest: res.data?.digest || '',
        algorithm: res.data?.algorithm || hashAlgo,
        length_bits: res.data?.length_bits || (hashAlgo === 'SHA-512' ? 512 : 256),
      });
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Hash computation failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleHmac = async () => {
    setBusy(true);
    try {
      const res = await axios.post('/api/v1/crypto/hmac', { key: hmacKey, message: hmacInput });
      setHmacOutput(res.data?.hmac_digest || '');
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'HMAC computation failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleAesEncrypt = async () => {
    if (!aesPassphrase.trim()) {
      showFeedback('error', 'Encryption passphrase is required.');
      return;
    }
    setBusy(true);
    try {
      const res = await axios.post('/api/v1/crypto/encrypt/aes-gcm', {
        plaintext: aesPlaintext,
        passphrase: aesPassphrase,
        associated_data: aesAad || undefined,
      });
      setAesNonceB64(res.data?.nonce_b64 || '');
      setAesCiphertextB64(res.data?.ciphertext_b64 || '');
      setAesDecryptPassphrase(aesPassphrase);
      setAesDecrypted('');
      showFeedback('success', 'Payload encrypted with AES-256-GCM AEAD.');
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Encryption failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleAesDecrypt = async () => {
    if (!aesCiphertextB64.trim() || !aesNonceB64.trim() || !aesDecryptPassphrase.trim()) {
      showFeedback('error', 'Passphrase, Nonce, and Ciphertext are required.');
      return;
    }
    setBusy(true);
    try {
      const res = await axios.post('/api/v1/crypto/decrypt/aes-gcm', {
        ciphertext_b64: aesCiphertextB64.trim(),
        nonce_b64: aesNonceB64.trim(),
        passphrase: aesDecryptPassphrase,
        associated_data: aesAad || undefined,
      });
      setAesDecrypted(res.data?.plaintext || '');
      showFeedback('success', 'AEAD Tag Verified & Payload Decrypted.');
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Decryption or AEAD tag verification failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleGenerateKeypair = async (algo: 'Ed25519' | 'RSA-PSS') => {
    setBusy(true);
    setSigAlgo(algo);
    try {
      const url = algo === 'Ed25519' ? '/api/v1/crypto/keys/generate/ed25519' : '/api/v1/crypto/keys/generate/rsa?key_size=2048';
      const res = await axios.post(url);
      setPrivateKeyPem(res.data?.private_key_pem || '');
      setPublicKeyPem(res.data?.public_key_pem || '');
      setKeyFingerprint(res.data?.fingerprint_sha256 || '');
      setSignatureB64('');
      setVerifyResult(null);
      setActiveTab('signatures');
      showFeedback('success', `${algo} Keypair generated!`);
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Keypair generation failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleSign = async () => {
    setBusy(true);
    try {
      const res = await axios.post('/api/v1/crypto/sign', {
        algorithm: sigAlgo,
        private_key_pem: privateKeyPem,
        message: signMessage,
      });
      setSignatureB64(res.data?.signature_b64 || '');
      setVerifyResult(null);
      showFeedback('success', 'Digital signature generated.');
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Signing failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerify = async () => {
    setBusy(true);
    try {
      const res = await axios.post('/api/v1/crypto/verify', {
        algorithm: sigAlgo,
        public_key_pem: publicKeyPem,
        message: signMessage,
        signature_b64: signatureB64,
      });
      setVerifyResult({
        is_valid: Boolean(res.data?.is_valid),
        status: res.data?.status || (res.data?.is_valid ? 'SIGNATURE_GENUINE' : 'SIGNATURE_FORGERY_OR_INVALID'),
      });
    } catch (err: any) {
      setVerifyResult({ is_valid: false, status: 'VERIFICATION_ERROR' });
      showFeedback('error', err?.response?.data?.detail || 'Verification failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleMerkle = async () => {
    const leaf_values = merkleLeaves.split('\n').map((s) => s.trim()).filter(Boolean);
    if (leaf_values.length === 0) {
      showFeedback('error', 'Enter at least one leaf item.');
      return;
    }
    setBusy(true);
    try {
      const res = await axios.post('/api/v1/crypto/merkle-tree', { leaf_values });
      setMerkleResult({
        merkle_root: res.data?.merkle_root || '',
        audit_cert: res.data?.audit_cert || '',
        leaf_count: res.data?.leaf_count ?? leaf_values.length,
      });
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Merkle root computation failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleCsprng = async () => {
    setBusy(true);
    try {
      const res = await axios.post('/api/v1/crypto/token/generate', { nbytes: 32 });
      const tok = res.data?.token || '';
      setCsprngToken({ token: tok, entropy_bits: res.data?.entropy_bits || 256 });
      showFeedback('success', `CSPRNG 256-bit Token Generated: ${tok.substring(0, 24)}...`);
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Token generation failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="w-full">
      <section id="view-crypto-tools" className="module-view space-y-6">
        {feedback && (
          <div
            className={`px-4 py-3 rounded-xl border text-xs font-semibold flex items-center justify-between shadow-sm ${
              feedback.type === 'success'
                ? 'bg-emerald-950/90 text-emerald-300 border-emerald-700'
                : 'bg-rose-950/90 text-rose-300 border-rose-700'
            }`}
          >
            <span>{feedback.message}</span>
            <button onClick={() => setFeedback(null)} className="text-slate-400 hover:text-white">
              <i className="fa-solid fa-xmark" />
            </button>
          </div>
        )}

        {/* Header Banner */}
        <div className="bg-gradient-to-r from-slate-900 via-emerald-950 to-slate-900 p-6 rounded-2xl border border-emerald-800/60 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-emerald-400 font-mono text-xs uppercase tracking-wider mb-1">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              FIPS 140-3 &bull; ISO/IEC 27001 A.10 &bull; SOC 2 CC6.1 &bull; Module 23
            </div>
            <h2 className="text-2xl font-black text-white tracking-tight flex items-center gap-3">
              <i className="fa-solid fa-key text-emerald-400" /> Cryptography, PKI &amp; Digital Attestation Tools
            </h2>
            <p className="text-sm text-slate-300 mt-1 max-w-3xl">
              Enterprise-grade cryptographic engine supporting AES-256-GCM authenticated encryption, Ed25519 &amp; RSA-PSS digital signatures, SHA-256/512 digests, HMAC authentication, and Merkle tree audit roots.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => handleGenerateKeypair('Ed25519')}
              disabled={busy}
              className="px-4 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-bold transition shadow-lg flex items-center gap-2"
            >
              <i className="fa-solid fa-plus" /> Generate Ed25519 Keypair
            </button>
            <button
              onClick={handleCsprng}
              disabled={busy}
              className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-cyan-500/30 rounded-xl text-xs font-semibold transition flex items-center gap-1.5"
            >
              <i className="fa-solid fa-dice" /> CSPRNG Token
            </button>
          </div>
        </div>

        {csprngToken && (
          <div className="bg-slate-900 border border-cyan-500/40 text-cyan-300 px-4 py-2.5 rounded-xl font-mono text-xs break-all flex items-center justify-between gap-2">
            <span>
              CSPRNG ({csprngToken.entropy_bits}-bit): <strong className="text-white select-all">{csprngToken.token}</strong>
            </span>
            <button onClick={() => setCsprngToken(null)} className="text-slate-400 hover:text-white shrink-0">
              <i className="fa-solid fa-xmark" />
            </button>
          </div>
        )}

        {/* Tabs */}
        <div className="border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex gap-2 overflow-x-auto">
            {[
              { id: 'hashing' as CryptoTab, label: 'Hashing & HMAC', icon: 'fa-hashtag' },
              { id: 'aes-gcm' as CryptoTab, label: 'AES-256-GCM AEAD', icon: 'fa-lock' },
              { id: 'signatures' as CryptoTab, label: 'Digital Signatures (Ed25519 / RSA)', icon: 'fa-signature' },
              { id: 'merkle' as CryptoTab, label: 'Merkle Audit Root', icon: 'fa-diagram-project' },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id)}
                className={`px-4 py-2.5 text-xs font-bold border-b-2 flex items-center gap-2 whitespace-nowrap transition ${
                  activeTab === t.id ? 'border-emerald-600 text-emerald-700' : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <i className={`fa-solid ${t.icon}`} /> {t.label}
              </button>
            ))}
          </div>
          <span className="text-[11px] font-mono text-emerald-400 bg-slate-900 px-2.5 py-1 rounded border border-slate-800 self-start sm:self-auto">
            FIPS 140-3 Compliant
          </span>
        </div>

        {/* Tab 1: Hashing & HMAC (Dark Cards) */}
        {activeTab === 'hashing' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-slate-900 p-5 rounded-2xl border border-slate-800 shadow-lg space-y-3 text-xs">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <h3 className="font-bold text-white text-sm flex items-center gap-2">
                  <i className="fa-solid fa-fingerprint text-emerald-400" /> Cryptographic Digest Generator
                </h3>
                <span className="text-[10px] font-mono text-emerald-400">FIPS 180-4</span>
              </div>
              <div>
                <label className="block font-medium text-slate-300 mb-1">Algorithm</label>
                <select
                  value={hashAlgo}
                  onChange={(e) => setHashAlgo(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 text-slate-200 rounded-lg"
                >
                  <option value="SHA-256">SHA-256 (FIPS 180-4)</option>
                  <option value="SHA-512">SHA-512 (FIPS 180-4)</option>
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-300 mb-1">Input Data / Payload</label>
                <textarea
                  rows={3}
                  value={hashInput}
                  onChange={(e) => setHashInput(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 text-slate-200 rounded-lg font-mono"
                />
              </div>
              <button
                onClick={handleHash}
                disabled={busy}
                className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg font-bold transition"
              >
                <i className="fa-solid fa-hashtag mr-1.5" /> Generate Digest
              </button>
              <div className="p-3 bg-slate-950 border border-slate-800 rounded-xl space-y-1">
                <div className="flex justify-between text-[10px] font-bold text-slate-500 uppercase">
                  <span>{hashOutput?.algorithm || hashAlgo} Digest</span>
                  <span>{hashOutput ? `${hashOutput.length_bits}-bit` : '--'}</span>
                </div>
                <div className="font-mono text-emerald-400 break-all select-all">
                  {hashOutput?.digest || 'Click Generate Digest to compute cryptographic hash...'}
                </div>
              </div>
            </div>

            <div className="bg-slate-900 p-5 rounded-2xl border border-slate-800 shadow-lg space-y-3 text-xs">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <h3 className="font-bold text-white text-sm flex items-center gap-2">
                  <i className="fa-solid fa-shield-halved text-cyan-400" /> HMAC-SHA256 Authenticator
                </h3>
                <span className="text-[10px] font-mono text-cyan-400">RFC 2104</span>
              </div>
              <div>
                <label className="block font-medium text-slate-300 mb-1">Secret Key</label>
                <input
                  value={hmacKey}
                  onChange={(e) => setHmacKey(e.target.value)}
                  placeholder="Secret Key"
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 text-slate-200 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-300 mb-1">Message String</label>
                <textarea
                  rows={3}
                  value={hmacInput}
                  onChange={(e) => setHmacInput(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 text-slate-200 rounded-lg font-mono"
                />
              </div>
              <button
                onClick={handleHmac}
                disabled={busy}
                className="w-full py-2.5 bg-cyan-600 hover:bg-cyan-500 text-white rounded-lg font-bold transition"
              >
                <i className="fa-solid fa-key mr-1.5" /> Compute HMAC
              </button>
              <div className="p-3 bg-slate-950 border border-slate-800 rounded-xl space-y-1">
                <div className="text-[10px] font-bold text-slate-500 uppercase">HMAC-SHA256 Digest</div>
                <div className="font-mono text-cyan-400 break-all select-all">
                  {hmacOutput || 'Click Compute HMAC to generate keyed message authentication code...'}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: AES-256-GCM (Dark Cards with Passphrase + Auto-Populated Nonce/Ciphertext) */}
        {activeTab === 'aes-gcm' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-slate-900 p-5 rounded-2xl border border-slate-800 shadow-lg space-y-3 text-xs">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <h3 className="font-bold text-white text-sm flex items-center gap-2">
                  <i className="fa-solid fa-lock text-indigo-400" /> Authenticated AES-256-GCM Encryption
                </h3>
                <span className="text-[10px] font-mono text-indigo-400">PBKDF2 + AEAD</span>
              </div>
              <div>
                <label className="block font-medium text-slate-300 mb-1">Encryption Passphrase / Key</label>
                <input
                  type="text"
                  value={aesPassphrase}
                  onChange={(e) => setAesPassphrase(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 text-slate-200 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-300 mb-1">Plaintext Payload</label>
                <textarea
                  rows={3}
                  value={aesPlaintext}
                  onChange={(e) => setAesPlaintext(e.target.value)}
                  placeholder="Plaintext"
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 text-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-300 mb-1">Associated Authenticated Data (AAD)</label>
                <input
                  value={aesAad}
                  onChange={(e) => setAesAad(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 text-slate-200 rounded-lg font-mono"
                />
              </div>
              <button
                onClick={handleAesEncrypt}
                disabled={busy}
                className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg font-bold transition"
              >
                <i className="fa-solid fa-shield mr-1.5" /> Encrypt with AES-GCM
              </button>
              <div className="p-3 bg-slate-950 border border-slate-800 rounded-xl space-y-2">
                <div>
                  <span className="text-[10px] font-bold text-slate-500 uppercase">Nonce (Base64): </span>
                  <span className="font-mono text-amber-300 break-all select-all">{aesNonceB64 || '--'}</span>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-slate-500 uppercase">Ciphertext (Base64): </span>
                  <span className="font-mono text-indigo-300 break-all select-all">{aesCiphertextB64 || '--'}</span>
                </div>
              </div>
            </div>

            <div className="bg-slate-900 p-5 rounded-2xl border border-slate-800 shadow-lg space-y-3 text-xs">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <h3 className="font-bold text-white text-sm flex items-center gap-2">
                  <i className="fa-solid fa-unlock-keyhole text-amber-400" /> Authenticated AES-256-GCM Decryption
                </h3>
                <span className="text-[10px] font-mono text-amber-400">Integrity Verified</span>
              </div>
              <div>
                <label className="block font-medium text-slate-300 mb-1">Decryption Passphrase</label>
                <input
                  type="text"
                  value={aesDecryptPassphrase}
                  onChange={(e) => setAesDecryptPassphrase(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 text-slate-200 rounded-lg font-mono"
                />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-300 mb-1">Nonce (Base64)</label>
                  <input
                    value={aesNonceB64}
                    onChange={(e) => setAesNonceB64(e.target.value)}
                    placeholder="Auto-filled on encrypt"
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 text-slate-200 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-300 mb-1">Ciphertext (Base64)</label>
                  <input
                    value={aesCiphertextB64}
                    onChange={(e) => setAesCiphertextB64(e.target.value)}
                    placeholder="Auto-filled on encrypt"
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 text-slate-200 rounded-lg font-mono"
                  />
                </div>
              </div>
              <button
                onClick={handleAesDecrypt}
                disabled={busy}
                className="w-full py-2.5 bg-amber-600 hover:bg-amber-500 text-white rounded-lg font-bold transition"
              >
                <i className="fa-solid fa-unlock mr-1.5" /> Decrypt &amp; Verify Integrity
              </button>
              <div className="p-3 bg-slate-950 border border-slate-800 rounded-xl space-y-1">
                <div className="text-[10px] font-bold text-slate-500 uppercase">Decrypted Plaintext</div>
                <div className="font-mono text-emerald-400 break-all">
                  {aesDecrypted || 'Awaiting ciphertext decryption...'}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tab 3: Digital Signatures (2-Column Dark Cards) */}
        {activeTab === 'signatures' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-slate-900 p-5 rounded-2xl border border-slate-800 shadow-lg space-y-3 text-xs">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <h3 className="font-bold text-white text-sm flex items-center gap-2">
                  <i className="fa-solid fa-key text-emerald-400" /> Asymmetric Keypair Generator ({sigAlgo})
                </h3>
                <div className="flex gap-2">
                  <button
                    onClick={() => handleGenerateKeypair('Ed25519')}
                    disabled={busy}
                    className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded text-[11px] font-bold"
                  >
                    Ed25519
                  </button>
                  <button
                    onClick={() => handleGenerateKeypair('RSA-PSS')}
                    disabled={busy}
                    className="px-2.5 py-1 bg-blue-600 hover:bg-blue-500 text-white rounded text-[11px] font-bold"
                  >
                    RSA-2048
                  </button>
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-400 uppercase text-[10px] mb-1">Public Key (PEM)</label>
                <textarea
                  rows={4}
                  value={publicKeyPem}
                  onChange={(e) => setPublicKeyPem(e.target.value)}
                  placeholder="Generate keypair to view public key..."
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 text-emerald-400 rounded-lg font-mono text-[11px] select-all"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-400 uppercase text-[10px] mb-1">Private Key (PKCS#8 PEM)</label>
                <textarea
                  rows={4}
                  value={privateKeyPem}
                  onChange={(e) => setPrivateKeyPem(e.target.value)}
                  placeholder="Generate keypair to view private key..."
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 text-rose-400 rounded-lg font-mono text-[11px] select-all"
                />
              </div>
              {keyFingerprint && (
                <div className="text-[10px] font-mono text-slate-400 break-all">
                  SHA-256 Fingerprint: <span className="text-cyan-400">{keyFingerprint}</span>
                </div>
              )}
            </div>

            <div className="bg-slate-900 p-5 rounded-2xl border border-slate-800 shadow-lg space-y-3 text-xs">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <h3 className="font-bold text-white text-sm flex items-center gap-2">
                  <i className="fa-solid fa-signature text-purple-400" /> Sign Document &amp; Verify Attestation
                </h3>
                <span className="text-[10px] font-mono text-purple-400">RFC 8032</span>
              </div>
              <div>
                <label className="block font-medium text-slate-300 mb-1">Message / Document to Sign</label>
                <input
                  value={signMessage}
                  onChange={(e) => setSignMessage(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 text-slate-200 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={handleSign}
                  disabled={busy || !privateKeyPem}
                  className="py-2 bg-purple-600 hover:bg-purple-500 text-white font-bold rounded-lg transition disabled:opacity-50"
                >
                  <i className="fa-solid fa-pen-nib mr-1.5" /> Sign Message
                </button>
                <button
                  onClick={handleVerify}
                  disabled={busy || !publicKeyPem || !signatureB64}
                  className="py-2 bg-slate-800 hover:bg-slate-700 text-emerald-400 border border-emerald-500/30 font-bold rounded-lg transition disabled:opacity-50"
                >
                  <i className="fa-solid fa-check-double mr-1.5" /> Verify Signature
                </button>
              </div>
              <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 space-y-2 text-[11px]">
                <div>
                  <span className="text-slate-500 uppercase font-bold block">Base64 Signature:</span>
                  <div className="text-purple-300 font-mono break-all select-all">{signatureB64 || '--'}</div>
                </div>
                <div className="pt-1 border-t border-slate-800">
                  <span className="text-slate-500 uppercase font-bold block">Verification Verdict:</span>
                  <div
                    className={`font-mono font-bold ${
                      verifyResult
                        ? verifyResult.is_valid
                          ? 'text-emerald-400'
                          : 'text-rose-400'
                        : 'text-slate-400'
                    }`}
                  >
                    {verifyResult ? verifyResult.status : 'Awaiting signature input'}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tab 4: Merkle Tree (Dark Card) */}
        {activeTab === 'merkle' && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-bold text-white text-sm flex items-center gap-2">
                <i className="fa-solid fa-diagram-project text-cyan-400" /> Merkle Tree Audit Root Generator
              </h3>
              <span className="text-[10px] font-mono text-cyan-400">Tamper-Evident Proof</span>
            </div>
            <div>
              <label className="block font-medium text-slate-300 mb-1">Ledger Leaf Items (One per line)</label>
              <textarea
                rows={5}
                value={merkleLeaves}
                onChange={(e) => setMerkleLeaves(e.target.value)}
                className="w-full px-3 py-2.5 bg-slate-800 border border-slate-700 text-slate-200 rounded-lg font-mono"
              />
            </div>
            <button
              onClick={handleMerkle}
              disabled={busy}
              className="w-full py-2.5 bg-gradient-to-r from-cyan-600 to-teal-600 hover:from-cyan-500 hover:to-teal-500 text-white font-bold rounded-lg transition"
            >
              <i className="fa-solid fa-tree mr-1.5" /> Generate Cryptographic Merkle Root
            </button>
            <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-slate-500 uppercase font-bold text-[10px]">Merkle Root Hash:</span>
                <span className="text-cyan-400 font-mono text-[11px]">{merkleResult?.audit_cert || '--'}</span>
              </div>
              <div className="text-cyan-300 font-mono text-xs break-all select-all font-bold">
                {merkleResult?.merkle_root || '--'}
              </div>
              {merkleResult && (
                <div className="text-slate-400 font-mono text-[11px] pt-1 border-t border-slate-800/80">
                  Verified Leaves: {merkleResult.leaf_count}
                </div>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
};

export default CryptoToolsView;
