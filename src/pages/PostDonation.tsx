import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { useGeocode } from "@/hooks/useGeocode";
import LeafletMapPreview from "@/components/LeafletMapPreview";
import { ImagePlus, Loader2, MapPin } from "lucide-react";

const CATEGORIES = [
  { value: "food", label: "Food" },
  { value: "clothes", label: "Clothes" },
  { value: "essentials", label: "Essentials" },
  { value: "other", label: "Other" },
];

export default function PostDonation() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { geocode, loading: geocoding, error: geoError, result: geoResult, reset: resetGeo } = useGeocode();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [pickupAddress, setPickupAddress] = useState("");
  const [availabilityTime, setAvailabilityTime] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setImageFile(file);
      setImagePreview(URL.createObjectURL(file));
    }
  };

  const handleGeocode = async () => {
    await geocode(pickupAddress);
  };

  const handleAddressChange = (val: string) => {
    setPickupAddress(val);
    if (geoResult) resetGeo();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!title.trim() || !category) {
      toast({ title: "Missing fields", description: "Title and category are required.", variant: "destructive" });
      return;
    }

    // Require geocoding if address is provided
    if (pickupAddress.trim() && !geoResult) {
      toast({ title: "Geocoding required", description: "Please verify the pickup address location before submitting.", variant: "destructive" });
      return;
    }

    setSubmitting(true);
    try {
      let imageUrl: string | null = null;

      if (imageFile) {
        const ext = imageFile.name.split(".").pop();
        const path = `${user.id}/${crypto.randomUUID()}.${ext}`;
        const { error: uploadError } = await supabase.storage
          .from("donation-images")
          .upload(path, imageFile);
        if (uploadError) throw uploadError;

        const { data: publicData } = supabase.storage
          .from("donation-images")
          .getPublicUrl(path);
        imageUrl = publicData.publicUrl;
      }

      const { data: donation, error } = await supabase
        .from("donations")
        .insert({
          donor_id: user.id,
          title: title.trim(),
          description: description.trim() || null,
          category,
          quantity,
          pickup_address: pickupAddress.trim() || null,
          availability_time: availabilityTime.trim() || null,
          image_url: imageUrl,
          pickup_lat: geoResult?.lat ?? null,
          pickup_lng: geoResult?.lng ?? null,
        })
        .select("id")
        .single();

      if (error) throw error;

      await supabase.from("activity_logs").insert({
        user_id: user.id,
        action: "donation_posted",
        details: { donation_id: donation.id, title: title.trim() },
      });

      toast({ title: "Donation posted!", description: "Your donation is now available." });
      navigate("/dashboard/my-donations");
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto">
      <Card>
        <CardHeader>
          <CardTitle className="text-xl">Post a Donation</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="title">Title *</Label>
              <Input id="title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Fresh vegetables" maxLength={120} required />
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea id="description" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Describe your donation..." maxLength={500} rows={3} />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Category *</Label>
                <Select value={category} onValueChange={setCategory} required>
                  <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                  <SelectContent>
                    {CATEGORIES.map((c) => (
                      <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="quantity">Quantity</Label>
                <Input id="quantity" type="number" min={1} value={quantity} onChange={(e) => setQuantity(Number(e.target.value))} />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="address">Pickup Address</Label>
              <div className="flex gap-2">
                <Input
                  id="address"
                  value={pickupAddress}
                  onChange={(e) => handleAddressChange(e.target.value)}
                  placeholder="123 Main St, City"
                  maxLength={255}
                  className="flex-1"
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleGeocode}
                  disabled={geocoding || !pickupAddress.trim()}
                >
                  {geocoding ? <Loader2 className="h-4 w-4 animate-spin" /> : <MapPin className="h-4 w-4" />}
                  <span className="ml-1">Locate</span>
                </Button>
              </div>
              {geoError && <p className="text-sm text-destructive">{geoError}</p>}
              {geoResult && (
                <div className="space-y-2 mt-2">
                  <p className="text-sm text-muted-foreground">
                    📍 {geoResult.displayName}
                  </p>
                  <LeafletMapPreview lat={geoResult.lat} lng={geoResult.lng} />
                </div>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="time">Availability Time</Label>
              <Input id="time" value={availabilityTime} onChange={(e) => setAvailabilityTime(e.target.value)} placeholder="e.g. Weekdays 9am–5pm" maxLength={120} />
            </div>

            <div className="space-y-2">
              <Label>Image</Label>
              <label
                htmlFor="image-upload"
                className="flex flex-col items-center justify-center w-full h-40 border-2 border-dashed rounded-lg cursor-pointer hover:bg-muted/50 transition-colors"
              >
                {imagePreview ? (
                  <img src={imagePreview} alt="Preview" className="h-full object-contain rounded-lg" />
                ) : (
                  <div className="flex flex-col items-center text-muted-foreground">
                    <ImagePlus className="h-8 w-8 mb-2" />
                    <span className="text-sm">Click to upload an image</span>
                  </div>
                )}
                <input id="image-upload" type="file" accept="image/*" className="hidden" onChange={handleImageChange} />
              </label>
            </div>

            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Post Donation
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
