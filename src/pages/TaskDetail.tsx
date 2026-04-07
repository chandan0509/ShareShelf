import { useParams, Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Loader2, MapPin, Clock, Hash, Tag } from "lucide-react";
import { Navigate } from "react-router-dom";
import LeafletMapPreview from "@/components/LeafletMapPreview";
import DonationStatusBadge from "@/components/DonationStatusBadge";

export default function TaskDetail() {
  const { id } = useParams<{ id: string }>();
  const { user, userRole } = useAuth();

  const { data: task, isLoading } = useQuery({
    queryKey: ["volunteer-task", id],
    enabled: !!id && !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("volunteer_tasks")
        .select("*, donations(*)")
        .eq("id", id!)
        .eq("volunteer_id", user!.id)
        .single();
      if (error) throw error;
      return data;
    },
  });

  if (userRole !== "volunteer") return <Navigate to="/dashboard" replace />;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!task) {
    return (
      <div className="text-center py-20 text-muted-foreground">
        <p>Task not found.</p>
        <Button variant="link" asChild>
          <Link to="/dashboard/my-tasks">Back to My Tasks</Link>
        </Button>
      </div>
    );
  }

  const d = task.donations as any;

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <Button variant="ghost" size="sm" asChild>
        <Link to="/dashboard/my-tasks">
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to My Tasks
        </Link>
      </Button>

      {d?.image_url && (
        <img
          src={d.image_url}
          alt={d.title}
          className="w-full max-h-72 object-cover rounded-lg"
        />
      )}

      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-4">
          <CardTitle className="text-xl">{d?.title ?? "Task"}</CardTitle>
          <DonationStatusBadge status={task.status} />
        </CardHeader>
        <CardContent className="space-y-4">
          {d?.description && (
            <p className="text-muted-foreground">{d.description}</p>
          )}

          <div className="grid grid-cols-2 gap-3 text-sm">
            <div className="flex items-center gap-2">
              <Tag className="h-4 w-4 text-muted-foreground" />
              <span className="capitalize">{d?.category}</span>
            </div>
            <div className="flex items-center gap-2">
              <Hash className="h-4 w-4 text-muted-foreground" />
              <span>Qty: {d?.quantity}</span>
            </div>
            {d?.pickup_address && (
              <div className="flex items-center gap-2 col-span-2">
                <MapPin className="h-4 w-4 text-muted-foreground shrink-0" />
                <span>{d.pickup_address}</span>
              </div>
            )}
            {d?.availability_time && (
              <div className="flex items-center gap-2 col-span-2">
                <Clock className="h-4 w-4 text-muted-foreground" />
                <span>{d.availability_time}</span>
              </div>
            )}
          </div>

          {/* Pickup Map */}
          <div className="pt-2 space-y-2">
            <p className="text-sm font-medium">Pickup Location</p>
            {d?.pickup_lat && d?.pickup_lng ? (
              <LeafletMapPreview
                lat={d.pickup_lat}
                lng={d.pickup_lng}
                zoom={13}
                popupText={d.pickup_address ?? "Pickup location"}
                className="h-56 w-full rounded-lg border"
              />
            ) : (
              <div className="h-56 w-full rounded-lg border flex items-center justify-center text-sm text-muted-foreground bg-muted/30">
                <MapPin className="h-4 w-4 mr-2 opacity-50" />
                Location not available
              </div>
            )}
          </div>

          <p className="text-xs text-muted-foreground pt-2">
            Task accepted{" "}
            {new Date(task.created_at).toLocaleDateString()}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
