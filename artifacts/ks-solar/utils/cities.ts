export interface CityInfo {
  name: string;
  lat: number;
  lon: number;
}

export const PAKISTANI_CITIES: CityInfo[] = [
  { name: "Lahore", lat: 31.5204, lon: 74.3587 },
  { name: "Karachi", lat: 24.8607, lon: 67.0011 },
  { name: "Islamabad", lat: 33.6844, lon: 73.0479 },
  { name: "Faisalabad", lat: 31.4504, lon: 73.1350 },
  { name: "Rawalpindi", lat: 33.5651, lon: 73.0169 },
  { name: "Multan", lat: 30.1575, lon: 71.5249 },
  { name: "Peshawar", lat: 34.0151, lon: 71.5249 },
  { name: "Quetta", lat: 30.1798, lon: 66.9750 },
  { name: "Gujranwala", lat: 32.1617, lon: 74.1883 },
  { name: "Hyderabad", lat: 25.3960, lon: 68.3578 },
  { name: "Sialkot", lat: 32.4945, lon: 74.5229 },
  { name: "Bahawalpur", lat: 29.3956, lon: 71.6836 },
  { name: "Sargodha", lat: 32.0836, lon: 72.6711 },
  { name: "Sukkur", lat: 27.7052, lon: 68.8570 },
  { name: "Larkana", lat: 27.5600, lon: 68.2141 },
  { name: "Abbottabad", lat: 34.1688, lon: 73.2215 },
  { name: "Mardan", lat: 34.1985, lon: 72.0450 },
  { name: "Rahim Yar Khan", lat: 28.4212, lon: 70.2957 },
  { name: "Sahiwal", lat: 30.6706, lon: 73.1064 },
  { name: "Gujrat", lat: 32.5730, lon: 74.0786 },
];

export const DEFAULT_CITY = "Lahore";

export function getCityInfo(name: string): CityInfo {
  const found = PAKISTANI_CITIES.find(
    (c) => c.name.toLowerCase() === name.toLowerCase()
  );
  return found ?? PAKISTANI_CITIES[0];
}
