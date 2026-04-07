import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Loader2, ListChecks, MapPin, Truck } from "lucide-react";
import { Navigate, Link } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";
import DeliveryModal from "@/components/DeliveryModal";

const statusColor: Record<string, string> = {
  accepted: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  picked_up: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
  delivered: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200",
};

export default function MyTasks() {
  const { user, userRole } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [deliveryModalTask, setDeliveryModalTask] = useState<{ id: string; donationId: string } | null>(null);

  const { data: tasks, isLoading } = useQuery({
    queryKey: ["volunteer-tasks", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("volunteer_tasks")
        .select("*, donations(*)")
        .eq("volunteer_id", user!.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const handlePickUp = async (taskId: string, donationId: string) => {
    if (!user) return;
    setUpdatingId(taskId);
    try {
      const { error: taskErr } = await supabase
        .from("volunteer_tasks")
        .update({ status: "picked_up", picked_up_at: new Date().toISOString() })
        .eq("id", taskId)
        .eq("status", "accepted");
      if (taskErr) throw taskErr;

      await supabase.from("donations").update({ status: "picked_up" }).eq("id", donationId);

      await supabase.from("activity_logs").insert({
        user_id: user.id,
        action: "donation_picked_up",
        details: { donation_id: donationId },
      });

      toast({ title: "Marked as Picked Up" });
      queryClient.invalidateQueries({ queryKey: ["volunteer-tasks"] });
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setUpdatingId(null);
    }
  };

  const handleDelivered = () => {
    queryClient.invalidateQueries({ queryKey: ["volunteer-tasks"] });
    queryClient.invalidateQueries({ queryKey: ["volunteer-stats"] });
  };

  if (userRole !== "volunteer") return <Navigate to="/dashboard" replace />;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-semibold">My Tasks</h2>

      {!tasks?.length ? (
        <Card>
          <CardContent className="flex flex-col items-center py-12 text-muted-foreground">
            <ListChecks className="h-12 w-12 mb-4" />
            <p className="text-lg font-medium">No tasks yet</p>
            <p className="text-sm">Accept a donation from Available Tasks to get started.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {tasks.map((t) => {
            const d = t.donations as any;
            return (
              <Card key={t.id} className="hover:shadow-md transition-shadow h-full flex flex-col">
                {d?.image_url && (
                  <img src={d.image_url} alt={d.title} className="h-40 w-full object-cover rounded-t-lg" />
                )}
                <CardContent className="p-4 space-y-2 flex-1 flex flex-col">
                  <div className="flex items-start justify-between gap-2">
                    <Link to={`/dashboard/my-tasks/${t.id}`} className="font-medium leading-tight hover:underline">
                      {d?.title ?? "Donation"}
                    </Link>
                    <Badge className={statusColor[t.status] ?? ""} variant="secondary">
                      {t.status.replace("_", " ")}
                    </Badge>
                  </div>
                  <p className="text-sm text-muted-foreground capitalize">{d?.category} · Qty {d?.quantity}</p>
                  {d?.pickup_address && (
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <MapPin className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{d.pickup_address}</span>
                    </div>
                  )}
                  <div className="mt-auto pt-3 space-y-2">
                    {t.status === "accepted" && (
                      <Button
                        className="w-full"
                        size="sm"
                        disabled={updatingId === t.id}
                        onClick={() => handlePickUp(t.id, t.donation_id)}
                      >
                        {updatingId === t.id ? (
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        ) : (
                          <Truck className="mr-2 h-4 w-4" />
                        )}
                        Mark as Picked Up
                      </Button>
                    )}
                    {t.status === "picked_up" && (
                      <Button
                        className="w-full"
                        size="sm"
                        onClick={() => setDeliveryModalTask({ id: t.id, donationId: t.donation_id })}
                      >
                        <MapPin className="mr-2 h-4 w-4" />
                        Mark as Delivered
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {deliveryModalTask && user && (
        <DeliveryModal
          open={true}
          onClose={() => setDeliveryModalTask(null)}
          taskId={deliveryModalTask.id}
          donationId={deliveryModalTask.donationId}
          userId={user.id}
          onDelivered={handleDelivered}
        />
      )}
    </div>
  );
}
