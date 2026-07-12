import {
  LayoutDashboard,
  Mail,
  Calendar,
  CheckSquare,
  DollarSign,
  FileText,
  Cpu,
  LogOut,
  User,
  Sparkles,
} from "lucide-react";
import { User as FirebaseUser } from "firebase/auth";

interface SidebarProps {
  user: FirebaseUser;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  onLogout: () => void;
}

export default function Sidebar({ user, activeTab, setActiveTab, onLogout }: SidebarProps) {
  const menuItems = [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    { id: "emails", label: "Gmail Inbox", icon: Mail },
    { id: "calendar", label: "Calendar", icon: Calendar },
    { id: "tasks", label: "Task Manager", icon: CheckSquare },
    { id: "expenses", label: "Finance Hub", icon: DollarSign },
    { id: "notes", label: "Smart Notes", icon: FileText },
    { id: "automation", label: "Workflow Automation", icon: Cpu },
  ];

  return (
    <aside className="w-80 frosted-glass-sidebar text-slate-100 flex flex-col h-screen fixed top-0 left-0 z-20">
      {/* Brand Logo Header */}
      <div className="p-6 border-b border-slate-700 flex items-center gap-3">
        <div className="bg-gradient-to-tr from-blue-500 to-blue-600 p-2.5 rounded-xl shadow-lg shadow-blue-500/20">
          <Sparkles className="h-6 w-6 text-white animate-pulse" />
        </div>
        <div>
          <h1 className="text-lg font-bold tracking-tight text-white">
            Life Automation
          </h1>
          <p className="text-xs text-slate-400 font-medium">OS v1.2 Intelligence</p>
        </div>
      </div>

      {/* Navigation Tabs */}
      <nav className="flex-1 p-4 space-y-1.5 overflow-y-auto">
        {menuItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`w-full flex items-center gap-3.5 px-4 py-3 rounded-xl text-sm font-medium transition-all duration-300 group ${
                isActive
                  ? "bg-slate-800/50 text-white border-l-4 border-blue-500"
                  : "text-slate-400 hover:bg-slate-800/50 hover:text-white"
              }`}
            >
              <Icon
                className={`h-5 w-5 transition-transform duration-300 group-hover:scale-105 ${
                  isActive ? "text-blue-500" : "text-slate-400 group-hover:text-white"
                }`}
              />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Logged in User Profile Footer */}
      <div className="p-4 border-t border-slate-700 bg-slate-900/20 flex flex-col gap-3">
        <div className="flex items-center gap-3 px-2 py-1.5">
          {user.photoURL ? (
            <img
              src={user.photoURL}
              alt={user.displayName || "User Avatar"}
              className="h-10 w-10 rounded-xl object-cover ring-2 ring-blue-500/30"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="h-10 w-10 rounded-xl bg-slate-700 text-slate-400 font-bold ring-2 ring-blue-500/30">
              <User className="h-5 w-5" />
            </div>
          )}
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-white truncate">
              {user.displayName || "Personal AI Host"}
            </p>
            <p className="text-xs text-slate-400 truncate font-mono">
              {user.email || "active_user@life.os"}
            </p>
          </div>
        </div>

        <button
          onClick={onLogout}
          className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-medium text-slate-muted hover:text-rose-400 hover:bg-rose-400/10 hover:border-rose-400/20 transition-all duration-300"
        >
          <LogOut className="h-4 w-4" />
          <span>Sign Out</span>
        </button>
      </div>
    </aside>
  );
}