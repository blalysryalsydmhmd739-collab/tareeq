'use client';

import React, { useEffect, useState } from 'react';
import {
  Download,
  Hash,
  KeyRound,
  MapPin,
  QrCode,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react';
import { FamilyOtpLinker } from '@/components/profile/FamilyOtpLinker';
import {
  THREE_DAYS_MS,
  validateFamilyQrPayload,
  type QrPayload,
} from '@/lib/family-qr';
import { getSupabaseBrowserClient } from '@/lib/supabase';

interface LinkedChild {
  token: string;
  childName: string;
  lastPlace: string;
  expiresAt: number;
}

export function FamilyQrLinker({
  currentUserName,
  isChildUser = false,
}: {
  currentUserName: string;
  isChildUser?: boolean;
}) {
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [shortCode, setShortCode] = useState<string | null>(null);
  const [qrExpiresAt, setQrExpiresAt] = useState<number | null>(null);
  const [manualCode, setManualCode] = useState('');
  const [scanStatus, setScanStatus] = useState<string | null>(null);
  const [linkedChildren, setLinkedChildren] = useState<LinkedChild[]>([]);
  const [activeTab, setActiveTab] = useState<'qr' | 'otp' | 'manual'>('qr');

  const getToken = async (): Promise<string | null> => {
    try {
      const supabase = getSupabaseBrowserClient();
      const { data } = await supabase.auth.getSession();
      return data.session?.access_token ?? null;
    } catch {
      return null;
    }
  };

  useEffect(() => {
    let active = true;
    getToken().then((token) => {
      if (!token || !active) return;
      fetch('/api/v1/family/links', {
        headers: { Authorization: `Bearer ${token}` },
      })
        .then((res) => (res.ok ? (res.json() as Promise<{ links?: LinkedChild[] }>) : { links: [] }))
        .then((json) => {
          if (active && Array.isArray(json.links)) {
            setLinkedChildren(json.links);
          }
        })
        .catch(() => {});
    });
    return () => {
      active = false;
    };
  }, []);

  const handleGenerateQr = async () => {
    const now = Date.now();
    const expiresAt = now + THREE_DAYS_MS;
    const token = crypto.randomUUID();
    const code = token.slice(0, 6).toUpperCase();
    const payload: QrPayload = {
      token: code,
      childName: currentUserName,
      createdAt: now,
      expiresAt,
    };

    const { default: QRCode } = await import('qrcode');
    const url = await QRCode.toDataURL(JSON.stringify(payload), {
      width: 220,
      margin: 2,
      color: { dark: '#111111', light: '#FFFFFF' },
    });

    setQrDataUrl(url);
    setShortCode(code);
    setQrExpiresAt(expiresAt);
    setScanStatus(null);

    const accessToken = await getToken();
    if (accessToken) {
      await fetch('/api/v1/family/links', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          action: 'register_code',
          pairing_code: code,
          child_name: currentUserName,
          expires_at: expiresAt,
        }),
      }).catch(() => {});
    }
  };

  const pairCodeWithBackend = async (code: string, fallbackName: string, fallbackExpires: number) => {
    const accessToken = await getToken();
    if (!accessToken) {
      setScanStatus('يرجى تسجيل الدخول أولاً لإتمام الربط العائلي.');
      return;
    }
    const res = await fetch('/api/v1/family/links', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        action: 'pair_code',
        pairing_code: code,
      }),
    });
    const json = (await res.json()) as { link?: LinkedChild; error?: string };
    if (!res.ok || !json.link) {
      setScanStatus(json.error || 'كود الربط غير موجود أو انتهت صلاحيته.');
      return;
    }
    const linked = json.link ?? {
      token: code,
      childName: fallbackName,
      lastPlace: 'لم تتم مشاركة موقع بعد',
      expiresAt: fallbackExpires,
    };
    setLinkedChildren((prev) => [linked, ...prev.filter((c) => c.token !== linked.token)]);
    setManualCode('');
    setScanStatus('تم ربط حساب الطفل بنجاح.');
  };

  const handleManualPair = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = manualCode.trim().toUpperCase();
    if (cleaned.length !== 6) {
      setScanStatus('يرجى إدخال كود ربط مكون من 6 أحرف أو أرقام.');
      return;
    }
    void pairCodeWithBackend(cleaned, `حساب طفل (${cleaned})`, Date.now() + THREE_DAYS_MS);
  };

  const handleScanImageFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setScanStatus('جاري قراءة رمز QR من الصورة...');

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = async () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          setScanStatus('تعذر معالجة الصورة.');
          return;
        }
        ctx.drawImage(img, 0, 0);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const { default: jsQR } = await import('jsqr');
        const decoded = jsQR(imageData.data, imageData.width, imageData.height);

        if (!decoded?.data) {
          setScanStatus('لم يتم العثور على رمز QR صالح في هذه الصورة.');
          return;
        }

        const result = validateFamilyQrPayload(decoded.data);
        if (!result.ok) {
          setScanStatus(result.error);
          return;
        }

        await pairCodeWithBackend(
          result.payload.token.slice(0, 6).toUpperCase(),
          result.payload.childName || 'طفل طريق',
          result.payload.expiresAt
        );
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleUnlink = async (token: string) => {
    setLinkedChildren((prev) => prev.filter((c) => c.token !== token));
    const accessToken = await getToken();
    if (accessToken) {
      await fetch(`/api/v1/family/links?code=${encodeURIComponent(token)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${accessToken}` },
      }).catch(() => {});
    }
  };

  return (
    <div className="liquid-glass space-y-6 rounded-3xl p-5">
      <div>
        <h3 className="text-lg font-extrabold">
          متابعة أماكن الأبناء عبر رمز QR (صالح لمدة 3 أيام)
        </h3>
        <p className="mt-1 text-sm opacity-80">
          يتم توليد رمز فريد مختلف في كل مرة بحد أقصى 3 أيام، مع إمكانية الربط
          بالكود أو مسح صورة الرمز من الجهاز مباشرة.
        </p>
      </div>

      {/* 3-Tab Linking Switcher */}
      <div
        role="tablist"
        aria-label="طرق ربط الحساب العائلي"
        className="grid grid-cols-3 gap-1.5 rounded-2xl bg-slate-100 p-1.5"
      >
        {(
          [
            { id: 'qr', label: 'رمز QR', Icon: QrCode },
            { id: 'otp', label: 'رمز مؤقت OTP', Icon: KeyRound },
            { id: 'manual', label: 'كود يدوي', Icon: Hash },
          ] as const
        ).map(({ id, label, Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(id)}
              className={`inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-extrabold transition ${
                active
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-700 hover:bg-white/70'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {activeTab === 'otp' ? (
        <FamilyOtpLinker
          onLinked={(childName) => {
            setLinkedChildren((prev) => [
              {
                token: `OTP-${Date.now()}`,
                childName,
                lastPlace: 'مرتبط عبر رمز OTP المؤقت',
                expiresAt: Date.now() + THREE_DAYS_MS,
              },
              ...prev,
            ]);
          }}
        />
      ) : (
      <div
        className={`grid grid-cols-1 gap-4 ${
          isChildUser ? '' : 'md:grid-cols-2'
        }`}
      >
        {/* Generate QR (Child device) */}
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-slate-900/10 bg-white/70 p-4 text-center text-slate-900">
          <button
            type="button"
            onClick={() => void handleGenerateQr()}
            className="liquid-sheen inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[#111111] px-4 text-sm font-extrabold text-white shadow-sm hover:bg-black"
          >
            {qrDataUrl ? (
              <RefreshCw className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <QrCode className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>{qrDataUrl ? 'توليد رمز QR جديد' : 'توليد رمز QR للربط'}</span>
          </button>

          {qrDataUrl && qrExpiresAt && (
            <div className="flex flex-col items-center gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={qrDataUrl}
                alt="رمز QR لربط حساب الطفل"
                className="h-44 w-44 rounded-xl border border-slate-300 bg-white p-2"
              />
              {shortCode && (
                <p className="rounded-lg bg-white px-3 py-1 text-xs font-extrabold tracking-widest text-slate-900 shadow-xs">
                  كود الربط: {shortCode}
                </p>
              )}
              <p className="text-xs font-bold text-emerald-900">
                صالح حتى: {new Date(qrExpiresAt).toLocaleDateString('ar-EG')} (3 أيام)
              </p>
              <a
                href={qrDataUrl}
                download="tareeq-family-qr.png"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold hover:bg-slate-100"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>حفظ صورة QR</span>
              </a>
            </div>
          )}
        </div>

        {/* Parent linking card (hidden if user is a child) */}
        {!isChildUser && (
          <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-900/10 bg-white/70 p-4 text-slate-900">
            <div>
              <h4 className="font-extrabold">ربط حساب الطفل</h4>
              <p className="mt-1 text-xs opacity-80">
                أدخل كود الربط المكون من 6 أحرف أو اختر صورة رمز QR المحفوظة على
                جهازك.
              </p>
            </div>

            <form onSubmit={handleManualPair} className="flex gap-2">
              <label htmlFor="manual-pair-code" className="sr-only">
                كود الربط المكون من 6 أحرف
              </label>
              <input
                id="manual-pair-code"
                type="text"
                maxLength={6}
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
                placeholder="كود من 6 أحرف..."
                className="min-h-[48px] flex-1 rounded-2xl border border-slate-900/15 bg-white/85 px-3 text-center text-sm font-bold tracking-widest uppercase"
              />
              <button
                type="submit"
                className="liquid-sheen inline-flex min-h-[48px] items-center gap-1.5 rounded-2xl bg-[#111111] px-4 text-xs font-extrabold text-white hover:bg-black"
              >
                <KeyRound className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>ربط بالكود</span>
              </button>
            </form>

            <label
              htmlFor="qr-image-upload"
              className="liquid-sheen liquid-glass-pill inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-2xl px-4 text-sm font-extrabold text-slate-900 hover:bg-white"
            >
              <Upload className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>مسح صورة QR من الجهاز</span>
            </label>
            <input
              id="qr-image-upload"
              type="file"
              accept="image/*"
              onChange={handleScanImageFile}
              className="sr-only"
            />

            {scanStatus && (
              <p role="status" className="text-xs font-bold text-emerald-900">
                {scanStatus}
              </p>
            )}
          </div>
        )}
      </div>
      )}

      {!isChildUser && linkedChildren.length > 0 && (
        <div className="space-y-2">
          <h4 className="font-extrabold">الحسابات المرتبطة ({linkedChildren.length}):</h4>
          {linkedChildren.map((child) => (
            <div
              key={child.token}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 text-sm"
            >
              <div>
                <p className="font-bold">{child.childName}</p>
                <p className="flex items-center gap-1 text-xs opacity-80">
                  <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>آخر مكان: {child.lastPlace}</span>
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-emerald-800">
                  ينتهي {new Date(child.expiresAt).toLocaleDateString('ar-EG')}
                </span>
                <button
                  type="button"
                  onClick={() => handleUnlink(child.token)}
                  aria-label={`إلغاء ربط ${child.childName}`}
                  className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-red-300 px-3 text-xs font-bold text-red-700 hover:bg-red-50"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>إلغاء الربط</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
