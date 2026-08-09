import React, { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import {
  KeyRound,
  ShieldCheck,
  Lock,
  Copy,
  Check,
  Code,
  Shield,
  FileCheck,
} from 'lucide-react';
import { apiClient } from '../../services/api';
import { Card } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { Badge } from '../../components/common/Badge';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { useAppDispatch } from '../../hooks';
import { addToast } from '../../store/slices/uiSlice';

export const SecurityPage: React.FC = () => {
  const dispatch = useAppDispatch();
  const [copied, setCopied] = useState(false);

  // Signing workbench state
  const [payloadToSign, setPayloadToSign] = useState(
    JSON.stringify({ invoiceId: 'INV-2026-0001', amount: 5000, currency: 'USD' }, null, 2)
  );
  const [generatedSignature, setGeneratedSignature] = useState<string | null>(null);
  const [verifyResult, setVerifyResult] = useState<boolean | null>(null);

  const { data: publicKeyInfo, isLoading: isKeyLoading } = useQuery({
    queryKey: ['securityPublicKey'],
    queryFn: async () => {
      const res = await apiClient.get('/security/public-key');
      return res.data.data;
    },
  });

  const { data: permissionsInfo } = useQuery({
    queryKey: ['securityPermissions'],
    queryFn: async () => {
      const res = await apiClient.get('/security/permissions');
      return res.data.data;
    },
  });

  const signMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiClient.post('/security/sign-payload', { data });
      return res.data.data;
    },
    onSuccess: (data) => {
      setGeneratedSignature(data.signature);
      dispatch(addToast({ type: 'success', title: 'Payload Signed (RSA-SHA256)', message: 'Asymmetric signature generated.' }));
    },
  });

  const verifyMutation = useMutation({
    mutationFn: async (payload: any) => {
      const res = await apiClient.post('/security/verify-signature', payload);
      return res.data.data;
    },
    onSuccess: (data) => {
      setVerifyResult(data.isValid);
      dispatch(
        addToast({
          type: data.isValid ? 'success' : 'error',
          title: data.isValid ? 'Signature Verified' : 'Invalid Signature',
          message: data.isValid ? 'Payload matches authentic private key.' : 'Tampered payload detected.',
        })
      );
    },
  });

  const handleCopyKey = () => {
    if (publicKeyInfo?.publicKey) {
      navigator.clipboard.writeText(publicKeyInfo.publicKey);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      dispatch(addToast({ type: 'info', title: 'Copied to Clipboard', message: 'SPKI PEM public key copied.' }));
    }
  };

  const handleSign = () => {
    try {
      const parsed = JSON.parse(payloadToSign);
      signMutation.mutate(parsed);
    } catch {
      signMutation.mutate(payloadToSign);
    }
  };

  const handleVerify = () => {
    if (!generatedSignature) return;
    try {
      const parsed = JSON.parse(payloadToSign);
      verifyMutation.mutate({ data: parsed, signature: generatedSignature });
    } catch {
      verifyMutation.mutate({ data: payloadToSign, signature: generatedSignature });
    }
  };

  if (isKeyLoading) return <LoadingSpinner message="Querying RSA-256 Cryptographic Key Infrastructure..." />;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight">Cryptographic Security & RSA-256 Gateway</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Zero-knowledge asymmetric cryptography, public JWKS endpoint, and payload tamper verification.
          </p>
        </div>

        <Badge variant="success" size="md" dot>
          RSA 2048-bit Active
        </Badge>
      </div>

      {/* RSA Public Key Card */}
      <Card glow="violet" className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-violet-500/10 border border-violet-500/20 text-violet-400">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">Active RSA-256 Public Key (SPKI Format)</h3>
              <p className="text-xs text-slate-400">
                Key ID: <span className="font-mono text-cyan-300">{publicKeyInfo?.keyId}</span> • SHA-256 Fingerprint:{' '}
                <span className="font-mono text-emerald-300">{publicKeyInfo?.fingerprint}</span>
              </p>
            </div>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={handleCopyKey}
            leftIcon={copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          >
            {copied ? 'Copied' : 'Copy Key'}
          </Button>
        </div>

        <pre className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 font-mono text-[11px] text-slate-300 overflow-x-auto max-h-36 select-all">
          {publicKeyInfo?.publicKey}
        </pre>

        <div className="flex items-center justify-between text-xs text-slate-400 pt-1">
          <span>JWKS Discovery Endpoint:</span>
          <a
            href="/api/v1/security/jwks.json"
            target="_blank"
            rel="noreferrer"
            className="text-cyan-400 hover:underline font-mono text-[11px]"
          >
            /api/v1/security/jwks.json ↗
          </a>
        </div>
      </Card>

      {/* Cryptographic Signing Workbench */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <Code className="w-3.5 h-3.5 text-cyan-400" /> JSON Payload Signer
            </h3>
            <Button variant="emerald" size="sm" onClick={handleSign} isLoading={signMutation.isPending}>
              Sign with Private Key
            </Button>
          </div>

          <textarea
            value={payloadToSign}
            onChange={(e) => setPayloadToSign(e.target.value)}
            rows={6}
            className="w-full p-3 rounded-xl bg-slate-950 border border-slate-800 focus:border-cyan-500 font-mono text-xs text-cyan-300 outline-none resize-none"
          />

          {generatedSignature && (
            <div className="space-y-1.5">
              <div className="flex justify-between items-center text-[10px] text-slate-400">
                <span>RSA-SHA256 Base64 Signature:</span>
                <span className="text-emerald-400">256-byte Asymmetric Hash</span>
              </div>
              <textarea
                readOnly
                value={generatedSignature}
                rows={2}
                className="w-full p-2.5 rounded-xl bg-slate-900 border border-slate-800 font-mono text-[10px] text-emerald-400 outline-none resize-none"
              />
            </div>
          )}
        </Card>

        {/* Signature Verifier */}
        <Card className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <FileCheck className="w-3.5 h-3.5 text-emerald-400" /> Payload Authenticity Verifier
            </h3>
            <Button
              variant="primary"
              size="sm"
              onClick={handleVerify}
              disabled={!generatedSignature}
              isLoading={verifyMutation.isPending}
            >
              Verify Signature
            </Button>
          </div>

          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3 text-xs">
            <p className="text-slate-300">
              Validates that the received payload matches the mathematical RSA public key fingerprint and has suffered zero in-transit tampering.
            </p>

            {verifyResult !== null && (
              <div
                className={`p-3 rounded-xl border flex items-center gap-2.5 ${
                  verifyResult
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                    : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                }`}
              >
                <ShieldCheck className="w-4 h-4" />
                <span className="font-semibold">
                  {verifyResult ? 'Signature 100% Authentic & Untampered' : 'Cryptographic Signature Mismatch'}
                </span>
              </div>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
};
