"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  LayoutDashboard,
  FolderKanban,
  BookOpen,
  ShieldCheck,
  Users,
  LogOut,
  KeyRound,
  AlertTriangle,
} from "lucide-react";
import type { SessionUser } from "@/lib/types";
import { ROLE_LABELS } from "@/lib/format";
import { canAccessRoute } from "@/lib/auth/rbac";
import { ThemeToggle } from "@/components/kinra/ThemeToggle";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  rklTab?: string;
  badge?: number;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

interface AppShellProps {
  user: SessionUser;
  unreadNotifications?: number;
  openBucketCount?: number;
  pageTitle?: string;
  eyebrow?: string;
  children: React.ReactNode;
}

export function AppShell({
  user,
  unreadNotifications = 0,
  openBucketCount = 0,
  pageTitle,
  eyebrow,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [idleWarning, setIdleWarning] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!profileOpen) return;
    const onDown = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setProfileOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [profileOpen]);
  const [rklCounts, setRklCounts] = useState<{
    semua: number;
    open: number;
    mine: number;
    ketua: number;
    returned: number;
    done: number;
  } | null>(null);

  const currentTab = pathname === "/rkl-rpl" ? searchParams.get("tab") || "semua" : "";

  useEffect(() => {
    if (!canAccessRoute(user.role, "/rkl-rpl")) return;
    let active = true;
    fetch("/api/rkl-rpl", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!active || !json?.status || !Array.isArray(json.data)) return;
        const rows = json.data as Array<{ status: string; locked_by_user_id: string | null }>;
        setRklCounts({
          semua: rows.length,
          open: rows.filter((r) => r.status === "menunggu_reviewer" || r.status === "revisi_dikirim").length,
          mine: rows.filter((r) => r.locked_by_user_id === user.id && !["disetujui", "selesai"].includes(r.status)).length,
          ketua: rows.filter((r) => r.status === "menunggu_ketua_tim").length,
          returned: rows.filter((r) => r.status === "perlu_perbaikan").length,
          done: rows.filter((r) => r.status === "disetujui" || r.status === "selesai").length,
        });
      })
      .catch(() => { });
    return () => {
      active = false;
    };
  }, [user.id, user.role, pathname]);

  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem("wwtp-sidebar-ciut") === "1");
    } catch { }
  }, []);

  // Idle timeout 10 menit (peringatan pada menit ke-9)
  useEffect(() => {
    let warnTimer: ReturnType<typeof setTimeout>;
    let logoutTimer: ReturnType<typeof setTimeout>;

    const resetTimers = () => {
      setIdleWarning(false);
      clearTimeout(warnTimer);
      clearTimeout(logoutTimer);
      warnTimer = setTimeout(() => setIdleWarning(true), 9 * 60 * 1000);
      logoutTimer = setTimeout(async () => {
        await fetch("/api/auth/logout", { method: "POST" });
        router.push("/login");
      }, 10 * 60 * 1000);
    };

    const events = ["mousemove", "keydown", "click", "scroll"];
    events.forEach((ev) => window.addEventListener(ev, resetTimers, { passive: true }));
    resetTimers();
    return () => {
      events.forEach((ev) => window.removeEventListener(ev, resetTimers));
      clearTimeout(warnTimer);
      clearTimeout(logoutTimer);
    };
  }, [router]);

  const toggleSidebar = () => {
    const next = !collapsed;
    setCollapsed(next);
    try {
      localStorage.setItem("wwtp-sidebar-ciut", next ? "1" : "0");
    } catch { }
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  const groups: NavGroup[] = [
    {
      title: "Utama",
      items: [
        { href: "/", label: "Dashboard", icon: LayoutDashboard },
      ],
    },
    {
      title: "RKL-RPL",
      items:
        user.role === "tenant"
          ? [
              { href: "/rkl-rpl", label: "Pengajuan Saya", icon: FolderKanban, rklTab: "semua", badge: rklCounts?.semua },
              { href: "/rkl-rpl?tab=open", label: "Menunggu Pemeriksaan", icon: FolderKanban, rklTab: "open", badge: rklCounts?.open },
              { href: "/rkl-rpl?tab=ketua", label: "Menunggu Ketua", icon: FolderKanban, rklTab: "ketua", badge: rklCounts?.ketua },
              { href: "/rkl-rpl?tab=returned", label: "Dikembalikan", icon: FolderKanban, rklTab: "returned", badge: rklCounts?.returned },
              { href: "/rkl-rpl?tab=done", label: "Undangan Sidang", icon: FolderKanban, rklTab: "done", badge: rklCounts?.done },
            ]
          : [
              { href: "/rkl-rpl", label: "Semua", icon: FolderKanban, rklTab: "semua", badge: rklCounts?.semua },
              { href: "/rkl-rpl?tab=open", label: "Menunggu Pemeriksaan", icon: FolderKanban, rklTab: "open", badge: rklCounts?.open },
              { href: "/rkl-rpl?tab=mine", label: "Tugas Saya", icon: FolderKanban, rklTab: "mine", badge: rklCounts?.mine },
              { href: "/rkl-rpl?tab=ketua", label: "Menunggu Ketua", icon: FolderKanban, rklTab: "ketua", badge: rklCounts?.ketua },
              { href: "/rkl-rpl?tab=returned", label: "Dikembalikan", icon: FolderKanban, rklTab: "returned", badge: rklCounts?.returned },
              { href: "/rkl-rpl?tab=done", label: "Undangan Sidang", icon: FolderKanban, rklTab: "done", badge: rklCounts?.done },
            ],
    },
    {
      title: "Pengaturan & Bantuan",
      items: [
        { href: "/audit-trail", label: "Audit SPI", icon: ShieldCheck },
        { href: "/pengaturan/pengguna", label: "Manajemen Pengguna", icon: Users },
        { href: "/panduan", label: "Panduan Pengguna", icon: BookOpen },
      ],
    },
  ];

  const isVisible = (href: string) => canAccessRoute(user.role, href.split("?")[0]);

  return (
    <div className="min-h-screen flex bg-page text-ink">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex flex-col sticky top-0 h-screen bg-surface border-r border-[var(--line)] transition-all duration-200 z-30 no-print ${collapsed ? "w-16" : "w-[248px]"
          }`}
      >
        {/* Brand Block Tosca */}
        {collapsed ? (
          <div className="bg-[var(--tosca)] h-16 px-2 flex items-center justify-center shrink-0">
            <button
              type="button"
              onClick={toggleSidebar}
              title="Buka sidebar"
              aria-label="Buka sidebar"
              className="w-12 h-10 flex items-center justify-center rounded-[10px] hover:bg-white/10 transition-colors"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/brand/kinra-logo-tosca.png"
                alt="KINRA"
                width={44}
                height={17}
                className="h-auto w-[44px]"
              />
            </button>
          </div>
        ) : (
          <div className="bg-[var(--tosca)] px-4 py-3.5 flex flex-col justify-between shrink-0">
            <div className="flex items-start justify-between gap-2">
              <Link
                href="/"
                className="block min-w-0 hover:opacity-90 transition-opacity"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/brand/kinra-logo-tosca.png"
                  alt="PT KINRA"
                  width={156}
                  height={62}
                  className="object-contain w-[144px] h-auto"
                />
              </Link>
              <button
                type="button"
                onClick={toggleSidebar}
                title="Ciutkan sidebar"
                aria-label="Ciutkan sidebar"
                className="w-8 h-8 -mr-1.5 -mt-1 hidden lg:flex items-center justify-center rounded-[10px] text-white opacity-85 hover:opacity-100 hover:bg-white/15 transition-colors shrink-0"
              >
                <svg
                  className="w-4 h-4"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={1.75}
                  aria-hidden="true"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M18.75 19.5l-7.5-7.5 7.5-7.5m-6 15L5.25 12l7.5-7.5"
                  />
                </svg>
              </button>
            </div>
            <p className="mt-2 font-mono text-[9.5px] font-medium tracking-[0.12em] text-white/95 uppercase truncate">
              DASHBOARD WWTP &middot; IPAL PT KINRA
            </p>
          </div>
        )}

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-4">
          {groups.map((grp) => {
            const items = grp.items.filter((it) => isVisible(it.href));
            if (items.length === 0) return null;
            return (
              <div key={grp.title}>
                {!collapsed && (
                  <div className="eyebrow px-2.5 mb-1.5 text-[10px]">{grp.title}</div>
                )}
                <div className="space-y-0.5">
                  {items.map((item) => {
                    const active = item.rklTab
                      ? pathname === "/rkl-rpl" && currentTab === item.rklTab
                      : item.href === "/"
                      ? pathname === "/"
                      : pathname === item.href || pathname.startsWith(`${item.href}/`);
                    const Icon = item.icon;
                    return (
                      <div key={item.href}>
                        <Link
                          href={item.href}
                          aria-current={active ? "page" : undefined}
                          title={collapsed ? item.label : undefined}
                          className={`flex items-center gap-2.5 min-h-[40px] px-2.5 rounded-[10px] text-[13px] font-semibold transition-all relative ${active
                            ? "text-ink"
                            : "text-ink-2 hover:bg-surface-2 hover:text-ink"
                            }`}
                          style={
                            active
                              ? {
                                background:
                                  "linear-gradient(90deg, color-mix(in srgb, var(--brand) 16%, transparent), color-mix(in srgb, var(--brand) 2%, transparent))",
                                borderLeft: "3px solid var(--brand)",
                              }
                              : undefined
                          }
                        >
                          <Icon
                            className={`w-[18px] h-[18px] shrink-0 ${active ? "text-brand" : "text-muted"
                              }`}
                          />
                          {!collapsed && <span className="truncate flex-1">{item.label}</span>}
                          {!collapsed && item.badge !== undefined && (
                            <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded-full leading-none shrink-0 bg-[#dc2626] text-white">
                              {item.badge}
                            </span>
                          )}
                        </Link>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        {/* Footer periode */}
        {!collapsed && (
          <div className="p-3 border-t border-[var(--line)] text-[11px] text-muted">
            <div className="font-mono uppercase text-[10px] text-brand">KEK Sei Mangkei</div>
            <div>Periode Aktif: S2 2026</div>
          </div>
        )}
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar Sticky */}
        <header
          className="sticky top-0 h-16 px-4 lg:px-8 flex items-center justify-between border-b border-[var(--line)] z-20 no-print"
          style={{
            background: "var(--topbar-bg)",
            backdropFilter: "blur(16px)",
          }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="lg:hidden font-mono text-xs font-bold text-brand">KINRA WWTP</div>
            <div className="hidden sm:flex items-center gap-2 text-xs text-muted truncate">
              <span>Dashboard WWTP PT KINRA</span>
              {eyebrow && (
                <>
                  <span>/</span>
                  <span className="text-ink font-semibold truncate">{eyebrow}</span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <div ref={profileRef} className="relative pl-2 ml-1 border-l border-[var(--line)]">
              <button
                type="button"
                onClick={() => setProfileOpen((v) => !v)}
                aria-expanded={profileOpen}
                aria-haspopup="menu"
                aria-label="Menu profil pengguna"
                className="flex items-center gap-2.5 rounded-[10px] px-1.5 py-1 hover:bg-surface-2 transition-colors text-left"
              >
                <div className="w-9 h-9 rounded-full bg-tosca text-white font-bold text-xs flex items-center justify-center shrink-0">
                  {user.full_name
                    .split(" ")
                    .slice(0, 2)
                    .map((w) => w[0])
                    .join("")
                    .toUpperCase()}
                </div>
                <div className="hidden md:block leading-tight max-w-[190px]">
                  <div className="text-xs font-bold text-ink truncate">{user.full_name}</div>
                  <div className="text-[11px] text-muted truncate">
                    {ROLE_LABELS[user.role]} · {user.nik_sap || user.email}
                  </div>
                </div>
              </button>

              {profileOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-64 rounded-[12px] bg-surface border border-[var(--line)] shadow-xl py-2 z-50"
                >
                  <div className="px-3.5 py-2 border-b border-[var(--line)]">
                    <div className="text-xs font-bold text-ink truncate">{user.full_name}</div>
                    <div className="text-[11px] text-muted truncate mt-0.5">
                      {ROLE_LABELS[user.role]}
                    </div>
                    <div className="font-mono text-[10.5px] text-muted truncate mt-0.5">
                      {user.nik_sap || user.email}
                    </div>
                  </div>
                  <div className="py-1 px-1.5 space-y-0.5">
                    <Link
                      href="/ubah-sandi"
                      role="menuitem"
                      onClick={() => setProfileOpen(false)}
                      className="flex items-center gap-2.5 px-2.5 py-2 rounded-[8px] text-xs font-semibold text-ink-2 hover:bg-surface-2 hover:text-ink transition-colors"
                    >
                      <KeyRound className="w-4 h-4 text-brand shrink-0" />
                      <span>Ubah Kata Sandi</span>
                    </Link>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setProfileOpen(false);
                        handleLogout();
                      }}
                      className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[8px] text-xs font-semibold text-[var(--txt-bad)] hover:bg-surface-2 transition-colors text-left"
                    >
                      <LogOut className="w-4 h-4 shrink-0" />
                      <span>Keluar dari Sistem</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {idleWarning && (
          <div className="bg-[color-mix(in_srgb,var(--warn)_18%,var(--surface))] border-b border-warn px-6 py-2.5 flex items-center justify-between gap-3 text-xs no-print">
            <div className="flex items-center gap-2 text-ink">
              <AlertTriangle className="w-4 h-4 text-warn shrink-0" />
              <span>Sesi Anda akan berakhir dalam 60 detik karena tidak ada aktivitas. Gerakkan kursor untuk melanjutkan.</span>
            </div>
          </div>
        )}

        {/* Content — Full-width horizontal layout */}
        <main className="flex-1 w-full px-4 lg:px-7 pt-5 pb-20 lg:pb-10">
          {(pageTitle || eyebrow) && (
            <div className="mb-6 no-print">
              {eyebrow && <div className="eyebrow mb-1">{eyebrow}</div>}
              {pageTitle && (
                <h1 className="text-2xl lg:text-[28px] font-semibold tracking-tight text-ink leading-tight">
                  {pageTitle}
                </h1>
              )}
            </div>
          )}
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 h-14 bg-surface border-t border-[var(--line)] flex items-center justify-around px-2 z-30 no-print"
        aria-label="Navigasi bawah"
      >
        {[
          { href: "/", label: "Beranda", icon: LayoutDashboard },
          { href: "/rkl-rpl", label: "RKL-RPL", icon: FolderKanban },
          { href: "/panduan", label: "Panduan", icon: BookOpen },
        ]
          .filter((tab) => isVisible(tab.href))
          .slice(0, 4)
          .map((tab) => {
            const active = tab.href === "/" ? pathname === "/" : pathname.startsWith(tab.href);
            const Icon = tab.icon;
            return (
              <Link
                key={tab.href}
                href={tab.href}
                className={`flex flex-col items-center justify-center gap-0.5 text-[10.5px] font-semibold min-w-[56px] min-h-[44px] ${active ? "text-brand" : "text-muted"
                  }`}
              >
                <Icon className="w-5 h-5" />
                <span>{tab.label}</span>
              </Link>
            );
          })}
      </nav>
    </div>
  );
}
