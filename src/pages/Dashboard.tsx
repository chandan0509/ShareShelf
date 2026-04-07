import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Heart, Truck, Users, Package } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Skeleton } from "@/components/ui/skeleton";

function useDonorStats(userId: string | undefined) {
  return useQuery({
    queryKey: ["donor-stats", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("donations")
        .select("status")
        .eq("donor_id", userId!);
      if (error) throw error;
      const total = data.length;
      const inTransit = data.filter((d) => d.status === "accepted" || d.status === "picked_up").length;
      const delivered = data.filter((d) => d.status === "delivered" || d.status === "confirmed").length;
      return { total, inTransit, delivered };
    },
  });
}

function useVolunteerStats(userId: string | undefined) {
  return useQuery({
    queryKey: ["volunteer-stats", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data: available } = await supabase
        .from("donations")
        .select("id")
        .eq("status", "available");
      const { data: tasks } = await supabase
        .from("volunteer_tasks")
        .select("status")
        .eq("volunteer_id", userId!);
      const inProgress = tasks?.filter((t) => t.status === "accepted" || t.status === "picked_up").length ?? 0;
      const completed = tasks?.filter((t) => t.status === "delivered").length ?? 0;
      return { available: available?.length ?? 0, inProgress, completed };
    },
  });
}

function useBeneficiaryStats(userId: string | undefined) {
  return useQuery({
    queryKey: ["beneficiary-stats", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data: available } = await supabase
        .from("donations")
        .select("id")
        .eq("status", "available");
      const { data: requests } = await supabase
        .from("donations")
        .select("status")
        .eq("beneficiary_id", userId!);
      const received = requests?.filter((d) => d.status === "confirmed").length ?? 0;
      return { available: available?.length ?? 0, requests: requests?.length ?? 0, received };
    },
  });
}

function useAdminStats() {
  return useQuery({
    queryKey: ["admin-stats"],
    queryFn: async () => {
      const [{ count: users }, { count: donations }, { data: volunteers }, { count: deliveries }] = await Promise.all([
        supabase.from("profiles").select("*", { count: "exact", head: true }),
        supabase.from("donations").select("*", { count: "exact", head: true }),
        supabase.from("volunteer_tasks").select("volunteer_id").then(({ data }) => ({ data: [...new Set(data?.map((t) => t.volunteer_id))] })),
        supabase.from("delivery_logs").select("*", { count: "exact", head: true }),
      ]);
      return { users: users ?? 0, donations: donations ?? 0, activeVolunteers: volunteers?.length ?? 0, deliveries: deliveries ?? 0 };
    },
  });
}

function useRoleStats(role: string, userId: string | undefined) {
  const donor = useDonorStats(role === "donor" ? userId : undefined);
  const volunteer = useVolunteerStats(role === "volunteer" ? userId : undefined);
  const beneficiary = useBeneficiaryStats(role === "beneficiary" ? userId : undefined);
  const admin = useAdminStats();

  if (role === "donor") return { data: donor.data ? [donor.data.total, donor.data.inTransit, donor.data.delivered] : null, isLoading: donor.isLoading };
  if (role === "volunteer") return { data: volunteer.data ? [volunteer.data.available, volunteer.data.inProgress, volunteer.data.completed] : null, isLoading: volunteer.isLoading };
  if (role === "beneficiary") return { data: beneficiary.data ? [beneficiary.data.available, beneficiary.data.requests, beneficiary.data.received] : null, isLoading: beneficiary.isLoading };
  return { data: admin.data ? [admin.data.users, admin.data.donations, admin.data.activeVolunteers, admin.data.deliveries] : null, isLoading: admin.isLoading };
}

const statsMeta: Record<string, { title: string; desc: string; labels: { label: string; icon: any }[] }> = {
  donor: {
    title: "Donor Dashboard",
    desc: "Post and track your donations. Every item matters!",
    labels: [
      { label: "My Donations", icon: Heart },
      { label: "In Transit", icon: Truck },
      { label: "Delivered", icon: Package },
    ],
  },
  volunteer: {
    title: "Volunteer Dashboard",
    desc: "Pick up and deliver donations to those in need.",
    labels: [
      { label: "Available Tasks", icon: Package },
      { label: "In Progress", icon: Truck },
      { label: "Completed", icon: Heart },
    ],
  },
  beneficiary: {
    title: "Beneficiary Dashboard",
    desc: "Browse and request available donations.",
    labels: [
      { label: "Available Items", icon: Package },
      { label: "My Requests", icon: Users },
      { label: "Received", icon: Heart },
    ],
  },
  admin: {
    title: "Admin Dashboard",
    desc: "Monitor and manage the entire platform.",
    labels: [
      { label: "Total Users", icon: Users },
      { label: "Total Donations", icon: Heart },
      { label: "Active Volunteers", icon: Truck },
      { label: "Deliveries", icon: Package },
    ],
  },
};

export default function Dashboard() {
  const { userRole, user } = useAuth();
  const role = userRole ?? "donor";
  const info = statsMeta[role] ?? statsMeta.donor;
  const { data: values, isLoading } = useRoleStats(role, user?.id);

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-3xl font-bold">{info.title}</h1>
        <p className="text-muted-foreground mt-1">{info.desc}</p>
      </div>

      <div className="grid gap-4 md:grid-cols-3 lg:grid-cols-4">
        {info.labels.map((s, i) => (
          <Card key={s.label}>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">{s.label}</CardTitle>
              <s.icon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <Skeleton className="h-8 w-12" />
              ) : (
                <div className="text-2xl font-bold">{values?.[i] ?? 0}</div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="mt-8">
        <CardHeader>
          <CardTitle>Getting Started</CardTitle>
        </CardHeader>
        <CardContent className="text-muted-foreground">
          {role === "donor" && <p>Start by posting a donation — click "Post Donation" in the sidebar to share items with your community.</p>}
          {role === "volunteer" && <p>Browse available donation tasks — click "Available Tasks" to find nearby pickups waiting for a volunteer.</p>}
          {role === "beneficiary" && <p>Browse available donations — click "Browse Donations" to see what's available in your area.</p>}
          {role === "admin" && <p>Welcome, Admin. Use the sidebar to manage users, monitor donations, and view system analytics.</p>}
        </CardContent>
      </Card>
    </div>
  );
}
