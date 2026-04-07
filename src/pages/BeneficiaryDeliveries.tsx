import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Loader2, Package, MapPin, CheckCircle } from "lucide-react";
import { Navigate } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";

export default function BeneficiaryDeliveries() {
  const { user, userRole } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [confirmingId, setConfirmingId] = useState<string | null>(null);

  const { data: donations, isLoading } = useQuery({
    queryKey: ["beneficiary-deliveries", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("donations")
        .select("*")
        .eq("beneficiary_id", user!.id)
        .in("status", ["delivered", "confirmed"])
        .order("updated_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const handleConfirm = async (donationId: string) => {
    if (!user) return;
    setConfirmingId(donationId);
    try {
      // Verify status is 'delivered' before confirming
      const { data: current, error: fetchErr } = await supabase
        .from("donations")
        .select("status")
        .eq("id", donationId)
        .maybeSingle();
      if (fetchErr) throw fetchErr;
      if (current?.status !== "delivered") {
        toast({ title: "Cannot confirm", description: "This donation is not in 'delivered' status.", variant: "destructive" });
        queryClient.invalidateQueries({ queryKey: ["beneficiary-deliveries"] });
        return;
      }

      // Update donation status
      await supabase.from("donations").update({ status: "confirmed" as any }).eq("id", donationId);

      // Get volunteer for delivery log
      const { data: task } = await supabase
        .from("volunteer_tasks")
        .select("volunteer_id")
        .eq("donation_id", donationId)
        .maybeSingle();

      // Insert delivery log
      await supabase.from("delivery_logs").insert({
        donation_id: donationId,
        volunteer_id: task?.volunteer_id ?? null,
        beneficiary_id: user.id,
        confirmed_at: new Date().toISOString(),
      });

      // Activity log
      await supabase.from("activity_logs").insert({
        user_id: user.id,
        action: "donation_confirmed",
        details: { donation_id: donationId },
      });

      toast({ title: "Receipt confirmed!", description: "Thank you for confirming delivery." });
      queryClient.invalidateQueries({ queryKey: ["beneficiary-deliveries"] });
      queryClient.invalidateQueries({ queryKey: ["beneficiary-stats"] });
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setConfirmingId(null);
    }
  };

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
        <h2 className="text-xl font-semibold">My Deliveries</h2>
        <p className="text-sm text-muted-foreground mt-1">Confirm receipt of delivered donations.</p>
      </div>

      {!donations?.length ? (
        <Card>
          <CardContent className="flex flex-col items-center py-12 text-muted-foreground">
            <Package className="h-12 w-12 mb-4" />
            <p className="text-lg font-medium">No deliveries yet</p>
            <p className="text-sm">Delivered donations will appear here for confirmation.</p>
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
                  <Badge
                    variant="secondary"
                    className={d.status === "confirmed"
                      ? "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200"
                      : "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200"}
                  >
                    {d.status}
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground capitalize">{d.category} · Qty {d.quantity}</p>
                {d.pickup_address && (
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <MapPin className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{d.pickup_address}</span>
                  </div>
                )}
                {d.status === "delivered" && (
                  <div className="mt-auto pt-3">
                    <Button
                      className="w-full"
                      size="sm"
                      disabled={confirmingId === d.id}
                      onClick={() => handleConfirm(d.id)}
                    >
                      {confirmingId === d.id ? (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      ) : (
                        <CheckCircle className="mr-2 h-4 w-4" />
                      )}
                      Confirm Received
                    </Button>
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
