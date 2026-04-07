import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Loader2, MapPin, Clock, Hash, Tag } from "lucide-react";
import type { Tables } from "@/integrations/supabase/types";

type Donation = Tables<"donations">;

const statusColor: Record<string, string> = {
  available: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  accepted: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  picked_up: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
  delivered: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200",
  confirmed: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200",
};

export default function DonationDetail() {
  const { id } = useParams<{ id: string }>();
  const [donation, setDonation] = useState<Donation | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    supabase
      .from("donations")
      .select("*")
      .eq("id", id)
      .single()
      .then(({ data }) => {
        setDonation(data);
        setLoading(false);
      });
  }, [id]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!donation) {
    return (
      <div className="text-center py-20 text-muted-foreground">
        <p>Donation not found.</p>
        <Button variant="link" asChild><Link to="/dashboard/my-donations">Back to My Donations</Link></Button>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <Button variant="ghost" size="sm" asChild>
        <Link to="/dashboard/my-donations"><ArrowLeft className="mr-2 h-4 w-4" />Back</Link>
      </Button>

      {donation.image_url && (
        <img src={donation.image_url} alt={donation.title} className="w-full max-h-80 object-cover rounded-lg" />
      )}

      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-4">
          <CardTitle className="text-xl">{donation.title}</CardTitle>
          <Badge className={statusColor[donation.status] ?? ""} variant="secondary">
            {donation.status.replace("_", " ")}
          </Badge>
        </CardHeader>
        <CardContent className="space-y-4">
          {donation.description && <p className="text-muted-foreground">{donation.description}</p>}

          <div className="grid grid-cols-2 gap-3 text-sm">
            <div className="flex items-center gap-2">
              <Tag className="h-4 w-4 text-muted-foreground" />
              <span className="capitalize">{donation.category}</span>
            </div>
            <div className="flex items-center gap-2">
              <Hash className="h-4 w-4 text-muted-foreground" />
              <span>Qty: {donation.quantity}</span>
            </div>
            {donation.pickup_address && (
              <div className="flex items-center gap-2 col-span-2">
                <MapPin className="h-4 w-4 text-muted-foreground" />
                <span>{donation.pickup_address}</span>
              </div>
            )}
            {donation.availability_time && (
              <div className="flex items-center gap-2 col-span-2">
                <Clock className="h-4 w-4 text-muted-foreground" />
                <span>{donation.availability_time}</span>
              </div>
            )}
          </div>

          <p className="text-xs text-muted-foreground pt-2">
            Posted {new Date(donation.created_at).toLocaleDateString()}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
