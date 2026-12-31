export interface SeedPlaceInput {
  slug: string;
  name: string;
  city: string;
  type: string;
  description: string;
  bestTime: string;
  budget: string;
  country: string;
  location: string;
  popularActivities: string[];
}

export const DEFAULT_SEED_PLACES: SeedPlaceInput[] = [
  {
    slug: 'goa',
    name: 'Goa',
    city: 'Goa',
    type: 'Beaches',
    description:
      'Golden palm-fringed coastlines, Portuguese heritage architecture, vibrant night markets, and sunset beach shacks along the Arabian Sea.',
    bestTime: 'November to February',
    budget: '₹35,000 - ₹75,000 ($450 - $950)',
    country: 'India',
    location: 'Goa, India',
    popularActivities: [
      'Baga & Palolem Beach sunbathing',
      'Old Goa Basilica of Bom Jesus tour',
      'Dudhsagar Falls jeep safari',
      'Sunset cruise on Mandovi River',
    ],
  },
  {
    slug: 'coorg',
    name: 'Coorg (Kodagu)',
    city: 'Madikeri, Coorg',
    type: 'Hill Stations & Waterfalls',
    description:
      'Lush Western Ghats hill station famous for misty aromatic coffee plantations, cascading Abbey Falls, and spice estates.',
    bestTime: 'October to March',
    budget: '₹25,000 - ₹55,000 ($350 - $750)',
    country: 'India',
    location: 'Karnataka, India',
    popularActivities: [
      'Aromatic coffee & spice plantation walk',
      'Abbey Falls & Iruppu Falls visit',
      'Sunset views at Raja’s Seat Madikeri',
      'Tadiandamol peak trekking',
    ],
  },
  {
    slug: 'manali',
    name: 'Manali & Solang Valley',
    city: 'Manali',
    type: 'Mountains & Snow',
    description:
      'High-altitude Himalayan wonderland with snow-capped peaks, alpine pine forests, roaring Beas river, and thrilling adventure sports in Solang Valley.',
    bestTime: 'October to June',
    budget: '₹30,000 - ₹65,000 ($400 - $900)',
    country: 'India',
    location: 'Himachal Pradesh, India',
    popularActivities: [
      'Solang Valley paragliding & snow activities',
      'Atal Tunnel & Rohtang Pass excursion',
      'Old Manali cafes and wooden temples',
      'Jogini Waterfall nature trek',
    ],
  },
  {
    slug: 'jaipur',
    name: 'Jaipur (Pink City)',
    city: 'Jaipur',
    type: 'Historical Places & Palaces',
    description:
      'Rajasthan’s historic capital adorned with ornate terracotta palaces, towering hilltop Amber Fort, Hawa Mahal facade, and colorful handicraft bazaars.',
    bestTime: 'October to March',
    budget: '₹30,000 - ₹60,000 ($450 - $850)',
    country: 'India',
    location: 'Rajasthan, India',
    popularActivities: [
      'Amber Fort elephant trail & mirror palace',
      'Hawa Mahal & City Palace photography',
      'Nahargarh Fort sunset panoramic view',
      'Johari Bazaar artisan jewelry & textiles',
    ],
  },
  {
    slug: 'kyoto',
    name: 'Kyoto',
    city: 'Kyoto',
    type: 'Temples & Cultural',
    description:
      'Japan’s cultural heart boasting thousands of classical Buddhist temples, sacred vermilion torii shrine tunnels at Fushimi Inari, and serene Arashiyama bamboo groves.',
    bestTime: 'March to May & October to November',
    budget: '₹1,00,000 - ₹2,00,000 ($1,200 - $2,400)',
    country: 'Japan',
    location: 'Kansai, Japan',
    popularActivities: [
      'Walking through Fushimi Inari 10,000 Torii gates',
      'Arashiyama Bamboo Grove meditation walk',
      'Kinkaku-ji (Golden Pavilion) photography',
      'Traditional Gion geisha district evening tour',
    ],
  },
  {
    slug: 'amalfi',
    name: 'Amalfi Coast & Positano',
    city: 'Amalfi & Positano',
    type: 'Coastal & Scenic',
    description:
      'Spectacular Mediterranean coastal wonderland with pastel villages cascading down sheer sea cliffs into sparkling cobalt waters, fragrant lemon groves, and scenic ferries.',
    bestTime: 'May to October',
    budget: '₹1,50,000 - ₹2,90,000 ($1,800 - $3,500)',
    country: 'Italy',
    location: 'Campania, Italy',
    popularActivities: [
      'Positano pastel cliffside stroll & beach clubs',
      'Ravello cliff garden views at Villa Rufolo',
      'Scenic ferry cruise along the Amalfi shoreline',
      'Path of the Gods clifftop hiking trail',
    ],
  },
];
