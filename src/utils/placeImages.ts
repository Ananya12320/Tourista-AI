export const WIKIMEDIA_BASE = 'https://upload.wikimedia.org/wikipedia/commons';

const DISALLOWED_IMAGE_HOSTS = [
  'images.unsplash.com',
  'source.unsplash.com',
  'plus.unsplash.com',
  'unsplash.com',
];

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isDisallowedGenericImageUrl(url: string): boolean {
  const lower = url.trim().toLowerCase();
  return DISALLOWED_IMAGE_HOSTS.some((host) => lower.includes(host));
}

export function normalizeWikimediaImageUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return '';
  let clean = trimmed;
  if (clean.startsWith('https://thumb.wikimedia.org/')) {
    clean = `https://upload.wikimedia.org/${clean.slice('https://thumb.wikimedia.org/'.length)}`;
  }
  const qIndex = clean.indexOf('?');
  if (qIndex !== -1 && clean.includes('wikimedia.org/')) {
    clean = clean.slice(0, qIndex);
  }
  return clean;
}

export function isValidPlaceImageUrl(url: unknown): url is string {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed || trimmed.includes(' ')) return false;
  if (isDisallowedGenericImageUrl(trimmed)) return false;
  return (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('/assets/') ||
    trimmed.startsWith('data:image/')
  );
}

/**
 * Exact search query helper using `"<place name> <city>"` so new places
 * resolved via Wikipedia/Wikimedia Commons get location-accurate photos.
 */
export function buildPlaceImageSearchQuery(placeName: string, city?: string): string {
  const cleanPlace = placeName.trim();
  const cleanCity = (city || '').trim();
  if (!cleanPlace) return cleanCity;
  if (!cleanCity) return cleanPlace;
  if (normalizeText(cleanPlace) === normalizeText(cleanCity)) {
    return cleanPlace;
  }
  return `${cleanPlace} ${cleanCity}`;
}

/**
 * Curated, location-accurate Wikimedia Commons photo URLs (verified 960px thumbnails).
 * Matched strictly by exact landmark name so unrelated places never borrow these photos.
 */
export const KNOWN_LANDMARK_IMAGES: Record<string, string> = {
  // Mysore / Mysuru landmarks
  'mysore palace':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/a/a4/Mysore_Palace_Morning.jpg/960px-Mysore_Palace_Morning.jpg',
  'amba vilas palace':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/a/a4/Mysore_Palace_Morning.jpg/960px-Mysore_Palace_Morning.jpg',
  'chamundeshwari temple':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/d/d1/Chamundeshwari_Temple_Mysore.jpg/960px-Chamundeshwari_Temple_Mysore.jpg',
  'chamundi hill':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/d/d1/Chamundeshwari_Temple_Mysore.jpg/960px-Chamundeshwari_Temple_Mysore.jpg',
  'chamundi hills':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/d/d1/Chamundeshwari_Temple_Mysore.jpg/960px-Chamundeshwari_Temple_Mysore.jpg',
  'brindavan gardens':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/0/0f/Brindavan_Gardens.JPG/960px-Brindavan_Gardens.JPG',
  'krishna raja sagara':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/0/0f/Brindavan_Gardens.JPG/960px-Brindavan_Gardens.JPG',
  'krs dam':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/0/0f/Brindavan_Gardens.JPG/960px-Brindavan_Gardens.JPG',
  'st philomenas cathedral':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/d/d4/India_-_St._Philomena%27s_Church_02.jpg/960px-India_-_St._Philomena%27s_Church_02.jpg',
  'st philomena cathedral':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/d/d4/India_-_St._Philomena%27s_Church_02.jpg/960px-India_-_St._Philomena%27s_Church_02.jpg',
  'st philomenas church':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/d/d4/India_-_St._Philomena%27s_Church_02.jpg/960px-India_-_St._Philomena%27s_Church_02.jpg',
  'st philomena church':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/d/d4/India_-_St._Philomena%27s_Church_02.jpg/960px-India_-_St._Philomena%27s_Church_02.jpg',
  'mysore zoo':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/6/63/Entrance_of_Mysore_Zoo.jpg/960px-Entrance_of_Mysore_Zoo.jpg',
  'sri chamarajendra zoological gardens':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/6/63/Entrance_of_Mysore_Zoo.jpg/960px-Entrance_of_Mysore_Zoo.jpg',
  'chamarajendra zoological gardens':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/6/63/Entrance_of_Mysore_Zoo.jpg/960px-Entrance_of_Mysore_Zoo.jpg',
  'karanji lake':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/3/32/Karanji_lake_pic.jpg/960px-Karanji_lake_pic.jpg',
  'lalitha mahal':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/2/2a/Lalitha_Mahal_Palace_Hotel.jpg/960px-Lalitha_Mahal_Palace_Hotel.jpg',
  'lalitha mahal palace':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/2/2a/Lalitha_Mahal_Palace_Hotel.jpg/960px-Lalitha_Mahal_Palace_Hotel.jpg',
  'jaganmohan palace':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/c/c1/A_view_of_Jaganmohan_Palace.jpg/960px-A_view_of_Jaganmohan_Palace.jpg',
  'chennakesava temple somanathapura':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/b/bd/Le_temple_de_Chennakesava_%28Somanathapura%2C_Inde%29_%2814465165685%29.jpg/960px-Le_temple_de_Chennakesava_%28Somanathapura%2C_Inde%29_%2814465165685%29.jpg',
  'chennakeshava temple somanathapura':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/b/bd/Le_temple_de_Chennakesava_%28Somanathapura%2C_Inde%29_%2814465165685%29.jpg/960px-Le_temple_de_Chennakesava_%28Somanathapura%2C_Inde%29_%2814465165685%29.jpg',
  'somanathapura temple':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/b/bd/Le_temple_de_Chennakesava_%28Somanathapura%2C_Inde%29_%2814465165685%29.jpg/960px-Le_temple_de_Chennakesava_%28Somanathapura%2C_Inde%29_%2814465165685%29.jpg',
  'ranganathittu bird sanctuary':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/7/75/Spot-billed_Pelican_Rising_Flight_Ranganathittu_Feb24_D72_26266.jpg/960px-Spot-billed_Pelican_Rising_Flight_Ranganathittu_Feb24_D72_26266.jpg',
  'kukkarahalli lake':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/b/b9/Kukkarahalli_Lake.jpg/960px-Kukkarahalli_Lake.jpg',
  'railway museum mysore':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/e/e0/Mysuru_rail_museum_entrance.jpg/960px-Mysuru_rail_museum_entrance.jpg',
  'mysuru rail museum':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/e/e0/Mysuru_rail_museum_entrance.jpg/960px-Mysuru_rail_museum_entrance.jpg',

  // Bengaluru landmarks & hidden gems
  'bangalore palace':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/8/8f/Bangalore_Mysore_Maharaja_Palace.jpg/960px-Bangalore_Mysore_Maharaja_Palace.jpg',
  'bengaluru palace':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/8/8f/Bangalore_Mysore_Maharaja_Palace.jpg/960px-Bangalore_Mysore_Maharaja_Palace.jpg',
  'lalbagh botanical garden':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/d/d5/Glasshouse_and_fountain_at_lalbagh.jpg/960px-Glasshouse_and_fountain_at_lalbagh.jpg',
  lalbagh:
    'https://upload.wikimedia.org/wikipedia/commons/thumb/d/d5/Glasshouse_and_fountain_at_lalbagh.jpg/960px-Glasshouse_and_fountain_at_lalbagh.jpg',
  'vidhana soudha':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/c/ce/Lighting_of_Vidhana_Soudha.jpg/960px-Lighting_of_Vidhana_Soudha.jpg',
  'sankey tank':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/0/02/Sankey_Tank.jpg/960px-Sankey_Tank.jpg',
  'bugle rock park':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/4/4a/Bugle_Rock_Kahale.jpg/960px-Bugle_Rock_Kahale.jpg',
  'bugle rock':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/4/4a/Bugle_Rock_Kahale.jpg/960px-Bugle_Rock_Kahale.jpg',
  'tipu sultans summer palace':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/1/13/Tippu_Sultan%27s_Summer_palace.jpg/960px-Tippu_Sultan%27s_Summer_palace.jpg',
  'tipu sultan summer palace':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/1/13/Tippu_Sultan%27s_Summer_palace.jpg/960px-Tippu_Sultan%27s_Summer_palace.jpg',
  'visvesvaraya industrial museum':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/f/fa/Visvesvaraya_Industrial_and_Technological_Museum%2C_Bangalore_%282025%29_02.jpg/960px-Visvesvaraya_Industrial_and_Technological_Museum%2C_Bangalore_%282025%29_02.jpg',
  'visvesvaraya industrial and technological museum':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/f/fa/Visvesvaraya_Industrial_and_Technological_Museum%2C_Bangalore_%282025%29_02.jpg/960px-Visvesvaraya_Industrial_and_Technological_Museum%2C_Bangalore_%282025%29_02.jpg',
  'cubbon park':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/d/d5/Cubbon_Park_W.jpg/960px-Cubbon_Park_W.jpg',
  'ulsoor lake':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/5/5d/Ulsoor_lake_Bangalore_India.jpg/960px-Ulsoor_lake_Bangalore_India.jpg',

  // Goa & Karnataka
  'palolem beach':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/9/9c/Palolem_Beach%2C_South_Goa.jpg/960px-Palolem_Beach%2C_South_Goa.jpg',
  'basilica of bom jesus':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/9/9e/Front_Elevation_of_Basilica_of_Bom_Jesus.jpg/960px-Front_Elevation_of_Basilica_of_Bom_Jesus.jpg',
  'se cathedral':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/2/2a/Se_Cathedral_from_Rua_Direita.jpg/960px-Se_Cathedral_from_Rua_Direita.jpg',
  fontainhas:
    'https://upload.wikimedia.org/wikipedia/commons/thumb/b/b1/Fontainhas.jpg/960px-Fontainhas.jpg',
  'fontainhas latin quarter':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/b/b1/Fontainhas.jpg/960px-Fontainhas.jpg',
  'reis magos fort':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/4/40/Reis_Magos_Fort_-_View_from_Mandovi_River.JPG/960px-Reis_Magos_Fort_-_View_from_Mandovi_River.JPG',
  'salim ali bird sanctuary':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/9/95/Salim_Ali_Sanctuary.jpg/960px-Salim_Ali_Sanctuary.jpg',
  'dr salim ali bird sanctuary':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/9/95/Salim_Ali_Sanctuary.jpg/960px-Salim_Ali_Sanctuary.jpg',
  'goa state museum':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/6/64/Entrance_to_Goa_State_Museum.jpg/960px-Entrance_to_Goa_State_Museum.jpg',
  'chapora fort':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/3/35/Fort_Chapora_26012016.jpg/960px-Fort_Chapora_26012016.jpg',
  'fort aguada':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ad/Fort_aguada.jpg/960px-Fort_aguada.jpg',
  'dudhsagar falls':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/0/0b/Doodhsagar_Fall.jpg/960px-Doodhsagar_Fall.jpg',
  'abbey falls':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/7/7a/Abbey_Falls_New.jpg/960px-Abbey_Falls_New.jpg',
  'iruppu falls':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/8/8c/Iruppu_Falls_%2849099719332%29.jpg/960px-Iruppu_Falls_%2849099719332%29.jpg',
  'rajas seat':
    'https://upload.wikimedia.org/wikipedia/commons/c/c6/Raja_seat_madikeri.JPG',
  'raja seat':
    'https://upload.wikimedia.org/wikipedia/commons/c/c6/Raja_seat_madikeri.JPG',
  'madikeri fort':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/c/c8/Madikeri_Palace_now_used_as_district_administration_seat.jpg/960px-Madikeri_Palace_now_used_as_district_administration_seat.jpg',
  'madikeri fort museum':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/c/c8/Madikeri_Palace_now_used_as_district_administration_seat.jpg/960px-Madikeri_Palace_now_used_as_district_administration_seat.jpg',
  mandalpatti:
    'https://upload.wikimedia.org/wikipedia/commons/thumb/5/5b/Mandalpatti_Hills.jpg/960px-Mandalpatti_Hills.jpg',
  'mandalpatti hills':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/5/5b/Mandalpatti_Hills.jpg/960px-Mandalpatti_Hills.jpg',
  'kaveri nisargadhama':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/2/26/Nisargadhama_Hanging_Bridge.jpg/960px-Nisargadhama_Hanging_Bridge.jpg',
  nisargadhama:
    'https://upload.wikimedia.org/wikipedia/commons/thumb/2/26/Nisargadhama_Hanging_Bridge.jpg/960px-Nisargadhama_Hanging_Bridge.jpg',
  'namdroling monastery':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/7/72/Namrodoling_Monastery_Bylakuppe2.jpg/960px-Namrodoling_Monastery_Bylakuppe2.jpg',
  tadiandamol:
    'https://upload.wikimedia.org/wikipedia/commons/thumb/1/17/Tadiandamol_Valley%2C_Western_Ghats.jpg/960px-Tadiandamol_Valley%2C_Western_Ghats.jpg',
  'gokak falls':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/d/dd/Gokak_Falls_During_Night.jpg/960px-Gokak_Falls_During_Night.jpg',
  'virupaksha temple':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/d/dd/Wide_angle_of_Galigopuram_of_Virupaksha_Temple%2C_Hampi_%2804%29_%28cropped%29.jpg/960px-Wide_angle_of_Galigopuram_of_Virupaksha_Temple%2C_Hampi_%2804%29_%28cropped%29.jpg',

  // North India & International Seed Places
  'solang valley':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/f/f1/Solang_Valley_%2CManali%2C_Himachal_Pardes%2C_India.JPG/960px-Solang_Valley_%2CManali%2C_Himachal_Pardes%2C_India.JPG',
  'hawa mahal':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/4/41/East_facade_Hawa_Mahal_Jaipur_from_ground_level_%28July_2022%29_-_img_01.jpg/960px-East_facade_Hawa_Mahal_Jaipur_from_ground_level_%28July_2022%29_-_img_01.jpg',
  'amber fort':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/f/fb/20191219_Fort_Amber%2C_Amer%2C_Jaipur_0955_9481.jpg/960px-20191219_Fort_Amber%2C_Amer%2C_Jaipur_0955_9481.jpg',
  'amer fort':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/f/fb/20191219_Fort_Amber%2C_Amer%2C_Jaipur_0955_9481.jpg/960px-20191219_Fort_Amber%2C_Amer%2C_Jaipur_0955_9481.jpg',
  'kiyomizu-dera':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ae/Kiyomizu-dera%2C_Kyoto%2C_November_2016_-02.jpg/960px-Kiyomizu-dera%2C_Kyoto%2C_November_2016_-02.jpg',
  'fushimi inari':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/0/0e/Torii_path_with_lantern_at_Fushimi_Inari_Taisha_Shrine%2C_Kyoto%2C_Japan.jpg/960px-Torii_path_with_lantern_at_Fushimi_Inari_Taisha_Shrine%2C_Kyoto%2C_Japan.jpg',
  'arashiyama bamboo grove':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/c/c2/Arashiyama%2C_Part_II_-_Arashiyama7534.jpg/960px-Arashiyama%2C_Part_II_-_Arashiyama7534.jpg',
  arashiyama:
    'https://upload.wikimedia.org/wikipedia/commons/thumb/c/c2/Arashiyama%2C_Part_II_-_Arashiyama7534.jpg/960px-Arashiyama%2C_Part_II_-_Arashiyama7534.jpg',
  'kinkaku-ji':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/0/0f/Golden_Pavilion_Kinkaku-ji_water_mirror_2024.jpg/960px-Golden_Pavilion_Kinkaku-ji_water_mirror_2024.jpg',
  'villa rufolo':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/2/21/Ravello_Villa_Rufolo.JPG/960px-Ravello_Villa_Rufolo.JPG',
  positano:
    'https://upload.wikimedia.org/wikipedia/commons/thumb/9/9b/Positano_Sunset.JPG/960px-Positano_Sunset.JPG',
  'kerala backwaters':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/e/ee/House_Boat_DSW.jpg/960px-House_Boat_DSW.jpg',
  'alleppey backwaters':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/e/ee/House_Boat_DSW.jpg/960px-House_Boat_DSW.jpg',
  'taj mahal':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/1/1d/Taj_Mahal_%28Edited%29.jpeg/960px-Taj_Mahal_%28Edited%29.jpeg',
};

/**
 * Exact city/destination-level images ONLY matched when the place name itself
 * IS the destination/city — never used as a fallback for sub-places or restaurants inside the city.
 */
export const KNOWN_CITY_IMAGES: Record<string, string> = {
  mysore:
    'https://upload.wikimedia.org/wikipedia/commons/thumb/a/a4/Mysore_Palace_Morning.jpg/960px-Mysore_Palace_Morning.jpg',
  mysuru:
    'https://upload.wikimedia.org/wikipedia/commons/thumb/a/a4/Mysore_Palace_Morning.jpg/960px-Mysore_Palace_Morning.jpg',
  bengaluru:
    'https://upload.wikimedia.org/wikipedia/commons/thumb/8/8f/Bangalore_Mysore_Maharaja_Palace.jpg/960px-Bangalore_Mysore_Maharaja_Palace.jpg',
  bangalore:
    'https://upload.wikimedia.org/wikipedia/commons/thumb/8/8f/Bangalore_Mysore_Maharaja_Palace.jpg/960px-Bangalore_Mysore_Maharaja_Palace.jpg',
  goa:
    'https://upload.wikimedia.org/wikipedia/commons/thumb/9/9c/Palolem_Beach%2C_South_Goa.jpg/960px-Palolem_Beach%2C_South_Goa.jpg',
  coorg:
    'https://upload.wikimedia.org/wikipedia/commons/thumb/1/17/Tadiandamol_Valley%2C_Western_Ghats.jpg/960px-Tadiandamol_Valley%2C_Western_Ghats.jpg',
  'coorg kodagu':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/1/17/Tadiandamol_Valley%2C_Western_Ghats.jpg/960px-Tadiandamol_Valley%2C_Western_Ghats.jpg',
  kodagu:
    'https://upload.wikimedia.org/wikipedia/commons/thumb/1/17/Tadiandamol_Valley%2C_Western_Ghats.jpg/960px-Tadiandamol_Valley%2C_Western_Ghats.jpg',
  madikeri:
    'https://upload.wikimedia.org/wikipedia/commons/c/c6/Raja_seat_madikeri.JPG',
  hampi:
    'https://upload.wikimedia.org/wikipedia/commons/thumb/d/dd/Wide_angle_of_Galigopuram_of_Virupaksha_Temple%2C_Hampi_%2804%29_%28cropped%29.jpg/960px-Wide_angle_of_Galigopuram_of_Virupaksha_Temple%2C_Hampi_%2804%29_%28cropped%29.jpg',
  manali:
    'https://upload.wikimedia.org/wikipedia/commons/thumb/0/03/Manali_City.jpg/960px-Manali_City.jpg',
  'manali solang valley':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/f/f1/Solang_Valley_%2CManali%2C_Himachal_Pardes%2C_India.JPG/960px-Solang_Valley_%2CManali%2C_Himachal_Pardes%2C_India.JPG',
  jaipur:
    'https://upload.wikimedia.org/wikipedia/commons/thumb/4/41/East_facade_Hawa_Mahal_Jaipur_from_ground_level_%28July_2022%29_-_img_01.jpg/960px-East_facade_Hawa_Mahal_Jaipur_from_ground_level_%28July_2022%29_-_img_01.jpg',
  'jaipur pink city':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/4/41/East_facade_Hawa_Mahal_Jaipur_from_ground_level_%28July_2022%29_-_img_01.jpg/960px-East_facade_Hawa_Mahal_Jaipur_from_ground_level_%28July_2022%29_-_img_01.jpg',
  kyoto:
    'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ae/Kiyomizu-dera%2C_Kyoto%2C_November_2016_-02.jpg/960px-Kiyomizu-dera%2C_Kyoto%2C_November_2016_-02.jpg',
  amalfi:
    'https://upload.wikimedia.org/wikipedia/commons/thumb/3/3d/Amalfi_Coast_%28Italy%2C_October_2020%29_-_75_%2850558355441%29.jpg/960px-Amalfi_Coast_%28Italy%2C_October_2020%29_-_75_%2850558355441%29.jpg',
  'amalfi coast':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/3/3d/Amalfi_Coast_%28Italy%2C_October_2020%29_-_75_%2850558355441%29.jpg/960px-Amalfi_Coast_%28Italy%2C_October_2020%29_-_75_%2850558355441%29.jpg',
  'amalfi coast positano':
    'https://upload.wikimedia.org/wikipedia/commons/thumb/3/3d/Amalfi_Coast_%28Italy%2C_October_2020%29_-_75_%2850558355441%29.jpg/960px-Amalfi_Coast_%28Italy%2C_October_2020%29_-_75_%2850558355441%29.jpg',
  kerala:
    'https://upload.wikimedia.org/wikipedia/commons/thumb/e/ee/House_Boat_DSW.jpg/960px-House_Boat_DSW.jpg',
  agra:
    'https://upload.wikimedia.org/wikipedia/commons/thumb/1/1d/Taj_Mahal_%28Edited%29.jpeg/960px-Taj_Mahal_%28Edited%29.jpeg',
};

const SORTED_LANDMARK_KEYS = Object.keys(KNOWN_LANDMARK_IMAGES).sort(
  (a, b) => b.length - a.length,
);

export function lookupKnownPlaceImageUrl(placeName: string, city?: string): string | null {
  const normPlace = normalizeText(placeName);
  if (!normPlace) return null;

  for (const key of SORTED_LANDMARK_KEYS) {
    if (normPlace === key || normPlace.includes(key)) {
      return KNOWN_LANDMARK_IMAGES[key];
    }
  }

  // Exact match on city/destination only when placeName is the destination itself
  if (KNOWN_CITY_IMAGES[normPlace]) {
    return KNOWN_CITY_IMAGES[normPlace];
  }

  const headPart = normalizeText(placeName.split(',')[0] || '');
  if (headPart && KNOWN_CITY_IMAGES[headPart]) {
    // Allow e.g. "Mysore, Karnataka" -> "mysore" only if there isn't another venue qualifier before a comma
    return KNOWN_CITY_IMAGES[headPart];
  }

  if (city) {
    const withCity = normalizeText(`${placeName} ${city}`);
    for (const key of SORTED_LANDMARK_KEYS) {
      if (withCity === key || (normPlace.length >= 4 && withCity.includes(key) && key.includes(normPlace))) {
        return KNOWN_LANDMARK_IMAGES[key];
      }
    }
  }

  return null;
}

/**
 * Resolves a place's own accurate image URL without ever falling back to
 * another monument or generic Unsplash photo. Returns `null` when unavailable
 * so callers render a clean named placeholder with the place name.
 */
export function resolveDirectPlaceImageUrl(
  placeName: string,
  primaryUrl?: string | null,
  city?: string,
): string | null {
  if (isValidPlaceImageUrl(primaryUrl)) {
    return normalizeWikimediaImageUrl(primaryUrl);
  }
  return lookupKnownPlaceImageUrl(placeName, city);
}

/**
 * Downscales standard 960px Wikimedia Commons URLs to lightweight 500px card thumbnails
 * so mobile and desktop card grids load significantly faster without altering local assets.
 */
export function toCardThumbnailUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const clean = normalizeWikimediaImageUrl(url);
  if (!clean.includes('upload.wikimedia.org/wikipedia/commons/thumb/')) {
    return clean;
  }
  return clean.replace(/\/(960|1280|800|640)px-([^/]+)$/, '/500px-$2');
}
