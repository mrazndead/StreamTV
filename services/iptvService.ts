import { Channel, CategoryGroup } from '../types';

// Expanded category list to include all major feeds from iptv-org
// This matches the comprehensive coverage found in similar apps like iptv.garden
const CATEGORY_URLS = {
  Animation: 'https://iptv-org.github.io/iptv/categories/animation.m3u',
  Auto: 'https://iptv-org.github.io/iptv/categories/auto.m3u',
  Business: 'https://iptv-org.github.io/iptv/categories/business.m3u',
  Classic: 'https://iptv-org.github.io/iptv/categories/classic.m3u',
  Comedy: 'https://iptv-org.github.io/iptv/categories/comedy.m3u',
  Cooking: 'https://iptv-org.github.io/iptv/categories/cooking.m3u',
  Culture: 'https://iptv-org.github.io/iptv/categories/culture.m3u',
  Documentary: 'https://iptv-org.github.io/iptv/categories/documentary.m3u',
  Education: 'https://iptv-org.github.io/iptv/categories/education.m3u',
  Entertainment: 'https://iptv-org.github.io/iptv/categories/entertainment.m3u',
  Family: 'https://iptv-org.github.io/iptv/categories/family.m3u',
  General: 'https://iptv-org.github.io/iptv/categories/general.m3u',
  Kids: 'https://iptv-org.github.io/iptv/categories/kids.m3u',
  Lifestyle: 'https://iptv-org.github.io/iptv/categories/lifestyle.m3u',
  Movies: 'https://iptv-org.github.io/iptv/categories/movies.m3u',
  Music: 'https://iptv-org.github.io/iptv/categories/music.m3u',
  News: 'https://iptv-org.github.io/iptv/categories/news.m3u',
  Outdoor: 'https://iptv-org.github.io/iptv/categories/outdoor.m3u',
  Relax: 'https://iptv-org.github.io/iptv/categories/relax.m3u',
  Science: 'https://iptv-org.github.io/iptv/categories/science.m3u',
  Series: 'https://iptv-org.github.io/iptv/categories/series.m3u',
  Shop: 'https://iptv-org.github.io/iptv/categories/shop.m3u',
  Sports: 'https://iptv-org.github.io/iptv/categories/sports.m3u',
  Travel: 'https://iptv-org.github.io/iptv/categories/travel.m3u',
  Weather: 'https://iptv-org.github.io/iptv/categories/weather.m3u'
};

const parseM3U = (content: string, categoryName: string): Channel[] => {
  const lines = content.split('\n');
  const channels: Channel[] = [];
  let currentChannel: Partial<Channel> = {};

  for (let line of lines) {
    line = line.trim();
    if (!line) continue;

    if (line.startsWith('#EXTINF:')) {
      // Parse metadata
      // Example: #EXTINF:-1 tvg-id="CNN.us" tvg-logo="https://..." group-title="News" tvg-country="US",CNN
      const infoParts = line.split(',');
      const displayName = infoParts[infoParts.length - 1] || 'Unknown Channel';
      
      // Extract logo
      const logoMatch = line.match(/tvg-logo="([^"]*)"/);
      const logo = logoMatch ? logoMatch[1] : '';

      // Extract country
      const countryMatch = line.match(/tvg-country="([^"]*)"/);
      const country = countryMatch ? countryMatch[1] : undefined;

      currentChannel = {
        name: displayName.trim(),
        logo: logo,
        category: categoryName,
        country: country,
        id: crypto.randomUUID()
      };
    } else if (line.startsWith('http')) {
      // It's a URL
      if (currentChannel.name) {
        channels.push({
            ...currentChannel,
            url: line
        } as Channel);
        currentChannel = {};
      }
    }
  }
  return channels;
};

export const fetchChannels = async (): Promise<CategoryGroup[]> => {
  const categories: CategoryGroup[] = [];

  const promises = Object.entries(CATEGORY_URLS).map(async ([catName, url]) => {
    try {
      const response = await fetch(url);
      if (!response.ok) return null;
      const text = await response.text();
      const channels = parseM3U(text, catName);
      
      // Removed filters that hid channels without logos or limited the count.
      // Now returning all valid channels found in the playlist.
      const validChannels = channels.filter(c => c.url && c.name);

      if (validChannels.length > 0) {
        return {
          name: catName,
          channels: validChannels
        };
      }
      return null;
    } catch (e) {
      console.error(`Failed to fetch ${catName}`, e);
      return null;
    }
  });

  const results = await Promise.all(promises);
  results.forEach(res => {
    if (res) categories.push(res);
  });

  return categories;
};