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
  PanelLeftClose,
  PanelLeftOpen,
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
          badge: user.role !== "tenant" && openBucketCount > 0 ? openBucketCount : undefined,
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
        <div
          className="flex items-center justify-between px-4 py-4 shrink-0"
          style={{ background: "var(--tosca)", color: "var(--on-tosca)" }}
        >
          {!collapsed ? (
            <div className="min-w-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/brand/kinra-logo-tosca.png"
                alt="KINRA"
                className="w-[152px] h-auto"
              />
              <div className="font-mono text-[10px] uppercase tracking-[0.14em] opacity-90 mt-1">
                DASHBOARD WWTP · IPAL
              </div>
            </div>
          ) : (
            <span className="font-mono font-bold text-sm tracking-tight mx-auto">WWTP</span>
          )}
          <button
            type="button"
            onClick={toggleSidebar}
            className="w-8 h-8 rounded-lg flex items-center justify-center bg-white/10 hover:bg-white/20 text-white shrink-0"
            aria-label={collapsed ? "Buka sidebar" : "Ciutkan sidebar"}
          >
            {collapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
        </div>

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
                        {!collapsed && (
                          <>
                            <span className="truncate flex-1">{item.label}</span>
                            {item.badge !== undefined && (
                              <span className="nav-badge">{item.badge}</span>
                            )}
                          </>
                        )}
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
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-mono font-semibold bg-[color-mix(in_srgb,var(--jingga)_18%,transparent)] text-warn border border-[color-mix(in_srgb,var(--jingga)_45%,transparent)]">
              MODE DEMO
            </span>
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
