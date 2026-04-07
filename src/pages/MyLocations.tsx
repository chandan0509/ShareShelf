import { useState, useEffect, useRef, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Loader2, MapPin, Plus, Pencil, Trash2, Building2 } from "lucide-react";
import { Navigate } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";
import { useGeocode } from "@/hooks/useGeocode";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";

delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({ iconRetinaUrl: markerIcon2x, iconUrl: markerIcon, shadowUrl: markerShadow });

type Center = {
  id: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  type: string;
  user_id: string | null;
  created_at: string | null;
};

const DEFAULT_LAT = 40.7128;
const DEFAULT_LNG = -74.006;

function LocationMapPicker({
  lat,
  lng,
  onPick,
}: {
  lat: number;
  lng: number;
  onPick: (lat: number, lng: number) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    if (mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [lat, lng],
      zoom: 13,
      scrollWheelZoom: false,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap",
    }).addTo(map);

    const marker = L.marker([lat, lng], { draggable: true }).addTo(map);
    markerRef.current = marker;

    marker.on("dragend", () => {
      const pos = marker.getLatLng();
      onPick(pos.lat, pos.lng);
    });

    map.on("click", (e: L.LeafletMouseEvent) => {
      marker.setLatLng(e.latlng);
      onPick(e.latlng.lat, e.latlng.lng);
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (markerRef.current && mapRef.current) {
      markerRef.current.setLatLng([lat, lng]);
      mapRef.current.setView([lat, lng], mapRef.current.getZoom());
    }
  }, [lat, lng]);

  return (
    <div className="space-y-1">
      <p className="text-xs text-muted-foreground">Click on the map or drag the marker to set the location.</p>
      <div ref={containerRef} className="h-52 w-full rounded-lg border" />
    </div>
  );
}

type FormState = {
  name: string;
  address: string;
  lat: number;
  lng: number;
};

const emptyForm: FormState = { name: "", address: "", lat: DEFAULT_LAT, lng: DEFAULT_LNG };

export default function MyLocations() {
  const { user, userRole } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { geocode, loading: geocoding } = useGeocode();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingCenter, setEditingCenter] = useState<Center | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Center | null>(null);
  const [deleting, setDeleting] = useState(false);

  const { data: centers, isLoading } = useQuery({
    queryKey: ["my-locations", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("receiving_centers")
        .select("*")
        .eq("user_id", user!.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as Center[];
    },
  });

  const openAdd = () => {
    setEditingCenter(null);
    setForm(emptyForm);
    setDialogOpen(true);
  };

  const openEdit = (c: Center) => {
    setEditingCenter(c);
    setForm({ name: c.name, address: c.address, lat: c.latitude, lng: c.longitude });
    setDialogOpen(true);
  };

  const handleLocate = async () => {
    if (!form.address.trim()) return;
    const result = await geocode(form.address);
    if (result) {
      setForm((f) => ({ ...f, lat: result.lat, lng: result.lng, address: result.displayName }));
    }
  };

  const handleMapPick = useCallback((lat: number, lng: number) => {
    setForm((f) => ({ ...f, lat, lng }));
  }, []);

  const handleSave = async () => {
    if (!form.name.trim() || !form.address.trim()) {
      toast({ title: "Missing fields", description: "Name and address are required.", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      if (editingCenter) {
        const { error } = await supabase
          .from("receiving_centers")
          .update({ name: form.name, address: form.address, latitude: form.lat, longitude: form.lng })
          .eq("id", editingCenter.id);
        if (error) throw error;
        toast({ title: "Branch updated" });
      } else {
        const { error } = await supabase.from("receiving_centers").insert({
          name: form.name,
          address: form.address,
          latitude: form.lat,
          longitude: form.lng,
          type: "beneficiary",
          user_id: user!.id,
        });
        if (error) throw error;
        toast({ title: "Branch added" });
      }
      queryClient.invalidateQueries({ queryKey: ["my-locations"] });
      setDialogOpen(false);
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const { error } = await supabase.from("receiving_centers").delete().eq("id", deleteTarget.id);
      if (error) throw error;
      toast({ title: "Branch deleted" });
      queryClient.invalidateQueries({ queryKey: ["my-locations"] });
      setDeleteTarget(null);
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setDeleting(false);
    }
  };

  if (userRole !== "beneficiary") return <Navigate to="/dashboard" replace />;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold">My Locations</h2>
          <p className="text-sm text-muted-foreground mt-1">Manage your beneficiary receiving branches.</p>
        </div>
        <Button onClick={openAdd}>
          <Plus className="mr-2 h-4 w-4" />
          Add Branch
        </Button>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : !centers?.length ? (
        <Card>
          <CardContent className="flex flex-col items-center py-12 text-muted-foreground">
            <Building2 className="h-12 w-12 mb-4" />
            <p className="text-lg font-medium">No branches yet</p>
            <p className="text-sm">Add a branch to register a receiving location.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {centers.map((c) => (
            <Card key={c.id} className="hover:shadow-md transition-shadow">
              <CardHeader className="pb-2 flex flex-row items-start justify-between gap-2">
                <CardTitle className="text-base leading-tight">{c.name}</CardTitle>
                <Badge variant="secondary" className="shrink-0 bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200">
                  beneficiary
                </Badge>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-start gap-2 text-sm text-muted-foreground">
                  <MapPin className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                  <span className="line-clamp-2">{c.address}</span>
                </div>
                <p className="text-xs text-muted-foreground">
                  {c.latitude.toFixed(5)}, {c.longitude.toFixed(5)}
                </p>
                <div className="flex gap-2 pt-1">
                  <Button variant="outline" size="sm" className="flex-1" onClick={() => openEdit(c)}>
                    <Pencil className="mr-1.5 h-3.5 w-3.5" />
                    Edit
                  </Button>
                  <Button variant="outline" size="sm" className="flex-1 text-destructive hover:text-destructive" onClick={() => setDeleteTarget(c)}>
                    <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                    Delete
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Add / Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingCenter ? "Edit Branch" : "Add Branch"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>Branch Name</Label>
              <Input
                placeholder="e.g. Main Distribution Point"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Address</Label>
              <div className="flex gap-2">
                <Input
                  placeholder="Enter full address…"
                  value={form.address}
                  onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
                  className="flex-1"
                />
                <Button type="button" variant="outline" onClick={handleLocate} disabled={geocoding}>
                  {geocoding ? <Loader2 className="h-4 w-4 animate-spin" /> : "Locate"}
                </Button>
              </div>
            </div>

            <LocationMapPicker lat={form.lat} lng={form.lng} onPick={handleMapPick} />

            <p className="text-xs text-muted-foreground">
              Coordinates: {form.lat.toFixed(6)}, {form.lng.toFixed(6)}
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {editingCenter ? "Save Changes" : "Add Branch"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Branch?</AlertDialogTitle>
            <AlertDialogDescription>
              "{deleteTarget?.name}" will be permanently removed. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} disabled={deleting} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              {deleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
