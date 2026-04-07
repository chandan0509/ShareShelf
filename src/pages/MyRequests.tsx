import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import DonationStatusBadge from "@/components/DonationStatusBadge";
import { Loader2, ClipboardList, MapPin } from "lucide-react";
import { Navigate } from "react-router-dom";

export default function MyRequests() {
  const { user, userRole } = useAuth();

  const { data: donations, isLoading } = useQuery({
    queryKey: ["my-requests", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("donations")
        .select("*")
        .eq("beneficiary_id", user!.id)
        .order("updated_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  if (userRole !== "beneficiary") {
    return <Navigate to="/dashboard" replace />;
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold">My Requests</h2>
        <p className="text-sm text-muted-foreground mt-1">Track the status of donations you've requested.</p>
      </div>

      {!donations?.length ? (
        <Card>
          <CardContent className="flex flex-col items-center py-12 text-muted-foreground">
            <ClipboardList className="h-12 w-12 mb-4" />
            <p className="text-lg font-medium">You have not requested any donations yet</p>
            <p className="text-sm">Browse available donations to make your first request.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {donations.map((d) => (
            <Card key={d.id} className="hover:shadow-md transition-shadow h-full flex flex-col">
              {d.image_url && (
                <img src={d.image_url} alt={d.title} className="h-40 w-full object-cover rounded-t-lg" />
              )}
              <CardContent className="p-4 space-y-3 flex-1 flex flex-col">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-medium leading-tight">{d.title}</h3>
                  <DonationStatusBadge status={d.status} />
                </div>
                <p className="text-sm text-muted-foreground capitalize">{d.category} · Qty {d.quantity}</p>
                {d.pickup_address && (
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <MapPin className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{d.pickup_address}</span>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
