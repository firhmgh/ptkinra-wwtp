"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, ShieldAlert, CheckCircle2 } from "lucide-react";

export default function UbahSandiPage() {
  const router = useRouter();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          current_password: currentPassword,
          new_password: newPassword,
          confirm_password: confirmPassword,
        }),
      });
      const json = await res.json();
      if (res.ok && json.status) {
        setSuccess(true);
        setTimeout(() => {
          router.push("/");
          router.refresh();
        }, 1200);
      } else {
        setError(json.message || "Gagal memperbarui kata sandi.");
      }
    } catch {
      setError("Gagal menghubungi server.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-page px-4 py-10">
      <div className="card w-full max-w-md">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-tosca/20 text-brand flex items-center justify-center">
            <KeyRound className="w-5 h-5" />
          </div>
          <div>
            <div className="eyebrow">Keamanan Akun · SOP-BMRTI-04</div>
            <h1 className="text-xl font-bold text-ink">Ubah Kata Sandi</h1>
          </div>
        </div>

        <p className="text-xs text-muted mb-5">
          Untuk keamanan akun, Anda wajib mengganti kata sandi awal (<code className="text-ink">@Kinra2026</code>)
          dengan kata sandi kuat minimal 8 karakter (huruf besar, huruf kecil, angka, dan simbol).
        </p>

        {error && (
          <div
            className="flex items-start gap-2 p-3 rounded-smcard mb-4 text-xs font-semibold"
            style={{
              background: "color-mix(in srgb, var(--crit) 14%, transparent)",
              border: "1px solid color-mix(in srgb, var(--crit) 45%, transparent)",
              color: "var(--txt-bad)",
            }}
          >
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div
            className="flex items-start gap-2 p-3 rounded-smcard mb-4 text-xs font-semibold"
            style={{
              background: "color-mix(in srgb, var(--good) 14%, transparent)",
              border: "1px solid color-mix(in srgb, var(--good) 45%, transparent)",
              color: "var(--txt-good)",
            }}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>Kata sandi berhasil diperbarui. Mengalihkan ke Dashboard...</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="field-label">Kata Sandi Saat Ini</label>
            <input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="input"
              required
            />
          </div>
          <div>
            <label className="field-label">Kata Sandi Baru</label>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="input"
              required
            />
          </div>
          <div>
            <label className="field-label">Konfirmasi Kata Sandi Baru</label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="input"
              required
            />
          </div>
          <button type="submit" disabled={loading} className="btn btn-primary w-full">
            {loading ? "Menyimpan..." : "Simpan Kata Sandi Baru"}
          </button>
        </form>
      </div>
    </div>
  );
}
