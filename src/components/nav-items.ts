import {
  LayoutDashboard,
  Truck,
  Wallet,
  Receipt,
  Building2,
  FolderOpen,
  BarChart3,
  ShieldCheck,
  Settings,
  ClipboardList,
  Users,
  FileQuestion,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  /** Marks future-brokerage stubs so the UI can label them clearly. */
  stub?: boolean;
}

export interface NavGroup {
  title: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    title: "Operations",
    items: [
      { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
      { label: "Active Loads", href: "/loads", icon: Truck },
      { label: "Settlements", href: "/settlements", icon: Wallet },
      { label: "Invoicing", href: "/invoicing", icon: Receipt },
      { label: "Brokers", href: "/brokers", icon: Building2 },
      { label: "Documents", href: "/documents", icon: FolderOpen },
      { label: "Reports", href: "/reports", icon: BarChart3 },
      { label: "Compliance", href: "/compliance", icon: ShieldCheck },
      { label: "Settings", href: "/settings", icon: Settings },
    ],
  },
  {
    title: "Future Brokerage",
    items: [
      { label: "Loads Board", href: "/brokerage/loads-board", icon: ClipboardList, stub: true },
      { label: "Carriers", href: "/brokerage/carriers", icon: Users, stub: true },
      { label: "Shipper Quote Portal", href: "/brokerage/shipper-quotes", icon: FileQuestion, stub: true },
    ],
  },
];
