import { useState, useEffect, useRef, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, MapPin, Camera, Navigation, X } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";

delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({ iconRetinaUrl: markerIcon2x, iconUrl: markerIcon, shadowUrl: markerShadow });

type LocationMode = "none" | "current" | "map";

interface Props {
  open: boolean;
  onClose: () => void;
  taskId: string;
  donationId: string;
  userId: string;
  onDelivered: () => void;
}

function PickLocationMap({ onPick, initialLat, initialLng }: { onPick: (lat: number, lng: number) => void; initialLat?: number; initialLng?: number }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const center: [number, number] = initialLat && initialLng ? [initialLat, initialLng] : [17.385, 78.4867];
    const map = L.map(containerRef.current, { center, zoom: 12, scrollWheelZoom: true });
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: "&copy; OpenStreetMap" }).addTo(map);

    if (initialLat && initialLng) {
      markerRef.current = L.marker([initialLat, initialLng], { draggable: true }).addTo(map);
      markerRef.current.on("dragend", () => {
        const pos = markerRef.current!.getLatLng();
        onPick(pos.lat, pos.lng);
      });
    }

    map.on("click", (e: L.LeafletMouseEvent) => {
      if (markerRef.current) {
        markerRef.current.setLatLng(e.latlng);
      } else {
        markerRef.current = L.marker(e.latlng, { draggable: true }).addTo(map);
        markerRef.current.on("dragend", () => {
          const pos = markerRef.current!.getLatLng();
          onPick(pos.lat, pos.lng);
        });
      }
      onPick(e.latlng.lat, e.latlng.lng);
    });

    mapRef.current = map;
    return () => { map.remove(); mapRef.current = null; markerRef.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-1">
      <p className="text-xs text-muted-foreground">Click on the map to set delivery location.</p>
      <div ref={containerRef} className="h-48 w-full rounded-lg border" />
    </div>
  );
}

export default function DeliveryModal({ open, onClose, taskId, donationId, userId, onDelivered }: Props) {
  const { toast } = useToast();
  const [notes, setNotes] = useState("");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [locationMode, setLocationMode] = useState<LocationMode>("none");
  const [lat, setLat] = useState<number | null>(null);
  const [lng, setLng] = useState<number | null>(null);
  const [address, setAddress] = useState<string | null>(null);
  const [gettingLocation, setGettingLocation] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
  };

  const clearPhoto = () => {
    setPhotoFile(null);
    if (photoPreview) URL.revokeObjectURL(photoPreview);
    setPhotoPreview(null);
  };

  const reverseGeocode = useCallback(async (latitude: number, longitude: number) => {
    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${latitude}&lon=${longitude}&format=json`, { headers: { "Accept-Language": "en" } });
      const data = await res.json();
      setAddress(data.display_name ?? `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`);
    } catch {
      setAddress(`${latitude.toFixed(5)}, ${longitude.toFixed(5)}`);
    }
  }, []);

  const handleUseCurrentLocation = useCallback(() => {
    if (!navigator.geolocation) {
      toast({ title: "Geolocation not supported", variant: "destructive" });
      return;
    }
    setGettingLocation(true);
    setLocationMode("current");
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        setLat(pos.coords.latitude);
        setLng(pos.coords.longitude);
        await reverseGeocode(pos.coords.latitude, pos.coords.longitude);
        setGettingLocation(false);
      },
      () => {
        toast({ title: "Could not get location", description: "Please allow location access or select on map.", variant: "destructive" });
        setGettingLocation(false);
        setLocationMode("none");
      }
    );
  }, [toast, reverseGeocode]);

  const handleMapPick = useCallback(async (latitude: number, longitude: number) => {
    setLat(latitude);
    setLng(longitude);
    await reverseGeocode(latitude, longitude);
  }, [reverseGeocode]);

  const handleSelectMapMode = () => {
    setLocationMode("map");
    setLat(null);
    setLng(null);
    setAddress(null);
  };

  const handleSkipLocation = () => {
    setLocationMode("none");
    setLat(null);
    setLng(null);
    setAddress(null);
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    try {
      let photoUrl: string | null = null;

      // Upload photo if provided
      if (photoFile) {
        const ext = photoFile.name.split(".").pop();
        const path = `proof/${donationId}_${Date.now()}.${ext}`;
        const { error: uploadErr } = await supabase.storage.from("donation-images").upload(path, photoFile);
        if (uploadErr) throw uploadErr;
        const { data: urlData } = supabase.storage.from("donation-images").getPublicUrl(path);
        photoUrl = urlData.publicUrl;
      }

      // Update volunteer task
      const { error: taskErr } = await supabase
        .from("volunteer_tasks")
        .update({
          status: "delivered",
          delivered_at: new Date().toISOString(),
          ...(photoUrl ? { proof_image_url: photoUrl } : {}),
        })
        .eq("id", taskId);
      if (taskErr) throw taskErr;

      // Update donation status
      await supabase.from("donations").update({ status: "delivered" }).eq("id", donationId);

      // Insert delivery log
      await supabase.from("delivery_logs").insert({
        donation_id: donationId,
        volunteer_id: userId,
        notes: notes.trim() || null,
        ...(lat !== null && lng !== null
          ? { manual_lat: lat, manual_lng: lng, manual_drop_address: address }
          : {}),
      });

      // Activity log
      await supabase.from("activity_logs").insert({
        user_id: userId,
        action: "donation_delivered",
        details: { donation_id: donationId },
      });

      toast({ title: "Marked as Delivered!", description: "Great work! The beneficiary will confirm receipt." });
      onDelivered();
      onClose();
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  const handleClose = () => {
    if (submitting) return;
    clearPhoto();
    setNotes("");
    setLocationMode("none");
    setLat(null);
    setLng(null);
    setAddress(null);
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Confirm Delivery</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Photo upload */}
          <div className="space-y-2">
            <Label className="text-sm font-medium">Proof of Delivery (optional)</Label>
            {photoPreview ? (
              <div className="relative inline-block">
                <img src={photoPreview} alt="Proof" className="h-32 w-auto rounded-lg border object-cover" />
                <button onClick={clearPhoto} className="absolute -top-2 -right-2 bg-destructive text-destructive-foreground rounded-full p-0.5">
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <label className="flex items-center gap-2 cursor-pointer text-sm text-muted-foreground border border-dashed rounded-lg p-4 hover:bg-muted/30 transition-colors">
                <Camera className="h-5 w-5" />
                <span>Upload a photo</span>
                <input type="file" accept="image/*" capture="environment" className="hidden" onChange={handlePhotoChange} />
              </label>
            )}
          </div>

          {/* Notes */}
          <div className="space-y-2">
            <Label className="text-sm font-medium">Notes (optional)</Label>
            <Textarea
              placeholder="Any delivery notes…"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              className="resize-none"
            />
          </div>

          {/* Location */}
          <div className="space-y-2">
            <Label className="text-sm font-medium">Delivery Location (optional)</Label>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant={locationMode === "current" ? "default" : "outline"}
                onClick={handleUseCurrentLocation}
                disabled={gettingLocation}
              >
                {gettingLocation ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Navigation className="mr-1.5 h-3.5 w-3.5" />}
                Current Location
              </Button>
              <Button
                type="button"
                size="sm"
                variant={locationMode === "map" ? "default" : "outline"}
                onClick={handleSelectMapMode}
              >
                <MapPin className="mr-1.5 h-3.5 w-3.5" />
                Select on Map
              </Button>
              {locationMode !== "none" && (
                <Button type="button" size="sm" variant="ghost" onClick={handleSkipLocation}>
                  Skip
                </Button>
              )}
            </div>

            {locationMode === "map" && (
              <PickLocationMap onPick={handleMapPick} initialLat={lat ?? undefined} initialLng={lng ?? undefined} />
            )}

            {address && (
              <p className="text-xs text-muted-foreground flex items-start gap-1">
                <MapPin className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                {address}
              </p>
            )}
          </div>
        </div>

        <DialogFooter className="pt-2 gap-2">
          <Button variant="outline" onClick={handleClose} disabled={submitting}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={submitting}>
            {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Confirm Delivery
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
