import goaImg from '../assets/images/dest_goa_1798454167408.jpg';
import coorgImg from '../assets/images/dest_coorg_1798455069229.jpg';
import manaliImg from '../assets/images/dest_manali_1798455070661.jpg';
import jaipurImg from '../assets/images/dest_jaipur_1798455070334.jpg';
import kyotoImg from '../assets/images/dest_kyoto_1798454167062.jpg';
import amalfiImg from '../assets/images/dest_amalfi_1798454164466.jpg';
import type { CrowdLevel } from '../types';
import { KNOWN_LANDMARK_IMAGES } from '../utils/placeImages';
import { DEFAULT_SEED_PLACES } from './seedPlaces';

export interface GalleryPhoto {
  id: string;
  url: string;
  title: string;
  caption: string;
  tag: string;
}

export interface CatalogDestination {
  id: string;
  name: string;
  country: string;
  location: string;
  region: 'Asia' | 'Europe' | 'Americas';
  category:
    | 'Beaches'
    | 'Hill Stations & Waterfalls'
    | 'Mountains & Snow'
    | 'Historical Places & Palaces'
    | 'Temples & Cultural'
    | 'Coastal & Scenic';
  badge: string;
  description: string;
  descriptionKn?: string;
  descriptionHi?: string;
  bestTimeToVisit: string;
  estimatedBudget: string;
  popularActivities: string[];
  imageUrl: string;
  gallery: GalleryPhoto[];
  isHiddenGem?: boolean;
  crowdLevel?: CrowdLevel;
  bestSeason?: string;
  localTip?: string;
  distanceKm?: number;
  isIndoor?: boolean;
  itineraryHighlights?: {
    day: number;
    title: string;
    attraction: string;
  }[];
}

export const TRAVEL_CATALOG: CatalogDestination[] = [
  {
    id: 'mysore-palace',
    name: 'Mysore Palace',
    country: 'India',
    location: 'Mysuru, Karnataka, India',
    region: 'Asia',
    category: 'Historical Places & Palaces',
    badge: 'Royal Heritage',
    description:
      'Grand royal residence of the Wadiyar dynasty in Mysuru featuring Indo-Saracenic domes, stained glass ceilings, carved mahogany doors, and illuminated Sunday evenings.',
    bestTimeToVisit: 'October to March',
    estimatedBudget: '₹15,000 - ₹35,000 ($180 - $420)',
    popularActivities: [
      'Durbar Hall & Royal Courtyard tour',
      'Sunday evening palace illumination',
      'Dasara festival golden lighting',
      'Devaraja Market heritage walk nearby',
    ],
    imageUrl: KNOWN_LANDMARK_IMAGES['mysore palace'],
    gallery: [
      {
        id: 'mysore_palace_1',
        url: KNOWN_LANDMARK_IMAGES['mysore palace'],
        title: 'Mysore Palace Facade',
        caption: 'Indo-Saracenic granite palace arches and gilded central dome in Mysuru.',
        tag: 'Royal Architecture',
      },
      {
        id: 'mysore_palace_2',
        url: KNOWN_LANDMARK_IMAGES['jaganmohan palace'],
        title: 'Jaganmohan Palace Art Gallery',
        caption: 'Historic 19th-century Wadiyar palace housing classical Raja Ravi Varma paintings.',
        tag: 'Art & Heritage',
      },
    ],
    itineraryHighlights: [
      { day: 1, title: 'Mysore Palace & Heritage Walk', attraction: 'Amba Vilas Palace' },
      { day: 2, title: 'Chamundi Hills & Philomena’s', attraction: 'Chamundeshwari Temple' },
      { day: 3, title: 'Mysore Zoo & Brindavan Gardens', attraction: 'KRS Musical Fountains' },
    ],
  },
  {
    id: 'chamundeshwari-temple',
    name: 'Chamundeshwari Temple',
    country: 'India',
    location: 'Chamundi Hills, Mysuru, India',
    region: 'Asia',
    category: 'Temples & Cultural',
    badge: 'Hilltop Sacred Shrine',
    description:
      'Sacred hilltop Dravidian temple dedicated to Goddess Chamundeshwari atop Chamundi Hills overlooking Mysuru, famous for its ornate gopuram and monolithic Nandi statue.',
    bestTimeToVisit: 'October to March',
    estimatedBudget: '₹500 - ₹3,000 ($6 - $36)',
    popularActivities: [
      'Climbing 1,000 stone steps up Chamundi Hill',
      'Darshan of Goddess Chamundeshwari shrine',
      'Giant monolithic Nandi sculpture visit',
      'Panoramic Mysuru skyline viewpoint',
    ],
    imageUrl: KNOWN_LANDMARK_IMAGES['chamundeshwari temple'],
    gallery: [
      {
        id: 'chamundi_1',
        url: KNOWN_LANDMARK_IMAGES['chamundeshwari temple'],
        title: 'Chamundeshwari Temple Gopuram',
        caption: 'Towering sculpted Dravidian gopuram atop Chamundi Hills near Mysuru.',
        tag: 'Hilltop Temple',
      },
    ],
  },
  {
    id: 'brindavan-gardens',
    name: 'Brindavan Gardens',
    country: 'India',
    location: 'KRS Dam, Mysuru, India',
    region: 'Asia',
    category: 'Coastal & Scenic',
    badge: 'Terraced Dam Gardens',
    description:
      'Symmetrical terraced botanical gardens below Krishna Raja Sagara Dam across the Kaveri river, famous for illuminated evening musical fountains.',
    bestTimeToVisit: 'August to March',
    estimatedBudget: '₹500 - ₹2,500 ($6 - $30)',
    popularActivities: [
      'Evening illuminated musical fountain show',
      'Boating on the ornamental garden lake',
      'Walk across Krishna Raja Sagara Dam wall',
    ],
    imageUrl: KNOWN_LANDMARK_IMAGES['brindavan gardens'],
    gallery: [
      {
        id: 'brindavan_1',
        url: KNOWN_LANDMARK_IMAGES['brindavan gardens'],
        title: 'Brindavan Gardens Terraces',
        caption: 'Manicured flowerbeds and symmetrical fountains below Krishna Raja Sagara Dam.',
        tag: 'Botanical Gardens',
      },
    ],
  },
  {
    id: 'st-philomenas-cathedral',
    name: "St. Philomena's Cathedral",
    country: 'India',
    location: 'Mysuru, Karnataka, India',
    region: 'Asia',
    category: 'Historical Places & Palaces',
    badge: 'Neo-Gothic Landmark',
    description:
      'One of Asia’s tallest Neo-Gothic cathedrals in Mysuru featuring twin 175-foot spires, vaulted nave arches, and luminous stained-glass windows.',
    bestTimeToVisit: 'October to March',
    estimatedBudget: 'Free entry',
    popularActivities: [
      'Admiring Neo-Gothic twin spires architecture',
      'Viewing French stained-glass windows',
      'Exploring the subterranean relic crypt',
    ],
    imageUrl: KNOWN_LANDMARK_IMAGES['st philomenas cathedral'],
    gallery: [
      {
        id: 'philomena_1',
        url: KNOWN_LANDMARK_IMAGES['st philomenas cathedral'],
        title: "St. Philomena's Twin Spires",
        caption: 'Towering Neo-Gothic church facade and twin spires in central Mysuru.',
        tag: 'Cathedral Heritage',
      },
    ],
  },
  {
    id: 'mysore-zoo',
    name: 'Mysore Zoo',
    country: 'India',
    location: 'Indiranagar, Mysuru, India',
    region: 'Asia',
    category: 'Hill Stations & Waterfalls',
    badge: 'Historic Zoological Park',
    description:
      'Historic Sri Chamarajendra Zoological Gardens spanning 150+ acres near Karanji Lake, housing giraffes, elephants, white tigers, and conservation exhibits.',
    bestTimeToVisit: 'October to March',
    estimatedBudget: '₹300 - ₹1,500 ($4 - $18)',
    popularActivities: [
      'Morning walk through naturalistic habitats',
      'Battery buggy tour across the zoo loop',
      'Adjacent Karanji Lake aviary & boating',
    ],
    imageUrl: KNOWN_LANDMARK_IMAGES['mysore zoo'],
    gallery: [
      {
        id: 'mysore_zoo_1',
        url: KNOWN_LANDMARK_IMAGES['mysore zoo'],
        title: 'Mysore Zoo Entrance',
        caption: 'Sri Chamarajendra Zoological Gardens gate in Mysuru, Karnataka.',
        tag: 'Wildlife & Nature',
      },
      {
        id: 'karanji_lake_1',
        url: KNOWN_LANDMARK_IMAGES['karanji lake'],
        title: 'Karanji Lake Reserve',
        caption: 'Tranquil birding lake and walk-through aviary bordering Mysore Zoo.',
        tag: 'Lake & Birding',
      },
    ],
  },
  {
    id: 'goa',
    name: 'Goa',
    country: 'India',
    location: 'Goa, India',
    region: 'Asia',
    category: 'Beaches',
    badge: 'Trending Beaches',
    description:
      'Golden palm-fringed coastlines, Portuguese heritage architecture, vibrant night markets, and sunset beach shacks along the Arabian Sea.',
    descriptionKn:
      'ಸುವರ್ಣ ಮರಳಿನ ತೀರಗಳು, ಪೋರ್ಚುಗೀಸ್ ವಾಸ್ತುಶಿಲ್ಪ, ರೋಮಾಂಚಕ ಕಡಲತೀರಗಳು ಮತ್ತು ಸೂರ್ಯಾಸ್ತದ ಸುಂದರ ನೋಟಗಳು.',
    descriptionHi:
      'सुनहरे रेतीले समुद्र तट, पुर्तगाली वास्तुकला, नाइटलाइफ़ और अरब सागर के तट पर मनमोहक सूर्यास्त।',
    bestTimeToVisit: 'November to February',
    estimatedBudget: '₹35,000 - ₹75,000 ($450 - $950)',
    popularActivities: [
      'Baga & Palolem Beach sunbathing',
      'Old Goa Basilica of Bom Jesus tour',
      'Dudhsagar Falls jeep safari',
      'Sunset cruise on Mandovi River',
    ],
    imageUrl: goaImg,
    gallery: [
      {
        id: 'goa_1',
        url: KNOWN_LANDMARK_IMAGES['palolem beach'],
        title: 'Palolem Beach Coastline',
        caption: 'Crescent bay in South Goa lined with swaying coconut palms and seaside shacks.',
        tag: 'Beach & Sunset',
      },
      {
        id: 'goa_2',
        url: KNOWN_LANDMARK_IMAGES['basilica of bom jesus'],
        title: 'Basilica of Bom Jesus, Old Goa',
        caption: 'UNESCO World Heritage Portuguese church with baroque 16th-century stonework.',
        tag: 'Heritage & Culture',
      },
    ],
    itineraryHighlights: [
      { day: 1, title: 'North Goa Beach Hopping', attraction: 'Anjuna & Baga Beaches' },
      { day: 2, title: 'Historic Old Goa & Churches', attraction: 'Basilica of Bom Jesus' },
      { day: 3, title: 'South Goa Serenity & Cruise', attraction: 'Palolem & Mandovi River' },
    ],
  },
  {
    id: 'coorg',
    name: 'Coorg (Kodagu)',
    country: 'India',
    location: 'Karnataka, India',
    region: 'Asia',
    category: 'Hill Stations & Waterfalls',
    badge: 'Coffee Hills & Waterfalls',
    description:
      'Lush Western Ghats hill station famous for misty aromatic coffee plantations, cascading Abbey Falls, and spice estates.',
    descriptionKn:
      'ಹಚ್ಚ ಹಸಿರಿನ ಪಶ್ಚಿಮ ಘಟ್ಟಗಳ ಬೆಟ್ಟದ ತಾಣ, ಪರಿಮಳಯುಕ್ತ ಕಾಫಿ ತೋಟಗಳು, ಸುಂದರ ಅಬ್ಬಿ ಜಲಪಾತ ಮತ್ತು ತಂಪು ಹವಾಮಾನ.',
    descriptionHi:
      'पश्चिमी घाट का हरा-भरा हिल स्टेशन, अपनी सुगंधित कॉफी बागानों, एब्बी वॉटरफॉल और ठंडी जलवायु के लिए प्रसिद्ध।',
    bestTimeToVisit: 'October to March',
    estimatedBudget: '₹25,000 - ₹55,000 ($350 - $750)',
    popularActivities: [
      'Aromatic coffee & spice plantation walk',
      'Abbey Falls & Iruppu Falls visit',
      'Sunset views at Raja’s Seat Madikeri',
      'Tadiandamol peak trekking',
    ],
    imageUrl: coorgImg,
    gallery: [
      {
        id: 'coorg_1',
        url: KNOWN_LANDMARK_IMAGES['tadiandamol'],
        title: 'Western Ghats Coffee Hills',
        caption: 'Emerald Kodagu ridges and misty coffee estates near Tadiandamol.',
        tag: 'Nature & Coffee',
      },
      {
        id: 'coorg_2',
        url: KNOWN_LANDMARK_IMAGES['abbey falls'],
        title: 'Abbey Falls Cascade',
        caption: 'Roaring waterfall tucked inside dense Western Ghats spice plantations.',
        tag: 'Waterfalls',
      },
    ],
    itineraryHighlights: [
      { day: 1, title: 'Coffee Estate & Raja’s Seat', attraction: 'Madikeri Viewpoint' },
      { day: 2, title: 'Abbey Falls & Dubare Camp', attraction: 'Abbey Waterfalls' },
      { day: 3, title: 'Tadiandamol Trek & Spice Walk', attraction: 'Western Ghats Peak' },
    ],
  },
  {
    id: 'manali',
    name: 'Manali & Solang Valley',
    country: 'India',
    location: 'Himachal Pradesh, India',
    region: 'Asia',
    category: 'Mountains & Snow',
    badge: 'Himalayan Snow & Adventure',
    description:
      'High-altitude Himalayan wonderland with snow-capped peaks, alpine pine forests, roaring Beas river, and thrilling adventure sports in Solang Valley.',
    descriptionKn:
      'ಹಿಮಾವೃತ ಶಿಖರಗಳು, ಪೈನ್ ಕಾಡುಗಳು, ಬಿಯಾಸ್ ನದಿ ಮತ್ತು ಸಾಹಸ ಕ್ರೀಡೆಗಳೊಂದಿಗೆ ಹಿಮಾಲಯದ ಅದ್ಭುತ ತಾಣ.',
    descriptionHi:
      'बर्फ से ढकी चोटियों, चीड़ के जंगलों और सोलांग घाटी में रोमांचक खेलों वाला हिमालयी स्वर्ग।',
    bestTimeToVisit: 'October to June',
    estimatedBudget: '₹30,000 - ₹65,000 ($400 - $900)',
    popularActivities: [
      'Solang Valley paragliding & snow activities',
      'Atal Tunnel & Rohtang Pass excursion',
      'Old Manali cafes and wooden temples',
      'Jogini Waterfall nature trek',
    ],
    imageUrl: manaliImg,
    gallery: [
      {
        id: 'manali_1',
        url: KNOWN_LANDMARK_IMAGES['solang valley'],
        title: 'Solang Valley Snow Peaks',
        caption: 'Panoramic snow-dusted Himalayan slopes and alpine meadows in Solang Valley.',
        tag: 'Mountains & Snow',
      },
      {
        id: 'manali_2',
        url: 'https://upload.wikimedia.org/wikipedia/commons/thumb/0/03/Manali_City.jpg/960px-Manali_City.jpg',
        title: 'Manali Himalayan Town',
        caption: 'Deodar pine hillsides and Beas river valley surrounding Manali.',
        tag: 'Alpine Valley',
      },
    ],
    itineraryHighlights: [
      { day: 1, title: 'Old Manali & Hadimba Temple', attraction: 'Cedar Forest Sanctuary' },
      { day: 2, title: 'Solang Valley Snow Adventure', attraction: 'Solang Alpine Valley' },
      { day: 3, title: 'Rohtang Pass & Atal Tunnel', attraction: 'High Altitude Pass' },
    ],
  },
  {
    id: 'jaipur',
    name: 'Jaipur (Pink City)',
    country: 'India',
    location: 'Rajasthan, India',
    region: 'Asia',
    category: 'Historical Places & Palaces',
    badge: 'Royal Forts & Palaces',
    description:
      'Rajasthan’s historic capital adorned with ornate terracotta palaces, towering hilltop Amber Fort, Hawa Mahal facade, and colorful handicraft bazaars.',
    descriptionKn:
      'ರಾಜಸ್ಥಾನದ ಐತಿಹಾಸಿಕ ರಾಜಧಾನಿ, ಭವ್ಯ ಅರಮನೆಗಳು, ಅಂಬರ್ ಕೋಟೆ ಮತ್ತು ವರ್ಣರಂಜಿತ ಮಾರುಕಟ್ಟೆಗಳು.',
    descriptionHi:
      'राजस्थान की ऐतिहासिक राजधानी, हवा महल, आमेर किला और राजसी महलों की जीवंत गुलाबी नगरी।',
    bestTimeToVisit: 'October to March',
    estimatedBudget: '₹30,000 - ₹60,000 ($450 - $850)',
    popularActivities: [
      'Amber Fort elephant trail & mirror palace',
      'Hawa Mahal & City Palace photography',
      'Nahargarh Fort sunset panoramic view',
      'Johari Bazaar artisan jewelry & textiles',
    ],
    imageUrl: jaipurImg,
    gallery: [
      {
        id: 'jaipur_1',
        url: KNOWN_LANDMARK_IMAGES['amber fort'],
        title: 'Amber Fort Citadel',
        caption: 'Majestic Rajput sandstone fortress perched high on the Aravalli hills.',
        tag: 'Palaces & Forts',
      },
      {
        id: 'jaipur_2',
        url: KNOWN_LANDMARK_IMAGES['hawa mahal'],
        title: 'Hawa Mahal Honeycomb Facade',
        caption: 'Iconic pink sandstone palace with 953 intricately carved jharokhas.',
        tag: 'Architecture',
      },
    ],
    itineraryHighlights: [
      { day: 1, title: 'City Palace & Hawa Mahal', attraction: 'Royal Jaipur Heart' },
      { day: 2, title: 'Amber Fort & Jal Mahal', attraction: 'Amber Hilltop Citadel' },
      { day: 3, title: 'Nahargarh Sunset & Bazaars', attraction: 'Panoramic City Views' },
    ],
  },
  {
    id: 'kyoto',
    name: 'Kyoto',
    country: 'Japan',
    location: 'Kansai, Japan',
    region: 'Asia',
    category: 'Temples & Cultural',
    badge: 'Ancient Temples & Zen',
    description:
      'Japan’s cultural heart boasting thousands of classical Buddhist temples, sacred vermilion torii shrine tunnels at Fushimi Inari, and serene Arashiyama bamboo groves.',
    descriptionKn:
      'ಜಪಾನ್‌ನ ಸಾಂಸ್ಕೃತಿಕ ಹೃದಯ, ಪ್ರಾಚೀನ ಬೌದ್ಧ ದೇವಾಲಯಗಳು, ಫುಶಿಮಿ ಇನಾರಿ ಮತ್ತು ಅರಾಶಿಯಾಮಾ ಬಿದಿರಿನ ಕಾಡು.',
    descriptionHi:
      'जापान की सांस्कृतिक राजधानी, ऐतिहासिक बौद्ध मंदिर, फुशिमी इनारी और अराशियामा बांस के उपवन।',
    bestTimeToVisit: 'March to May & October to November',
    estimatedBudget: '₹1,00,000 - ₹2,00,000 ($1,200 - $2,400)',
    popularActivities: [
      'Walking through Fushimi Inari 10,000 Torii gates',
      'Arashiyama Bamboo Grove meditation walk',
      'Kinkaku-ji (Golden Pavilion) photography',
      'Traditional Gion geisha district evening tour',
    ],
    imageUrl: kyotoImg,
    gallery: [
      {
        id: 'kyoto_1',
        url: KNOWN_LANDMARK_IMAGES['fushimi inari'],
        title: 'Fushimi Inari Torii Path',
        caption: 'Vermilion torii gates winding up the forested Mount Inari hillside.',
        tag: 'Temples & Shrines',
      },
      {
        id: 'kyoto_2',
        url: KNOWN_LANDMARK_IMAGES['kinkaku-ji'],
        title: 'Kinkaku-ji Golden Pavilion',
        caption: 'Gold-leaf Zen pavilion reflected across Mirror Pond in northern Kyoto.',
        tag: 'Zen Heritage',
      },
    ],
    itineraryHighlights: [
      { day: 1, title: 'Fushimi Inari & Gion', attraction: 'Torii Gates & Historic Tea Houses' },
      { day: 2, title: 'Arashiyama Bamboo & Tenryu-ji', attraction: 'Bamboo Forest & Zen Gardens' },
      { day: 3, title: 'Kinkaku-ji & Philosopher’s Path', attraction: 'Golden Pavilion' },
    ],
  },
  {
    id: 'amalfi',
    name: 'Amalfi Coast & Positano',
    country: 'Italy',
    location: 'Campania, Italy',
    region: 'Europe',
    category: 'Coastal & Scenic',
    badge: 'Mediterranean Cliffs',
    description:
      'Spectacular Mediterranean coastal wonderland with pastel villages cascading down sheer sea cliffs into sparkling cobalt waters, fragrant lemon groves, and scenic ferries.',
    descriptionKn:
      'ಮೆಡಿಟರೇನಿಯನ್ ಕರಾವಳಿಯ ನಯನಮನೋಹರ ತಾಣ, ಬೆಟ್ಟದ ಮೇಲೆ ಕಟ್ಟಲಾದ ವರ್ಣರಂಜಿತ ಹಳ್ಳಿಗಳು ಮತ್ತು ನೀಲಿ ಸಮುದ್ರ.',
    descriptionHi:
      'भूमध्यसागरीय तटीय स्वर्ग, जहां रंग-बिरंगे गांव चट्टानों से नीले समुद्र में उतरते हैं।',
    bestTimeToVisit: 'May to October',
    estimatedBudget: '₹1,50,000 - ₹2,90,000 ($1,800 - $3,500)',
    popularActivities: [
      'Positano pastel cliffside stroll & beach clubs',
      'Ravello cliff garden views at Villa Rufolo',
      'Scenic ferry cruise along the Amalfi shoreline',
      'Path of the Gods clifftop hiking trail',
    ],
    imageUrl: amalfiImg,
    gallery: [
      {
        id: 'amalfi_1',
        url: KNOWN_LANDMARK_IMAGES['positano'],
        title: 'Positano Pastel Cliff Terraces',
        caption: 'Iconic Italian coastal town clinging dramatically to Tyrrhenian cliffs.',
        tag: 'Coastal & Scenic',
      },
      {
        id: 'amalfi_2',
        url: KNOWN_LANDMARK_IMAGES['villa rufolo'],
        title: 'Villa Rufolo Sea Gardens, Ravello',
        caption: 'Terraced Mediterranean gardens overlooking the azure Gulf of Salerno.',
        tag: 'Scenic Overlooks',
      },
    ],
    itineraryHighlights: [
      { day: 1, title: 'Positano Village & Beach', attraction: 'Spiaggia Grande' },
      { day: 2, title: 'Amalfi Town & Ravello Gardens', attraction: 'Villa Rufolo Gardens' },
      { day: 3, title: 'Path of the Gods Hike', attraction: 'Panoramic Clifftop Trail' },
    ],
  },
];

// Merge Bengaluru + all Hidden Gem entries from DEFAULT_SEED_PLACES so Explore works seamlessly offline/cold
for (const seed of DEFAULT_SEED_PLACES) {
  if (TRAVEL_CATALOG.some((item) => item.id === seed.slug || item.name.toLowerCase() === seed.name.toLowerCase())) {
    const existing = TRAVEL_CATALOG.find(
      (item) => item.id === seed.slug || item.name.toLowerCase() === seed.name.toLowerCase(),
    );
    if (existing) {
      existing.isHiddenGem = seed.isHiddenGem ?? false;
      existing.crowdLevel = seed.crowdLevel ?? (seed.isHiddenGem ? 'Low' : 'High');
      existing.bestSeason = seed.bestSeason ?? seed.bestTime;
      existing.localTip = seed.localTip;
      existing.distanceKm = seed.distanceKm;
      existing.isIndoor = seed.isIndoor;
    }
    continue;
  }
  const region: CatalogDestination['region'] =
    seed.country === 'Italy' ? 'Europe' : 'Asia';
  const category = (
    [
      'Beaches',
      'Hill Stations & Waterfalls',
      'Mountains & Snow',
      'Historical Places & Palaces',
      'Temples & Cultural',
      'Coastal & Scenic',
    ].includes(seed.type)
      ? seed.type
      : 'Coastal & Scenic'
  ) as CatalogDestination['category'];

  TRAVEL_CATALOG.push({
    id: seed.slug,
    name: seed.name,
    country: seed.country,
    location: seed.location,
    region,
    category,
    badge: seed.isHiddenGem ? 'Hidden Gem' : seed.type,
    description: seed.description,
    bestTimeToVisit: seed.bestTimeToVisit || seed.bestTime,
    bestSeason: seed.bestSeason || seed.bestTime,
    estimatedBudget: seed.budget,
    popularActivities: seed.popularActivities,
    imageUrl: seed.imageUrl,
    gallery: [
      {
        id: `${seed.slug}_1`,
        url: seed.imageUrl,
        title: seed.name,
        caption: seed.description,
        tag: seed.isHiddenGem ? 'Hidden Gem' : seed.type,
      },
    ],
    isHiddenGem: seed.isHiddenGem ?? false,
    crowdLevel: seed.crowdLevel ?? (seed.isHiddenGem ? 'Low' : 'High'),
    localTip: seed.localTip,
    distanceKm: seed.distanceKm,
    isIndoor: seed.isIndoor,
  });
}

/**
 * Checks a chat message or prompt for destination references
 * and returns matched catalog items.
 */
export function matchDestinationsFromText(text: string): CatalogDestination[] {
  if (!text || typeof text !== 'string') return [];
  const normalized = text.toLowerCase();

  const matched: CatalogDestination[] = [];

  const checks: { id: string; keywords: string[] }[] = [
    {
      id: 'mysore-palace',
      keywords: ['mysore palace', 'mysore', 'mysuru', 'amba vilas'],
    },
    {
      id: 'chamundeshwari-temple',
      keywords: ['chamundeshwari', 'chamundi hill'],
    },
    {
      id: 'brindavan-gardens',
      keywords: ['brindavan gardens', 'krs dam', 'krishna raja sagara'],
    },
    {
      id: 'st-philomenas-cathedral',
      keywords: ['philomena'],
    },
    {
      id: 'mysore-zoo',
      keywords: ['mysore zoo', 'karanji lake'],
    },
    {
      id: 'goa',
      keywords: ['goa', 'baga', 'calangute', 'anjuna', 'panaji', 'palolem', 'goan'],
    },
    {
      id: 'coorg',
      keywords: ['coorg', 'kodagu', 'madikeri', 'abbey falls', 'raja seat', "raja's seat"],
    },
    {
      id: 'manali',
      keywords: ['manali', 'solang', 'rohtang', 'himachal'],
    },
    {
      id: 'jaipur',
      keywords: ['jaipur', 'pink city', 'amber fort', 'hawa mahal', 'city palace', 'rajasthan'],
    },
    {
      id: 'kyoto',
      keywords: ['kyoto', 'fushimi inari', 'arashiyama', 'gion', 'kinkaku'],
    },
    {
      id: 'amalfi',
      keywords: ['amalfi', 'positano', 'ravello', 'capri'],
    },
  ];

  for (const { id, keywords } of checks) {
    if (keywords.some((k) => normalized.includes(k))) {
      const found = TRAVEL_CATALOG.find((d) => d.id === id);
      if (found && !matched.some((m) => m.id === found.id)) {
        matched.push(found);
      }
    }
  }

  return matched;
}
