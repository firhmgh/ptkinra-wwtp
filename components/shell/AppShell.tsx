"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  FolderKanban,
  Activity,
  Mail,
  Building2,
  Droplets,
  FileCheck2,
  ClipboardCheck,
  Wind,
  FileBarChart2,
  Archive,
  ShieldCheck,
  Users,
  SlidersHorizontal,
  Bell,
  LogOut,
  KeyRound,
  AlertTriangle,
} from "lucide-react";
import type { SessionUser, UserRole } from "@/lib/types";
import { ROLE_LABELS } from "@/lib/format";
import { ThemeToggle } from "@/components/kinra/ThemeToggle";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: UserRole[] | "all";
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
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [idleWarning, setIdleWarning] = useState(false);

  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem("wwtp-sidebar-ciut") === "1");
    } catch {}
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
    } catch {}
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
        { href: "/", label: "Dashboard WWTP", icon: LayoutDashboard, roles: "all" },
        {
          href: "/rkl-rpl",
          label: user.role === "tenant" ? "Pengajuan RKL-RPL Saya" : "RKL-RPL & Keranjang",
          icon: FolderKanban,
          roles: "all",
        },
        { href: "/monitoring", label: "Monitoring 34 Langkah", icon: Activity, roles: "all" },
        { href: "/surat-resmi", label: "Surat Resmi (5 Jenis)", icon: Mail, roles: "all" },
      ],
    },
    {
      title: "Operasional & Tenant",
      items: [
        {
          href: "/tenant",
          label: "Direktori Tenant",
          icon: Building2,
          roles: ["superadmin_it", "bmrti_it", "kasubag_ipal", "reviewer", "ketua_tim", "manajemen", "pemasaran", "spi"],
        },
        {
          href: "/utilitas",
          label: "Utilitas WTP/WWTP/Listrik",
          icon: Droplets,
          roles: ["superadmin_it", "bmrti_it", "kasubag_ipal", "reviewer", "ketua_tim", "manajemen", "pemasaran", "spi"],
        },
        { href: "/laporan-semester", label: "Laporan Semesteran", icon: FileCheck2, roles: "all" },
        {
          href: "/checklist-audit",
          label: "Checklist Audit & PTP",
          icon: ClipboardCheck,
          roles: ["superadmin_it", "bmrti_it", "kasubag_ipal", "reviewer", "ketua_tim", "manajemen", "spi"],
        },
        { href: "/ispu", label: "Kualitas Udara ISPU", icon: Wind, roles: "all" },
      ],
    },
    {
      title: "Laporan & Arsip",
      items: [
        { href: "/laporan", label: "10 Modul Laporan", icon: FileBarChart2, roles: "all" },
        {
          href: "/arsip-dokumen",
          label: "Arsip & OneDrive",
          icon: Archive,
          roles: ["superadmin_it", "bmrti_it", "kasubag_ipal", "reviewer", "ketua_tim", "tenant", "manajemen", "spi"],
        },
        {
          href: "/audit-trail",
          label: "Audit Trail Immutable",
          icon: ShieldCheck,
          roles: ["superadmin_it", "bmrti_it", "kasubag_ipal", "ketua_tim", "manajemen", "spi"],
        },
      ],
    },
    {
      title: "Pengaturan",
      items: [
        {
          href: "/pengaturan/pengguna",
          label: "Pengguna & Review Akses",
          icon: Users,
          roles: ["superadmin_it", "bmrti_it"],
        },
        {
          href: "/pengaturan/master",
          label: "Master 34 Langkah & Status",
          icon: SlidersHorizontal,
          roles: ["superadmin_it", "bmrti_it", "kasubag_ipal"],
        },
        { href: "/ubah-sandi", label: "Ubah Kata Sandi", icon: KeyRound, roles: "all" },
      ],
    },
  ];

  const isVisible = (roles: UserRole[] | "all") =>
    roles === "all" || roles.includes(user.role);

  return (
    <div className="min-h-screen flex bg-page text-ink">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex flex-col sticky top-0 h-screen bg-surface border-r border-[var(--line)] transition-all duration-200 z-30 no-print ${
          collapsed ? "w-16" : "w-[248px]"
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
            const items = grp.items.filter((it) => isVisible(it.roles));
            if (items.length === 0) return null;
            return (
              <div key={grp.title}>
                {!collapsed && (
                  <div className="eyebrow px-2.5 mb-1.5 text-[10px]">{grp.title}</div>
                )}
                <div className="space-y-0.5">
                  {items.map((item) => {
                    const active =
                      item.href === "/"
                        ? pathname === "/"
                        : pathname === item.href || pathname.startsWith(`${item.href}/`);
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        title={collapsed ? item.label : undefined}
                        className={`flex items-center gap-2.5 min-h-[40px] px-2.5 rounded-[10px] text-[13px] font-semibold transition-all relative ${
                          active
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
                          className={`w-[18px] h-[18px] shrink-0 ${
                            active ? "text-brand" : "text-muted"
                          }`}
                        />
                        {!collapsed && <span className="truncate flex-1">{item.label}</span>}
                      </Link>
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
            <Link
              href="/notifikasi"
              className="icon-btn relative"
              aria-label="Notifikasi"
              title="Notifikasi"
            >
              <Bell className="w-4 h-4" />
              {unreadNotifications > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-jingga text-[#2b1d00] text-[10px] font-bold flex items-center justify-center">
                  {unreadNotifications}
                </span>
              )}
            </Link>
            <ThemeToggle />
            <div className="hidden md:flex items-center gap-2.5 pl-2 ml-1 border-l border-[var(--line)]">
              <div className="w-9 h-9 rounded-full bg-tosca text-white font-bold text-xs flex items-center justify-center shrink-0">
                {user.full_name
                  .split(" ")
                  .slice(0, 2)
                  .map((w) => w[0])
                  .join("")
                  .toUpperCase()}
              </div>
              <div className="leading-tight max-w-[190px]">
                <div className="text-xs font-bold text-ink truncate">{user.full_name}</div>
                <div className="text-[11px] text-muted truncate">
                  {ROLE_LABELS[user.role]} · {user.nik_sap || user.email}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="icon-btn"
              title="Keluar dari sistem"
              aria-label="Keluar"
            >
              <LogOut className="w-4 h-4" />
            </button>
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

        {/* Content */}
        <main className="flex-1 w-full max-w-[1400px] mx-auto px-4 lg:px-9 pt-6 pb-24 lg:pb-14">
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
          { href: "/surat-resmi", label: "Surat", icon: Mail },
          { href: "/laporan", label: "Laporan", icon: FileBarChart2 },
          { href: "/ispu", label: "ISPU", icon: Wind },
        ].map((tab) => {
          const active = tab.href === "/" ? pathname === "/" : pathname.startsWith(tab.href);
          const Icon = tab.icon;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10.5px] font-semibold min-w-[56px] min-h-[44px] ${
                active ? "text-brand" : "text-muted"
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
