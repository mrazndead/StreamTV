import { Channel, CategoryGroup } from '../types';

const CHANNELS_METADATA_URL = 'https://iptv-org.github.io/api/channels.json';
const MAIN_PLAYLIST_URL = 'https://iptv-org.github.io/iptv/index.m3u';

interface ChannelMeta {
  id: string;
  name: string;
  country: string;
  categories: string[];
  logo?: string;
}

const getCountryFromId = (id: string): string | undefined => {
  const parts = id.split('.');
  const suffix = parts[parts.length - 1];
  if (suffix && suffix.length === 2 && /^[a-zA-Z]{2}$/.test(suffix)) {
    return suffix.toUpperCase();
  }
  return undefined;
};

const parseM3U = (content: string, metadataMap: Map<string, ChannelMeta>): CategoryGroup[] => {
  const lines = content.split('\n');
  const groups: Record<string, Channel[]> = {};
  
  let currentChannel: Partial<Channel> = {};

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    if (line.startsWith('#EXTINF:')) {
      const infoParts = line.split(',');
      const displayName = infoParts[infoParts.length - 1]?.trim() || 'Unknown Channel';
      
      const logoMatch = line.match(/tvg-logo="([^"]*)"/);
      let logo = logoMatch ? logoMatch[1] : '';

      const groupMatch = line.match(/group-title="([^"]*)"/);
      let category = groupMatch ? groupMatch[1] : '';

      let countryMatch = line.match(/tvg-country="([^"]*)"/);
      let country = countryMatch ? countryMatch[1] : undefined;

      const idMatch = line.match(/tvg-id="([^"]*)"/);
      const tvgId = idMatch ? idMatch[1] : '';

      // Enrich from metadata if ID exists
      if (tvgId && metadataMap.has(tvgId)) {
        const meta = metadataMap.get(tvgId)!;
        
        // If country is missing in M3U, take from metadata
        if (!country && meta.country) {
            country = meta.country;
        }

        // If category is missing or vague, take from metadata
        if ((!category || category === 'Uncategorized' || category === 'Other') && meta.categories && meta.categories.length > 0) {
            category = meta.categories[0]; // Take primary category
        }
        
        // If logo is missing, take from metadata
        if (!logo && meta.logo) {
            logo = meta.logo;
        }
      }

      // Cleanup Category
      if (category.includes(';')) category = category.split(';')[0];
      if (!category) category = 'Other';

      // Fallback for country from ID if still missing
      if (!country && tvgId) {
        country = getCountryFromId(tvgId);
      }

      currentChannel = {
        id: tvgId || crypto.randomUUID(),
        name: displayName,
        logo: logo,
        category: category,
        country: country
      };

    } else if (line.startsWith('http')) {
      if (currentChannel.name) {
        const channel = {
            ...currentChannel,
            url: line
        } as Channel;

        // Grouping
        if (!groups[channel.category]) {
            groups[channel.category] = [];
        }
        groups[channel.category].push(channel);
        
        currentChannel = {};
      }
    }
  }

  const sortedCategories = Object.keys(groups).sort().map(name => ({
      name,
      channels: groups[name]
  }));

  return sortedCategories.filter(g => g.channels.length > 0);
};

export const fetchChannels = async (): Promise<CategoryGroup[]> => {
  try {
    // Parallel fetch for speed
    const [metaResponse, playlistResponse] = await Promise.all([
        fetch(CHANNELS_METADATA_URL).catch(() => null),
        fetch(MAIN_PLAYLIST_URL)
    ]);

    if (!playlistResponse.ok) throw new Error('Network response was not ok');
    const playlistText = await playlistResponse.text();

    const metadataMap = new Map<string, ChannelMeta>();
    
    if (metaResponse && metaResponse.ok) {
        try {
            const metaJson = await metaResponse.json();
            if (Array.isArray(metaJson)) {
                metaJson.forEach((item: any) => {
                    if (item.id) {
                        metadataMap.set(item.id, {
                            id: item.id,
                            name: item.name,
                            country: item.country,
                            categories: item.categories,
                            logo: item.logo
                        });
                    }
                });
            }
        } catch (e) {
            console.warn("Failed to parse channels metadata", e);
        }
    }

    return parseM3U(playlistText, metadataMap);
  } catch (e) {
    console.error('Failed to fetch channels:', e);
    return [];
  }
};