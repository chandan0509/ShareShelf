import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import DonationStatusBadge from "@/components/DonationStatusBadge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, Package, MapPin, Clock, HandHelping, Navigation, LocateFixed, Search, SlidersHorizontal } from "lucide-react";
import { Navigate } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";
import type { Tables } from "@/integrations/supabase/types";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";

delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({ iconRetinaUrl: markerIcon2x, iconUrl: markerIcon, shadowUrl: markerShadow });

type Donation = Tables<"donations">;
type Center = { id: string; name: string; address: string; latitude: number; longitude: number; type: string };

/** Haversine distance in km */
function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function formatDistance(km: number): string {
  if (km < 1) return `${Math.round(km * 1000)} m away`;
  return `${km.toFixed(1)} km away`;
}

function makeDotIcon(color: string) {
  return L.divIcon({
    className: "",
    html: `<div style="width:18px;height:18px;border-radius:50%;background:${color};border:2.5px solid white;box-shadow:0 2px 5px rgba(0,0,0,0.35);"></div>`,
    iconSize: [18, 18],
    iconAnchor: [9, 9],
  });
}

function makeUserIcon() {
  return L.divIcon({
    className: "",
    html: `<div style="width:22px;height:22px;border-radius:50%;background:#ef4444;border:3px solid white;box-shadow:0 0 0 3px rgba(239,68,68,0.35), 0 2px 6px rgba(0,0,0,0.3);"></div>`,
    iconSize: [22, 22],
    iconAnchor: [11, 11],
  });
}

function OverviewMap({
  donations,
  centers,
  showDonations,
  showNgo,
  showBeneficiary,
  onAccept,
  acceptingId,
  userLocation,
  distanceMap,
}: {
  donations: Donation[];
  centers: Center[];
  showDonations: boolean;
  showNgo: boolean;
  showBeneficiary: boolean;
  onAccept: (donationId: string) => void;
  acceptingId: string | null;
  userLocation: { lat: number; lng: number } | null;
  distanceMap: Map<string, number>;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<L.Marker[]>([]);
  const userMarkerRef = useRef<L.Marker | null>(null);
  const onAcceptRef = useRef(onAccept);
  onAcceptRef.current = onAccept;

  const mapInstanceRef = useRef<L.Map | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const defaultCenter: [number, number] = userLocation
      ? [userLocation.lat, userLocation.lng]
      : [17.385, 78.4867];
    const map = L.map(containerRef.current, {
      center: defaultCenter,
      zoom: userLocation ? 12 : 6,
      scrollWheelZoom: true,
    });
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap",
    }).addTo(map);
    mapRef.current = map;
    mapInstanceRef.current = map;

    if (userLocation) {
      userMarkerRef.current = L.marker([userLocation.lat, userLocation.lng], { icon: makeUserIcon(), zIndexOffset: 1000 })
        .addTo(map)
        .bindTooltip("You are here", { direction: "top" });
    }

    return () => { map.remove(); mapRef.current = null; mapInstanceRef.current = null; markersRef.current = []; userMarkerRef.current = null; };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (userLocation) {
      if (userMarkerRef.current) {
        userMarkerRef.current.setLatLng([userLocation.lat, userLocation.lng]);
      } else {
        userMarkerRef.current = L.marker([userLocation.lat, userLocation.lng], { icon: makeUserIcon(), zIndexOffset: 1000 })
          .addTo(map)
          .bindTooltip("You are here", { direction: "top" });
      }
    }
  }, [userLocation]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    const allPoints: [number, number][] = [];
    if (userLocation) allPoints.push([userLocation.lat, userLocation.lng]);

    if (showDonations) {
      donations.forEach((d) => {
        if (d.pickup_lat && d.pickup_lng) {
          const dist = distanceMap.get(d.id);
          const distText = dist !== undefined ? `<br/><span style="color:#059669;font-weight:600;font-size:11px;">📏 ${formatDistance(dist)}</span>` : "";
          const popupContent = `
            <div style="min-width:180px;font-family:system-ui,sans-serif;">
              <b style="font-size:14px;">${d.title}</b><br/>
              <span style="display:inline-block;padding:1px 6px;border-radius:4px;font-size:10px;font-weight:600;background:#d1fae5;color:#065f46;margin-bottom:4px;">Available</span><br/>
              <span style="color:#666;font-size:12px;">${d.category} · Qty ${d.quantity}</span>${distText}<br/>
              ${d.pickup_address ? `<span style="color:#888;font-size:11px;">📍 ${d.pickup_address}</span><br/>` : ""}
              <button id="accept-${d.id}" style="margin-top:8px;width:100%;padding:6px 12px;background:#16a34a;color:white;border:none;border-radius:6px;font-size:12px;font-weight:600;cursor:pointer;">✋ Accept Task</button>
            </div>`;
          const m = L.marker([d.pickup_lat, d.pickup_lng], { icon: makeDotIcon("#3b82f6") })
            .addTo(map)
            .bindPopup(popupContent);
          m.on("popupopen", () => {
            setTimeout(() => {
              const btn = document.getElementById(`accept-${d.id}`);
              if (btn) btn.onclick = () => onAcceptRef.current(d.id);
            }, 0);
          });
          markersRef.current.push(m);
          allPoints.push([d.pickup_lat, d.pickup_lng]);
        }
      });
    }

    if (showNgo) {
      centers.filter((c) => c.type === "ngo").forEach((c) => {
        const m = L.marker([c.latitude, c.longitude], { icon: makeDotIcon("#16a34a") })
          .addTo(map)
          .bindPopup(`<b>${c.name}</b><br/>${c.address}<br/><span style="color:#16a34a">NGO Branch</span>`);
        markersRef.current.push(m);
        allPoints.push([c.latitude, c.longitude]);
      });
    }

    if (showBeneficiary) {
      centers.filter((c) => c.type === "beneficiary").forEach((c) => {
        const m = L.marker([c.latitude, c.longitude], { icon: makeDotIcon("#9333ea") })
          .addTo(map)
          .bindPopup(`<b>${c.name}</b><br/>${c.address}<br/><span style="color:#9333ea">Beneficiary Branch</span>`);
        markersRef.current.push(m);
        allPoints.push([c.latitude, c.longitude]);
      });
    }

    if (allPoints.length > 1) {
      map.fitBounds(L.latLngBounds(allPoints), { padding: [30, 30] });
    } else if (allPoints.length === 1) {
      map.setView(allPoints[0], 13);
    }
  }, [donations, centers, showDonations, showNgo, showBeneficiary, distanceMap, userLocation]);

  return (
    <div className="space-y-2">
      <div ref={containerRef} className="h-80 w-full rounded-lg border" />
      <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5"><span className="inline-block w-3 h-3 rounded-full bg-red-500" /> You</span>
        <span className="flex items-center gap-1.5"><span className="inline-block w-3 h-3 rounded-full bg-blue-500" /> Donations</span>
        <span className="flex items-center gap-1.5"><span className="inline-block w-3 h-3 rounded-full bg-green-600" /> NGO Branches</span>
        <span className="flex items-center gap-1.5"><span className="inline-block w-3 h-3 rounded-full bg-purple-600" /> Beneficiary Branches</span>
      </div>
    </div>
  );
}

export default function AvailableDonations() {
  const { user, userRole } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [acceptingId, setAcceptingId] = useState<string | null>(null);
  const [showDonations, setShowDonations] = useState(true);
  const [showNgo, setShowNgo] = useState(true);
  const [showBeneficiary, setShowBeneficiary] = useState(true);
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [locatingUser, setLocatingUser] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [radiusKm, setRadiusKm] = useState<number | null>(null);
  const mapContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!navigator.geolocation) return;
    setLocatingUser(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocatingUser(false);
      },
      () => setLocatingUser(false),
      { enableHighAccuracy: false, timeout: 10000 }
    );
  }, []);

  const { data: donations = [], isLoading } = useQuery({
    queryKey: ["available-donations", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("donations")
        .select("*")
        .eq("status", "available")
        .neq("donor_id", user!.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as Donation[];
    },
  });

  const { data: centers = [] } = useQuery({
    queryKey: ["receiving-centers"],
    queryFn: async () => {
      const { data, error } = await supabase.from("receiving_centers").select("*");
      if (error) throw error;
      return data as Center[];
    },
  });

  const distanceMap = useMemo(() => {
    const m = new Map<string, number>();
    if (!userLocation) return m;
    donations.forEach((d) => {
      if (d.pickup_lat && d.pickup_lng) {
        m.set(d.id, haversineKm(userLocation.lat, userLocation.lng, d.pickup_lat, d.pickup_lng));
      }
    });
    return m;
  }, [donations, userLocation]);

  const filteredDonations = useMemo(() => {
    let result = donations;

    // Search filter
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (d) =>
          d.title.toLowerCase().includes(q) ||
          d.category.toLowerCase().includes(q) ||
          (d.pickup_address && d.pickup_address.toLowerCase().includes(q))
      );
    }

    // Radius filter
    if (radiusKm !== null && userLocation) {
      result = result.filter((d) => {
        const dist = distanceMap.get(d.id);
        return dist !== undefined && dist <= radiusKm;
      });
    }

    return result;
  }, [donations, searchQuery, radiusKm, userLocation, distanceMap]);

  const sortedDonations = useMemo(() => {
    if (!userLocation) return filteredDonations;
    return [...filteredDonations].sort((a, b) => {
      const da = distanceMap.get(a.id) ?? Infinity;
      const db = distanceMap.get(b.id) ?? Infinity;
      return da - db;
    });
  }, [filteredDonations, distanceMap, userLocation]);

  const handleAccept = useCallback(async (donationId: string) => {
    if (!user) return;
    setAcceptingId(donationId);
    try {
      const { error: taskError } = await supabase
        .from("volunteer_tasks")
        .insert({ donation_id: donationId, volunteer_id: user.id, status: "accepted" });

      if (taskError) {
        if (taskError.code === "23505") {
          toast({ title: "Already accepted", description: "Another volunteer has already accepted this donation.", variant: "destructive" });
          queryClient.invalidateQueries({ queryKey: ["available-donations"] });
          return;
        }
        throw taskError;
      }

      await supabase.from("donations").update({ status: "accepted" }).eq("id", donationId);
      await supabase.from("activity_logs").insert({
        user_id: user.id,
        action: "donation_accepted",
        details: { donation_id: donationId },
      });

      toast({ title: "Task accepted!", description: "You can track it in My Tasks." });
      queryClient.invalidateQueries({ queryKey: ["available-donations"] });
      queryClient.invalidateQueries({ queryKey: ["volunteer-tasks"] });
      queryClient.invalidateQueries({ queryKey: ["volunteer-stats"] });
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setAcceptingId(null);
    }
  }, [user, toast, queryClient]);

  const handleCenterOnMe = useCallback(() => {
    if (!userLocation) {
      if (!navigator.geolocation) {
        toast({ title: "Geolocation not supported", variant: "destructive" });
        return;
      }
      setLocatingUser(true);
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setUserLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
          setLocatingUser(false);
        },
        () => {
          toast({ title: "Could not get location", description: "Please allow location access.", variant: "destructive" });
          setLocatingUser(false);
        }
      );
      return;
    }
    setUserLocation((prev) => prev ? { ...prev } : prev);
  }, [userLocation, toast]);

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
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h2 className="text-xl font-semibold">Available Donations</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Browse nearby donations. Click a blue marker to accept directly from the map.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={handleCenterOnMe}
          disabled={locatingUser}
          className="shrink-0"
        >
          {locatingUser ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <LocateFixed className="mr-1.5 h-4 w-4" />}
          Center on My Location
        </Button>
      </div>

      {/* Search & Radius Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by title, category, or address…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-muted-foreground shrink-0" />
          <Select
            value={radiusKm === null ? "all" : String(radiusKm)}
            onValueChange={(v) => setRadiusKm(v === "all" ? null : Number(v))}
          >
            <SelectTrigger className="w-[140px]">
              <SelectValue placeholder="Radius" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Any distance</SelectItem>
              <SelectItem value="2">Within 2 km</SelectItem>
              <SelectItem value="5">Within 5 km</SelectItem>
              <SelectItem value="10">Within 10 km</SelectItem>
              <SelectItem value="20">Within 20 km</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {radiusKm !== null && !userLocation && (
        <p className="text-sm text-amber-600 dark:text-amber-400">
          Allow location access to use the radius filter.
        </p>
      )}

      <div className="space-y-2" ref={mapContainerRef}>
        <div className="flex flex-wrap gap-4">
          <div className="flex items-center gap-2">
            <Checkbox id="show-donations" checked={showDonations} onCheckedChange={(v) => setShowDonations(!!v)} />
            <Label htmlFor="show-donations" className="flex items-center gap-1.5 text-sm cursor-pointer">
              <span className="inline-block w-3 h-3 rounded-full bg-blue-500" /> Show Donations
            </Label>
          </div>
          <div className="flex items-center gap-2">
            <Checkbox id="show-ngo" checked={showNgo} onCheckedChange={(v) => setShowNgo(!!v)} />
            <Label htmlFor="show-ngo" className="flex items-center gap-1.5 text-sm cursor-pointer">
              <span className="inline-block w-3 h-3 rounded-full bg-green-600" /> Show NGO Branches
            </Label>
          </div>
          <div className="flex items-center gap-2">
            <Checkbox id="show-beneficiary" checked={showBeneficiary} onCheckedChange={(v) => setShowBeneficiary(!!v)} />
            <Label htmlFor="show-beneficiary" className="flex items-center gap-1.5 text-sm cursor-pointer">
              <span className="inline-block w-3 h-3 rounded-full bg-purple-600" /> Show Beneficiary Branches
            </Label>
          </div>
        </div>

        <OverviewMap
          donations={filteredDonations}
          centers={centers}
          showDonations={showDonations}
          showNgo={showNgo}
          showBeneficiary={showBeneficiary}
          onAccept={handleAccept}
          acceptingId={acceptingId}
          userLocation={userLocation}
          distanceMap={distanceMap}
        />
      </div>

      {!sortedDonations.length ? (
        <Card>
          <CardContent className="flex flex-col items-center py-12 text-muted-foreground">
            <Package className="h-12 w-12 mb-4" />
            <p className="text-lg font-medium">
              {searchQuery || radiusKm !== null
                ? "No donations found matching your filters"
                : "No donations available"}
            </p>
            <p className="text-sm">
              {radiusKm !== null && userLocation
                ? `Try increasing the radius beyond ${radiusKm} km or clearing your search.`
                : "Check back later for new items."}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {sortedDonations.map((d) => {
            const dist = distanceMap.get(d.id);
            return (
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
                  {dist !== undefined && (
                    <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                      <Navigation className="h-3.5 w-3.5 shrink-0" />
                      <span>{formatDistance(dist)}</span>
                    </div>
                  )}
                  {d.pickup_address && (
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <MapPin className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{d.pickup_address}</span>
                    </div>
                  )}
                  {d.availability_time && (
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Clock className="h-3.5 w-3.5 shrink-0" />
                      <span>{d.availability_time}</span>
                    </div>
                  )}
                  <div className="mt-auto pt-3">
                    <Button className="w-full" size="sm" disabled={acceptingId === d.id} onClick={() => handleAccept(d.id)}>
                      {acceptingId === d.id ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <HandHelping className="mr-2 h-4 w-4" />}
                      Accept Task
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
