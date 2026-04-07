import { useState, useCallback } from "react";

interface GeocodeResult {
  lat: number;
  lng: number;
  displayName: string;
}

export function useGeocode() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<GeocodeResult | null>(null);

  const geocode = useCallback(async (address: string): Promise<GeocodeResult | null> => {
    if (!address.trim()) {
      setError("Please enter an address to geocode.");
      setResult(null);
      return null;
    }

    setLoading(true);
    setError(null);

    try {
      const url = `https://nominatim.openstreetmap.org/search?${new URLSearchParams({
        q: address,
        format: "json",
        limit: "1",
      })}`;

      const res = await fetch(url, {
        headers: { "Accept-Language": "en" },
      });

      if (!res.ok) throw new Error("Geocoding service unavailable.");

      const data = await res.json();

      if (!data.length) {
        setError("Could not find coordinates for this address. Please refine it.");
        setResult(null);
        return null;
      }

      const geo: GeocodeResult = {
        lat: parseFloat(data[0].lat),
        lng: parseFloat(data[0].lon),
        displayName: data[0].display_name,
      };

      setResult(geo);
      setError(null);
      return geo;
    } catch (err: any) {
      setError(err.message || "Geocoding failed.");
      setResult(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const reset = useCallback(() => {
    setResult(null);
    setError(null);
  }, []);

  return { geocode, loading, error, result, reset };
}
