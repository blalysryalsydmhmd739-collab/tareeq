'use client';

import React, { useState } from 'react';
import jsQR from 'jsqr';
import QRCode from 'qrcode';
import { Download, MapPin, QrCode, RefreshCw, Upload } from 'lucide-react';

const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;

interface QrPayload {
  token: string;
  childName: string;
  createdAt: number;
  expiresAt: number;
}

interface LinkedChild {
  token: string;
  childName: string;
  lastPlace: string;
  expiresAt: number;
}

export function FamilyQrLinker({ currentUserName }: { currentUserName: string }) {
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [qrExpiresAt, setQrExpiresAt] = useState<number | null>(null);
  const [scanStatus, setScanStatus] = useState<string | null>(null);
  const [linkedChildren, setLinkedChildren] = useState<LinkedChild[]>([]);

  const handleGenerateQr = async () => {
    const now = Date.now();
    const expiresAt = now + THREE_DAYS_MS;
    const payload: QrPayload = {
      token: crypto.randomUUID(),
      childName: currentUserName,
      createdAt: now,
      expiresAt,
    };

    const url = await QRCode.toDataURL(JSON.stringify(payload), {
      width: 220,
      margin: 2,
      color: { dark: '#0B4F4A', light: '#FFFFFF' },
    });

    setQrDataUrl(url);
    setQrExpiresAt(expiresAt);
    setScanStatus(null);
  };

  const handleScanImageFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setScanStatus('جاري قراءة رمز QR من الصورة...');

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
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
        const decoded = jsQR(imageData.data, imageData.width, imageData.height);

        if (!decoded?.data) {
          setScanStatus('لم يتم العثور على رمز QR صالح في هذه الصورة.');
          return;
        }

        try {
          const parsed = JSON.parse(decoded.data) as QrPayload;
          if (!parsed.token || !parsed.expiresAt) {
            setScanStatus('رمز QR غير تابع لمنصة طريق.');
            return;
          }
          if (Date.now() > parsed.expiresAt) {
            setScanStatus('انتهت صلاحية رمز QR (الحد الأقصى 3 أيام). يرجى توليد رمز جديد.');
            return;
          }

          setLinkedChildren((prev) => [
            {
              token: parsed.token,
              childName: parsed.childName || 'طفل طريق',
              lastPlace: 'مكتبة الإسكندرية (مجهز بالكامل)',
              expiresAt: parsed.expiresAt,
            },
            ...prev.filter((c) => c.token !== parsed.token),
          ]);
          setScanStatus('تم ربط حساب الطفل بنجاح عبر رمز QR!');
        } catch {
          setScanStatus('صيغة رمز QR غير صالحة.');
        }
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-6 rounded-2xl border-2 border-slate-300 p-5">
      <div>
        <h3 className="text-lg font-extrabold">
          متابعة أماكن الأبناء عبر رمز QR (صالح لمدة 3 أيام)
        </h3>
        <p className="mt-1 text-sm opacity-80">
          يتم توليد رمز فريد مختلف في كل مرة بحد أقصى 3 أيام، مع إمكانية مسح صورة
          الرمز من الجهاز مباشرة حتى لو كانت الكاميرا معطلة.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* Generate QR (Child device) */}
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-center text-slate-900">
          <button
            type="button"
            onClick={() => void handleGenerateQr()}
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-800 px-4 text-sm font-bold text-white hover:bg-emerald-900"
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

        {/* Scan QR from device image (Parent device) */}
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-slate-900">
          <div>
            <h4 className="font-extrabold">ربط حساب الطفل (مسح من الجهاز)</h4>
            <p className="mt-1 text-xs opacity-80">
              اختر صورة رمز QR المحفوظة على جهازك لقراءتها فوراً دون الحاجة للكاميرا.
            </p>
          </div>

          <label
            htmlFor="qr-image-upload"
            className="inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-emerald-800 bg-white px-4 text-sm font-bold text-emerald-900 hover:bg-emerald-50"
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
      </div>

      {linkedChildren.length > 0 && (
        <div className="space-y-2">
          <h4 className="font-extrabold">الحسابات المرتبطة:</h4>
          {linkedChildren.map((child) => (
            <div
              key={child.token}
              className="flex items-center justify-between rounded-xl border border-slate-200 p-3 text-sm"
            >
              <div>
                <p className="font-bold">{child.childName}</p>
                <p className="flex items-center gap-1 text-xs opacity-80">
                  <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>آخر مكان: {child.lastPlace}</span>
                </p>
              </div>
              <span className="text-xs font-bold text-emerald-800">
                ينتهي {new Date(child.expiresAt).toLocaleDateString('ar-EG')}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
