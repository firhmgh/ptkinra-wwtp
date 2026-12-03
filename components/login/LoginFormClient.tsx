"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertOctagon,
  Check,
  Eye,
  EyeOff,
  Lock,
  ShieldCheck,
  UserCheck,
  FolderKanban,
  Droplets,
  ClipboardCheck,
} from "lucide-react";

interface LoginFormClientProps {
  nextUrl?: string;
}

export function LoginFormClient({ nextUrl }: LoginFormClientProps) {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [isCaptchaChecked, setIsCaptchaChecked] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const safeNext =
    nextUrl && nextUrl.startsWith("/") && !nextUrl.startsWith("/login")
      ? nextUrl
      : "/";

  useEffect(() => {
    try {
      const savedRemember = localStorage.getItem("wwtp_remember_me") === "true";
      const savedId = localStorage.getItem("wwtp_remember_id") || "";
      if (savedRemember && savedId) {
        setIdentifier(savedId);
        setRemember(true);
      }
    } catch {}
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!identifier.trim()) {
      setErrorMessage("Silakan masukkan NIK SAP (Internal) atau Email Resmi (Tenant).");
      return;
    }
    if (!password) {
      setErrorMessage("Silakan masukkan Kata Sandi Anda.");
      return;
    }
    if (!isCaptchaChecked) {
      setErrorMessage('Silakan centang verifikasi "Saya bukan robot" untuk melanjutkan.');
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: identifier.trim(), password }),
      });
      const json = await res.json();

      if (res.ok && json.status) {
        try {
          if (remember) {
            localStorage.setItem("wwtp_remember_me", "true");
            localStorage.setItem("wwtp_remember_id", identifier.trim());
          } else {
            localStorage.removeItem("wwtp_remember_me");
            localStorage.removeItem("wwtp_remember_id");
          }
        } catch {}

        if (json.must_change_password) {
          router.push("/ubah-sandi");
        } else {
          router.push(safeNext);
        }
        router.refresh();
      } else {
        setErrorMessage(json.message || "NIK SAP / Email atau Kata Sandi salah.");
      }
    } catch {
      setErrorMessage("Gagal terhubung ke server autentikasi. Periksa koneksi Anda.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="desktop-split-wrapper">
      {/* Panel Kiri: Showcase Tosca KINRA */}
      <div className="login-left-panel">
        <div className="login-motif" aria-hidden="true">
          <span className="motif-jingga" />
          <span className="motif-merah" />
          <span className="motif-biru" />
          <span className="motif-tosca" />
        </div>

        <div className="relative z-10 flex items-center gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/brand/kinra-logo-tosca.png"
            alt="KINRA"
            className="w-[168px] h-auto"
          />
          <div>
            <div className="font-mono text-xs font-semibold tracking-[0.14em] uppercase">
              PT KAWASAN INDUSTRI NUSANTARA
            </div>
            <div className="text-xs opacity-85">
              Sei Mangkei Eco-Industrial Park • KEK Sei Mangkei
            </div>
          </div>
        </div>

        <div className="relative z-10 max-w-[460px] my-10">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/15 text-xs font-semibold mb-4">
            <span className="w-2 h-2 rounded-full bg-jingga animate-pulse" />
            Sistem Informasi Lingkungan &amp; WWTP PT KINRA
          </div>

          <h1 className="text-3xl xl:text-[34px] font-bold leading-tight tracking-tight mb-4">
            Dashboard WWTP &amp;{" "}
            <span className="border-b-[3px] border-jingga pb-0.5">
              Dokumen Lingkungan
            </span>
          </h1>
          <p className="text-sm opacity-90 leading-relaxed">
            Digitalisasi penuh Matriks 34 Langkah RKL-RPL Rinci, Satu Keranjang Review
            (Claim &amp; Lock), Segregation of Duty, Administrasi 5 Jenis Surat Resmi,
            Utilitas WTP/WWTP/Listrik, Laporan Semesteran, Checklist Audit, &amp; ISPU.
          </p>
        </div>

        <div className="relative z-10 grid grid-cols-1 xl:grid-cols-3 gap-4">
          <div className="bg-white/10 rounded-xl p-3.5 backdrop-blur-sm">
            <FolderKanban className="w-5 h-5 text-jingga mb-2" />
            <h4 className="text-xs font-bold mb-1">Matriks 34 Langkah &amp; SLA PP</h4>
            <p className="text-[11.5px] opacity-85">
              Pelacakan SLA 5–2–2–10 hari, Claim &amp; Lock atomik, dan SoD Ketua Tim.
            </p>
          </div>
          <div className="bg-white/10 rounded-xl p-3.5 backdrop-blur-sm">
            <Droplets className="w-5 h-5 text-jingga mb-2" />
            <h4 className="text-xs font-bold mb-1">Utilitas WTP, WWTP &amp; ISPU</h4>
            <p className="text-[11.5px] opacity-85">
              Rekap aktual air bersih, limbah, listrik, karyawan, &amp; kualitas udara kawasan.
            </p>
          </div>
          <div className="bg-white/10 rounded-xl p-3.5 backdrop-blur-sm">
            <ClipboardCheck className="w-5 h-5 text-jingga mb-2" />
            <h4 className="text-xs font-bold mb-1">Audit Paperless &amp; OneDrive</h4>
            <p className="text-[11.5px] opacity-85">
              Ceklis digital WWTP/Genset + PTP, arsip zero-deletion, &amp; 10 modul laporan.
            </p>
          </div>
        </div>
      </div>

      {/* Panel Kanan: Kartu Login */}
      <div className="desktop-right-panel">
        <div className="kgs-auth-card">
          <div className="lg:hidden flex flex-col items-center mb-5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/kinra-logo.png"
              alt="KINRA"
              className="w-36 h-auto mb-2"
            />
            <div className="w-11 h-[3px] rounded-full bg-gradient-to-r from-merah via-jingga to-tosca" />
          </div>

          <h2 className="text-2xl font-bold text-ink tracking-tight">Halaman Login</h2>
          <p className="text-xs text-muted mt-1 mb-5">
            Dashboard WWTP / IPAL PT Kawasan Industri Nusantara (Autentikasi Mandiri Tanpa SSO)
          </p>

          {errorMessage && (
            <div
              className="flex items-start gap-2.5 p-3 rounded-smcard mb-4 text-xs font-semibold"
              style={{
                background: "color-mix(in srgb, var(--crit) 14%, transparent)",
                border: "1px solid color-mix(in srgb, var(--crit) 45%, transparent)",
                color: "var(--txt-bad)",
              }}
              role="alert"
            >
              <AlertOctagon className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="field-label" htmlFor="login-identifier">
                NIK SAP (Internal) / Email Resmi (Tenant)
              </label>
              <div className="relative">
                <UserCheck className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="login-identifier"
                  type="text"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="Contoh: 22000016 atau hse.demo@unilever-smk.example"
                  className="input input-with-icon min-h-[48px]"
                  autoComplete="username"
                  required
                  autoFocus
                />
              </div>
            </div>

            <div>
              <label className="field-label" htmlFor="login-password">
                Kata Sandi
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="login-password"
                  type={showPw ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="input input-with-icon input-with-right-icon min-h-[48px]"
                  autoComplete="current-password"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center text-muted hover:text-ink"
                  aria-label="Tampilkan atau sembunyikan kata sandi"
                >
                  {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 cursor-pointer select-none text-xs text-ink-2">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  className="w-4 h-4 accent-tosca"
                />
                <span>Ingat Saya</span>
              </label>
              <span className="text-[11px] font-mono text-muted">Sandi awal DEMO: @Kinra2026</span>
            </div>

            {/* Kotak Verifikasi Aman PT KINRA (Default false sesuai PRD) */}
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => setIsCaptchaChecked((c) => !c)}
                className="w-full max-w-[320px] h-[72px] rounded-smcard bg-surface-2 border border-[var(--line-2)] px-4 flex items-center justify-between cursor-pointer select-none text-left"
                aria-pressed={isCaptchaChecked}
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`w-7 h-7 rounded border flex items-center justify-center transition-colors ${
                      isCaptchaChecked
                        ? "bg-good border-good text-white"
                        : "bg-surface border-[var(--line-2)]"
                    }`}
                  >
                    {isCaptchaChecked && <Check className="w-4 h-4" />}
                  </span>
                  <span className="text-xs font-semibold text-ink">Saya bukan robot</span>
                </div>
                <div className="flex flex-col items-center">
                  <ShieldCheck className="w-6 h-6 text-tosca" />
                  <span className="text-[9px] font-semibold text-muted">Verifikasi Aman</span>
                  <span className="text-[8px] text-muted">PT KINRA</span>
                </div>
              </button>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="btn-kgs-submit disabled:opacity-60"
            >
              {isLoading ? "Memverifikasi..." : "Masuk Ke Sistem"}
            </button>
          </form>

          <div className="mt-5 pt-4 border-t border-[var(--line)] text-center text-[11.5px] text-muted">
            <ShieldCheck className="w-3.5 h-3.5 inline text-txt-good mr-1" />
            Login mandiri NIK SAP / Email Tenant terenkripsi (scrypt + JWT HttpOnly). Akun &amp;
            reset sandi dikelola Administrator BMRTI/IT.
          </div>
        </div>
      </div>
    </div>
  );
}
