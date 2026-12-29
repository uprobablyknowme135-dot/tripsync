// Curated destination guide. Coordinates are the published city-centre coordinates;
// ExplorePage also refines them with utils/geocode.ts when a connection is available.
// Descriptions are general background facts, not live prices, schedules or availability.

export interface Destination {
  id: string;
  name: string;
  country: string;
  description: string;
  highlight: string;
  categories: string[];
  latitude: number;
  longitude: number;
  image?: string;
}

export const EXPLORE_CATEGORIES = ['All', 'City', 'Beach', 'Mountains', 'Desert', 'Culture', 'Adventure', 'Nature', 'Relax', 'Saved'];

export const DESTINATIONS: Destination[] = [
  {
    id: 'lisbon',
    name: 'Lisbon',
    country: 'Portugal',
    categories: ['City', 'Beach', 'Culture'],
    latitude: 38.7223,
    longitude: -9.1393,
    image: 'https://snappbundlestorage.blob.core.windows.net/app-assets/1798476729918-2lykhh/art/explore_city1.jpg',
    highlight: 'Vintage trams, hilltop viewpoints and pastel streets above the Tagus river.',
    description:
      "Portugal's sunlit capital is built across steep hills above the Tagus river. It is known for its vintage yellow trams, tiled facades, fado music and miradouros (viewpoints), with the beaches of Cascais a short train ride away.",
  },
  {
    id: 'zermatt',
    name: 'Zermatt',
    country: 'Switzerland',
    categories: ['Mountains', 'Adventure', 'Nature'],
    latitude: 46.0207,
    longitude: 7.7491,
    image: 'https://snappbundlestorage.blob.core.windows.net/app-assets/1798476729918-2lykhh/art/explore_city2.jpg',
    highlight: 'A car-free Alpine village beneath the Matterhorn with trails in every season.',
    description:
      'Zermatt is a car-free mountain village in the Swiss Alps at the foot of the Matterhorn. Cable cars and cogwheel trains reach high viewpoints, while the village itself is a cluster of wooden chalets, bakeries and lantern-lit lanes.',
  },
  {
    id: 'palm-springs',
    name: 'Palm Springs',
    country: 'United States',
    categories: ['Desert', 'Relax', 'Culture'],
    latitude: 33.8303,
    longitude: -116.5453,
    image: 'https://snappbundlestorage.blob.core.windows.net/app-assets/1798476729918-2lykhh/art/explore_city3.jpg',
    highlight: 'Mid-century architecture, palm-lined boulevards and desert trails.',
    description:
      'Palm Springs is a desert resort city in California, known for its mid-century modern architecture, palm-lined streets and the aerial tramway that climbs Mount San Jacinto. Joshua Tree National Park is a scenic drive away.',
  },
  {
    id: 'kyoto',
    name: 'Kyoto',
    country: 'Japan',
    categories: ['Culture', 'City', 'Nature'],
    latitude: 35.0116,
    longitude: 135.7681,
    highlight: 'Temples, teahouses and carefully tended gardens in the old imperial capital.',
    description:
      "Kyoto was Japan's imperial capital for more than a thousand years. Today it is home to hundreds of temples and shrines, traditional wooden townhouses, bamboo groves and a calm food scene built around seasonal ingredients.",
  },
  {
    id: 'cape-town',
    name: 'Cape Town',
    country: 'South Africa',
    categories: ['Beach', 'Adventure', 'Nature'],
    latitude: -33.9249,
    longitude: 18.4241,
    highlight: 'Table Mountain above beaches, a working harbor and nearby wine valleys.',
    description:
      'Cape Town sits on the southwest coast of South Africa beneath the flat-topped Table Mountain. The city pairs Atlantic beaches and a lively waterfront with hiking trails, colourful historic neighborhoods and day trips to nearby wine regions.',
  },
  {
    id: 'reykjavik',
    name: 'Reykjavik',
    country: 'Iceland',
    categories: ['Adventure', 'Nature', 'City'],
    latitude: 64.1466,
    longitude: -21.9426,
    highlight: 'A compact capital and gateway to geothermal pools and lava fields.',
    description:
      "Reykjavik is Iceland's small, walkable capital on the North Atlantic. It makes an easy base for geothermal lagoons, glacier walks, lava fields and, in the darker months, northern lights hunting.",
  },
];

export function destinationById(id: string): Destination | undefined {
  return DESTINATIONS.find((d) => d.id === id);
}

export function destinationIcon(categories: string[]): string {
  const c = categories || [];
  if (c.includes('Desert')) return 'sunny-outline';
  if (c.includes('Mountains')) return 'trail-sign-outline';
  if (c.includes('Beach')) return 'boat-outline';
  if (c.includes('Culture')) return 'library-outline';
  if (c.includes('Adventure')) return 'compass-outline';
  return 'business-outline';
}
