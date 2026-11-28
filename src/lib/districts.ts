/** Approximate district-centre coordinates, used when a phone can't share its location. */
export interface District {
  id: string;
  nameUr: string;
  nameEn: string;
  lat: number;
  lon: number;
}

export const DISTRICTS: District[] = [
  { id: "multan", nameUr: "ملتان", nameEn: "Multan", lat: 30.1575, lon: 71.5249 },
  { id: "vehari", nameUr: "وہاڑی", nameEn: "Vehari", lat: 30.0445, lon: 72.3556 },
  { id: "khanewal", nameUr: "خانیوال", nameEn: "Khanewal", lat: 30.3017, lon: 71.9321 },
  { id: "bahawalpur", nameUr: "بہاولپور", nameEn: "Bahawalpur", lat: 29.3956, lon: 71.6836 },
  { id: "lodhran", nameUr: "لودھراں", nameEn: "Lodhran", lat: 29.5339, lon: 71.6324 },
  { id: "rahim-yar-khan", nameUr: "رحیم یار خان", nameEn: "Rahim Yar Khan", lat: 28.4202, lon: 70.2952 },
  { id: "dg-khan", nameUr: "ڈیرہ غازی خان", nameEn: "D.G. Khan", lat: 30.0561, lon: 70.6348 },
  { id: "faisalabad", nameUr: "فیصل آباد", nameEn: "Faisalabad", lat: 31.4504, lon: 73.135 },
  { id: "sahiwal", nameUr: "ساہیوال", nameEn: "Sahiwal", lat: 30.6682, lon: 73.1114 },
  { id: "sanghar", nameUr: "سانگھڑ", nameEn: "Sanghar", lat: 26.0464, lon: 68.9481 },
  { id: "hyderabad", nameUr: "حیدرآباد", nameEn: "Hyderabad", lat: 25.396, lon: 68.3578 },
  { id: "islamabad", nameUr: "اسلام آباد", nameEn: "Islamabad", lat: 33.6844, lon: 73.0479 },
];
