import { ReactNode } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { NavLink } from "@/components/NavLink";
import { Button } from "@/components/ui/button";
import {
  SidebarProvider,
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import {
  LayoutDashboard, Heart, Truck, Users, ShieldCheck,
  PlusCircle, ListChecks, Package, ClipboardList,
  BarChart3, Activity, LogOut, UserCircle, MapPin,
} from "lucide-react";
import { useNavigate } from "react-router-dom";

const menuByRole: Record<string, { title: string; url: string; icon: any }[]> = {
  donor: [
    { title: "Dashboard", url: "/dashboard", icon: LayoutDashboard },
    { title: "Post Donation", url: "/dashboard/donate", icon: PlusCircle },
    { title: "My Donations", url: "/dashboard/my-donations", icon: Heart },
  ],
  volunteer: [
    { title: "Dashboard", url: "/dashboard", icon: LayoutDashboard },
    { title: "Available Tasks", url: "/dashboard/available", icon: Package },
    { title: "My Tasks", url: "/dashboard/my-tasks", icon: ListChecks },
  ],
  beneficiary: [
    { title: "Dashboard", url: "/dashboard", icon: LayoutDashboard },
    { title: "Browse Donations", url: "/dashboard/browse", icon: Package },
    { title: "My Requests", url: "/dashboard/my-requests", icon: ClipboardList },
    { title: "My Locations", url: "/dashboard/my-locations", icon: MapPin },
  ],
  admin: [
    { title: "Dashboard", url: "/dashboard", icon: LayoutDashboard },
    { title: "Users", url: "/dashboard/users", icon: Users },
    { title: "All Donations", url: "/dashboard/all-donations", icon: Heart },
    { title: "Analytics", url: "/dashboard/analytics", icon: BarChart3 },
    { title: "Activity Logs", url: "/dashboard/logs", icon: Activity },
  ],
};

const roleLabels: Record<string, { label: string; icon: any }> = {
  donor: { label: "Donor", icon: Heart },
  volunteer: { label: "Volunteer", icon: Truck },
  beneficiary: { label: "Beneficiary", icon: Users },
  admin: { label: "Admin", icon: ShieldCheck },
};

export function DashboardLayout({ children }: { children: ReactNode }) {
  const { userRole, user, signOut } = useAuth();
  const navigate = useNavigate();
  const role = userRole ?? "donor";
  const items = menuByRole[role] ?? menuByRole.donor;
  const roleInfo = roleLabels[role] ?? roleLabels.donor;

  const handleSignOut = async () => {
    await signOut();
    navigate("/");
  };

  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full">
        <Sidebar className="border-r">
          <div className="flex h-16 items-center gap-2 border-b px-4">
            <span className="text-lg font-bold text-sidebar-primary">📦 ShareShelf</span>
          </div>
          <SidebarContent>
            <SidebarGroup>
              <SidebarGroupLabel className="flex items-center gap-2">
                <roleInfo.icon className="h-4 w-4" />
                {roleInfo.label} Menu
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {items.map((item) => (
                    <SidebarMenuItem key={item.title}>
                      <SidebarMenuButton asChild>
                        <NavLink to={item.url} end className="hover:bg-sidebar-accent" activeClassName="bg-sidebar-accent text-sidebar-primary font-medium">
                          <item.icon className="mr-2 h-4 w-4" />
                          <span>{item.title}</span>
                        </NavLink>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </SidebarContent>
          <div className="mt-auto border-t p-4 space-y-2">
            <div className="flex items-center gap-2 text-sm text-sidebar-foreground">
              <UserCircle className="h-4 w-4" />
              <span className="truncate">{user?.email}</span>
            </div>
            <Button variant="ghost" size="sm" className="w-full justify-start text-sidebar-foreground" onClick={handleSignOut}>
              <LogOut className="mr-2 h-4 w-4" />
              Sign Out
            </Button>
          </div>
        </Sidebar>

        <div className="flex-1 flex flex-col">
          <header className="flex h-16 items-center border-b px-4 bg-card">
            <SidebarTrigger />
            <h1 className="ml-4 text-lg font-semibold">ShareShelf</h1>
          </header>
          <main className="flex-1 p-6">
            {children}
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}
