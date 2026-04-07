import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import DonationStatusBadge from "@/components/DonationStatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2, Package, MapPin, Search, HandHelping } from "lucide-react";
import { Navigate } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";

export default function BrowseDonations() {
  const { user, userRole } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [requestingId, setRequestingId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  const { data: donations, isLoading } = useQuery({
    queryKey: ["browse-donations"],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("donations")
        .select("*")
        .eq("status", "available")
        .is("beneficiary_id", null)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const handleRequest = async (donationId: string) => {
    if (!user) return;
    setRequestingId(donationId);
    try {
      const { data, error } = await supabase.rpc("request_donation", {
        _donation_id: donationId,
      });
      if (error) throw error;
      if (!data) {
        toast({
          title: "Unavailable",
          description: "This donation has already been claimed or is no longer available.",
          variant: "destructive",
        });
      } else {
        toast({ title: "Requested!", description: "You have successfully requested this donation." });
        // Log activity
        await supabase.from("activity_logs").insert({
          user_id: user.id,
          action: "donation_requested",
          details: { donation_id: donationId },
        });
      }
      queryClient.invalidateQueries({ queryKey: ["browse-donations"] });
      queryClient.invalidateQueries({ queryKey: ["my-requests"] });
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setRequestingId(null);
    }
  };

  if (userRole !== "beneficiary") {
    return <Navigate to="/dashboard" replace />;
  }

  const filtered = donations?.filter((d) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      d.title.toLowerCase().includes(q) ||
      d.category.toLowerCase().includes(q) ||
      d.pickup_address?.toLowerCase().includes(q)
    );
  });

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
        <h2 className="text-xl font-semibold">Browse Donations</h2>
        <p className="text-sm text-muted-foreground mt-1">Find and request available donations in your area.</p>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search by title, category, or address…"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-9"
        />
      </div>

      {!filtered?.length ? (
        <Card>
          <CardContent className="flex flex-col items-center py-12 text-muted-foreground">
            <Package className="h-12 w-12 mb-4" />
            <p className="text-lg font-medium">No donations available in your area</p>
            <p className="text-sm">Check back later for new donations.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((d) => (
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
                <div className="mt-auto pt-3">
                  <Button
                    className="w-full"
                    size="sm"
                    disabled={requestingId === d.id}
                    onClick={() => handleRequest(d.id)}
                  >
                    {requestingId === d.id ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <HandHelping className="mr-2 h-4 w-4" />
                    )}
                    Request Donation
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
