export interface Station {
  id: string;
  name: string;
  location: string;
  country: string;
  coordinates: [number, number]; // [longitude, latitude]
  streamUrl: string;
  genre: string;
  description?: string;
  isPlayable: boolean;
  timezone: string;
  broadcastWindow: {
    start: string; // HH:mm (station local time)
    end: string; // HH:mm (station local time)
  };
}
