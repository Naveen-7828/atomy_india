import { Platform } from 'react-native';
import * as Location from 'expo-location';

function buildFormattedAddress(parts) {
  return parts
    .map((p) => (p ? String(p).trim() : ''))
    .filter(Boolean)
    .filter((val, idx, arr) => arr.indexOf(val) === idx)
    .join(', ');
}

export async function fetchCurrentGpsLocation() {
  if (Platform.OS === 'web') {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      throw new Error('Geolocation is not supported in this browser.');
    }
    const coords = await new Promise((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(
        (pos) => resolve(pos.coords),
        (err) => reject(new Error(err?.message || 'Location permission denied.')),
        { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 }
      );
    });

    try {
      const resp = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${coords.latitude}&lon=${coords.longitude}&zoom=18&addressdetails=1`
      );
      const data = await resp.json();
      const a = data?.address || {};
      const street = [a.house_number, a.road, a.suburb || a.neighbourhood || a.village]
        .filter(Boolean)
        .join(', ');
      const city = a.city || a.town || a.county || a.state_district || '';
      const state = a.state || '';
      const pincode = a.postcode || '';
      const formatted =
        buildFormattedAddress([street, city, state, pincode ? `PIN: ${pincode}` : '']) ||
        data?.display_name ||
        `${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)}`;

      return {
        latitude: coords.latitude,
        longitude: coords.longitude,
        city,
        state,
        pincode,
        formattedAddress: formatted,
      };
    } catch {
      return {
        latitude: coords.latitude,
        longitude: coords.longitude,
        city: '',
        state: '',
        pincode: '',
        formattedAddress: `${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)}`,
      };
    }
  }

  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== 'granted') {
    throw new Error('Location permission denied. Please enable GPS in device settings.');
  }

  const pos = await Location.getCurrentPositionAsync({
    accuracy: Location.Accuracy.Balanced,
  });
  const { latitude, longitude } = pos.coords;

  try {
    const places = await Location.reverseGeocodeAsync({ latitude, longitude });
    const g = places && places[0] ? places[0] : {};
    const line1 = [g.name, g.street, g.district || g.subregion].filter(Boolean).join(', ');
    const city = g.city || g.subregion || '';
    const state = g.region || '';
    const pincode = g.postalCode || '';
    const formatted =
      buildFormattedAddress([line1, city, state, pincode ? `PIN: ${pincode}` : '']) ||
      `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;

    return {
      latitude,
      longitude,
      city,
      state,
      pincode,
      formattedAddress: formatted,
    };
  } catch {
    return {
      latitude,
      longitude,
      city: '',
      state: '',
      pincode: '',
      formattedAddress: `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`,
    };
  }
}
