import React, { useEffect, useState, useRef, useMemo, useCallback } from 'react';
import { Search, Home, Compass, Play, Plus, Shuffle, ChevronLeft, X, Filter } from 'lucide-react';
import { fetchChannels } from './services/iptvService';
import { CategoryGroup, Channel } from './types';
import VideoPlayer from './components/VideoPlayer';
import BackgroundPlayer from './components/BackgroundPlayer';

// Fallback image if video fails or while loading
const HERO_FALLBACK = "https://picsum.photos/1920/1080?grayscale&blur=2";

type ViewState = 'Home' | 'Search' | 'Discover';

const FlagIcon = ({ countryCode, className = "" }: { countryCode?: string, className?: string }) => {
  if (!countryCode) return null;
  
  // Fix for UK code which is often 'UK' in IPTV lists but 'GB' in ISO/FlagCDN
  let code = countryCode.toLowerCase();
  if (code === 'uk') code = 'gb';

  // Use flagcdn for nice looking flags
  return (
    <img 
      src={`https://flagcdn.com/w80/${code}.png`} 
      alt={countryCode}
      className={`rounded-sm object-cover shadow-sm ${className}`}
      onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }}
      loading="lazy"
    />
  );
};

const App: React.FC = () => {
  const [categories, setCategories] = useState<CategoryGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeChannel, setActiveChannel] = useState<Channel | null>(null);
  const [featuredChannel, setFeaturedChannel] = useState<Channel | null>(null);
  const [currentView, setCurrentView] = useState<ViewState>('Home');
  
  // Search & Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string | null>(null);
  const [selectedCountryFilter, setSelectedCountryFilter] = useState<string | null>(null);

  const [isSidebarHovered, setIsSidebarHovered] = useState(false);
  
  // Ref for horizontal scrolling of rows
  const rowRefs = useRef<(HTMLDivElement | null)[]>([]);

  // Helper to pick random channel
  const getRandomChannel = useCallback((cats: CategoryGroup[] = categories): Channel | null => {
    if (cats.length === 0) return null;
    // Flatten
    const all = cats.flatMap(c => c.channels);
    if (all.length === 0) return null;
    return all[Math.floor(Math.random() * all.length)];
  }, [categories]);

  useEffect(() => {
    const loadData = async () => {
      const data = await fetchChannels();
      setCategories(data);
      setLoading(false);
      
      // Pick a random featured channel from Movies or Sports for the Hero
      const priorityCats = ['Movies', 'Sports', 'Documentary', 'Entertainment'];
      let found = null;
      for (const catName of priorityCats) {
        const cat = data.find(c => c.name.toLowerCase().includes(catName.toLowerCase()));
        if (cat && cat.channels.length > 0) {
          // Pick random
          const randomIndex = Math.floor(Math.random() * Math.min(cat.channels.length, 20));
          found = cat.channels[randomIndex];
          break;
        }
      }
      if (!found && data.length > 0 && data[0].channels.length > 0) {
        found = data[0].channels[0];
      }
      setFeaturedChannel(found);
    };
    loadData();
  }, []);

  const handleShuffle = () => {
    const randomCh = getRandomChannel();
    if (randomCh) {
        setActiveChannel(randomCh);
    }
  };

  const rotateFeaturedChannel = () => {
    // Called when background player fails (likely geo-blocked or offline)
    // We pick another random channel to replace it
    // Debounce this slightly or check if we have categories
    if (categories.length === 0) return;
    
    // console.log("Rotating featured channel due to error...");
    const nextChannel = getRandomChannel();
    if (nextChannel && nextChannel.id !== featuredChannel?.id) {
        setFeaturedChannel(nextChannel);
    }
  };

  // Filter logic for Search
  const searchResults = useMemo(() => {
    const hasQuery = searchQuery.trim().length > 0;
    const hasCatFilter = !!selectedCategoryFilter;
    const hasCountryFilter = !!selectedCountryFilter;

    // Return empty if no search criteria is active
    if (!hasQuery && !hasCatFilter && !hasCountryFilter) return [];

    const results: Channel[] = [];
    const lowerQuery = searchQuery.toLowerCase();
    
    let count = 0;
    // Iterate through all categories
    for (const cat of categories) {
        // 1. Category Filter Check (Broad level)
        if (hasCatFilter && cat.name !== selectedCategoryFilter) continue;

        for (const ch of cat.channels) {
            // 2. Country Filter Check
            if (hasCountryFilter && ch.country !== selectedCountryFilter) continue;

            // 3. Text Search Check
            if (hasQuery && !ch.name.toLowerCase().includes(lowerQuery)) continue;

            results.push(ch);
            count++;
        }
        if (count > 500) break; // Limit search results for performance
    }
    return results;
  }, [searchQuery, categories, selectedCategoryFilter, selectedCountryFilter]);

  // Derived countries list
  const allCountries = useMemo(() => {
    const stats: Record<string, number> = {};
    categories.forEach(cat => {
        cat.channels.forEach(ch => {
            if (ch.country) {
                stats[ch.country] = (stats[ch.country] || 0) + 1;
            }
        });
    });
    return Object.entries(stats)
        .sort((a, b) => b[1] - a[1]) // Most channels first
        .map(([code, count]) => ({ code, count }));
  }, [categories]);

  // Derived categories list for filter
  const allCategoriesList = useMemo(() => {
    return categories.map(c => c.name).sort();
  }, [categories]);

  // View Components
  const renderHome = () => (
    <>
      {/* Hero Section */}
      <div className="relative w-full h-[85vh] overflow-hidden -mt-16 group/hero">
        {featuredChannel ? (
          <>
            <div className="absolute inset-0 transition-transform duration-[20s] ease-linear group-hover/hero:scale-105">
               {/* Use BackgroundPlayer for live feed or fallback image */}
               <BackgroundPlayer 
                 url={featuredChannel.url} 
                 onError={rotateFeaturedChannel} 
               />
            </div>
          </>
        ) : (
           <img src={HERO_FALLBACK} className="w-full h-full object-cover" alt="Loading" />
        )}

        {/* Hero Content */}
        <div className="absolute inset-0 flex flex-col justify-center px-12 md:px-16 pt-32 z-10">
          {loading ? (
             <div className="animate-pulse space-y-4 max-w-2xl">
               <div className="h-4 w-32 bg-gray-700 rounded" />
               <div className="h-16 w-3/4 bg-gray-700 rounded" />
             </div>
          ) : featuredChannel ? (
            <div className="max-w-3xl space-y-6 animate-fade-in-up">
              <div className="flex items-center gap-3 mb-2">
                 <div className="w-1 h-8 bg-blue-600 rounded-full shadow-[0_0_15px_rgba(37,99,235,0.8)]"></div>
                 <span className="text-blue-100 font-bold tracking-[0.2em] text-sm uppercase shadow-black drop-shadow-md">Featured Live Stream</span>
              </div>
              
              <h1 className="text-6xl md:text-8xl font-black leading-none tracking-tighter text-white drop-shadow-2xl line-clamp-2">
                {featuredChannel.name}
              </h1>
              
              <div className="flex items-center gap-4 text-white font-medium text-sm">
                <span className="text-blue-400 font-bold">98% Match</span>
                <span className="text-gray-400">Live</span>
                <span className="border border-gray-500 px-1 text-xs bg-black/30 backdrop-blur">HD</span>
                <div className="flex items-center gap-2 text-gray-300">
                  {featuredChannel.country && <FlagIcon countryCode={featuredChannel.country} className="h-4 w-6" />}
                  <span>{featuredChannel.category}</span>
                </div>
              </div>

              <p className="text-lg text-white drop-shadow-md line-clamp-3 font-medium opacity-90 max-w-2xl text-shadow-sm">
                Watch {featuredChannel.name} broadcasting live. 
                Experience premium {featuredChannel.category.toLowerCase()} content from around the globe.
              </p>

              <div className="flex items-center gap-4 pt-4">
                <button 
                  onClick={() => setActiveChannel(featuredChannel)}
                  className="bg-blue-600 text-white px-8 py-3 rounded hover:bg-blue-700 hover:shadow-[0_0_20px_rgba(37,99,235,0.5)] transition-all font-bold flex items-center gap-3 text-lg transform hover:scale-105 active:scale-95"
                >
                  <Play size={24} className="fill-current" />
                  <span>Play Now</span>
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {/* Rows */}
      <div className="relative -mt-32 z-20 pb-20 space-y-12 pl-12 md:pl-16 bg-gradient-to-b from-transparent to-[#141414] pt-20">
        {categories.slice(0, 20).map((cat, catIndex) => ( // Only render first 20 categories for perf
          <div key={cat.name} className="space-y-3 group/row">
            <h3 className="text-xl text-gray-100 font-semibold hover:text-blue-400 cursor-pointer transition-colors flex items-center gap-2 pl-2 border-l-4 border-transparent hover:border-blue-600">
              {cat.name} <span className="text-xs text-blue-500 opacity-0 group-hover/row:opacity-100 transition-opacity font-bold uppercase tracking-wide">View All</span>
            </h3>
            
            <div 
              className="flex gap-4 overflow-x-auto overflow-y-hidden py-6 no-scrollbar scroll-smooth px-2"
              ref={el => rowRefs.current[catIndex] = el}
            >
              {cat.channels.slice(0, 30).map((channel) => ( // Limit to 30 channels per row for home view perf
                <div 
                  key={channel.id}
                  onClick={() => setActiveChannel(channel)}
                  className="relative flex-none w-72 aspect-video bg-[#202020] rounded-md overflow-hidden cursor-pointer transition-all duration-300 hover:scale-110 hover:z-50 hover:shadow-[0_10px_40px_rgba(0,0,0,0.8)] group/card origin-center border border-white/5 hover:border-blue-500/50"
                >
                  {/* Channel Flag Badge */}
                  {channel.country && (
                     <div className="absolute top-2 right-2 z-10 opacity-0 group-hover/card:opacity-100 transition-opacity delay-100">
                        <FlagIcon countryCode={channel.country} className="w-6 shadow-md" />
                     </div>
                  )}

                  {/* Image */}
                  <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-[#202020] to-[#101010]">
                    <img 
                      src={channel.logo || `https://ui-avatars.com/api/?name=${encodeURIComponent(channel.name)}&background=random&color=fff&background=2563eb`} 
                      alt={channel.name}
                      className="max-w-[70%] max-h-[70%] object-contain drop-shadow-xl opacity-80 group-hover/card:opacity-100 transition-all duration-300 group-hover/card:scale-110"
                      onError={(e) => {
                        const target = e.target as HTMLImageElement;
                        // Fallback to avatar if logo fails
                        if (!target.src.includes('ui-avatars.com')) {
                           target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(channel.name)}&background=random&color=fff&background=2563eb`;
                        }
                      }}
                      loading="lazy"
                    />
                  </div>
                  
                  {/* Hover Meta */}
                  <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent opacity-0 group-hover/card:opacity-100 flex flex-col justify-end p-4 transition-opacity duration-300">
                    <div className="flex items-center gap-2 mb-2 translate-y-4 group-hover/card:translate-y-0 transition-transform duration-300">
                      <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center cursor-pointer hover:bg-blue-400 hover:text-white transition-colors">
                        <Play size={12} fill="currentColor" className="text-black group-hover:text-white ml-0.5" />
                      </div>
                    </div>
                    
                    <div className="transform translate-y-4 group-hover/card:translate-y-0 transition-transform duration-300 delay-75">
                      <h4 className="font-bold text-white text-base leading-tight drop-shadow-md truncate">{channel.name}</h4>
                      <div className="flex items-center gap-2 mt-1 text-[10px] font-bold text-gray-300">
                        <span className="text-green-400">Live</span>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
        {categories.length > 20 && (
            <div className="text-center pb-12">
                <button 
                  onClick={() => setCurrentView('Discover')}
                  className="px-8 py-3 bg-gray-800 hover:bg-blue-600 rounded-full font-bold transition-colors"
                >
                    View All Categories
                </button>
            </div>
        )}
      </div>
    </>
  );

  const renderSearch = () => (
    <div className="pt-24 px-12 md:px-16 min-h-screen">
      <div className="max-w-6xl mx-auto">
        {/* Search Input */}
        <div className="relative mb-8">
           <Search className="absolute left-6 top-1/2 transform -translate-y-1/2 text-gray-400 group-focus-within:text-blue-500 transition-colors" size={28} />
           <input 
             type="text" 
             autoFocus
             placeholder="Search titles, people, genres" 
             className="w-full bg-[#202020] border-b-2 border-transparent focus:border-blue-600 text-white text-3xl py-6 pl-20 pr-6 outline-none placeholder-gray-600 transition-all"
             value={searchQuery}
             onChange={(e) => setSearchQuery(e.target.value)}
           />
           {searchQuery && (
              <button 
                onClick={() => setSearchQuery('')}
                className="absolute right-6 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-white"
              >
                 <X size={24} />
              </button>
           )}
        </div>

        {/* Filters Section */}
        <div className="mb-12 space-y-6">
            <div className="flex items-center gap-2 text-gray-400 mb-2">
                <Filter size={16} />
                <span className="text-xs font-bold uppercase tracking-widest">Filters</span>
            </div>

            {/* Categories Chips */}
            <div className="flex gap-3 overflow-x-auto no-scrollbar pb-2 mask-linear-fade">
                <button 
                    onClick={() => setSelectedCategoryFilter(null)}
                    className={`px-5 py-2 rounded-full text-sm font-bold whitespace-nowrap transition-all border ${!selectedCategoryFilter ? 'bg-blue-600 text-white border-blue-500 shadow-[0_0_15px_rgba(37,99,235,0.4)]' : 'bg-[#1a1a1a] text-gray-400 border-white/10 hover:border-white/30 hover:text-white'}`}
                >
                    All Categories
                </button>
                {allCategoriesList.map(cat => (
                    <button
                    key={cat}
                    onClick={() => setSelectedCategoryFilter(cat === selectedCategoryFilter ? null : cat)}
                    className={`px-5 py-2 rounded-full text-sm font-bold whitespace-nowrap transition-all border ${cat === selectedCategoryFilter ? 'bg-blue-600 text-white border-blue-500 shadow-[0_0_15px_rgba(37,99,235,0.4)]' : 'bg-[#1a1a1a] text-gray-400 border-white/10 hover:border-white/30 hover:text-white'}`}
                    >
                    {cat}
                    </button>
                ))}
            </div>

            {/* Country Chips */}
            <div className="flex gap-3 overflow-x-auto no-scrollbar pb-2">
                <button 
                    onClick={() => setSelectedCountryFilter(null)}
                    className={`px-5 py-2 rounded-full text-sm font-bold whitespace-nowrap transition-all border ${!selectedCountryFilter ? 'bg-blue-600 text-white border-blue-500 shadow-[0_0_15px_rgba(37,99,235,0.4)]' : 'bg-[#1a1a1a] text-gray-400 border-white/10 hover:border-white/30 hover:text-white'}`}
                >
                    All Countries
                </button>
                {allCountries.map(({ code, count }) => (
                    <button
                    key={code}
                    onClick={() => setSelectedCountryFilter(code === selectedCountryFilter ? null : code)}
                    className={`flex items-center gap-2 px-5 py-2 rounded-full text-sm font-bold whitespace-nowrap transition-all border ${code === selectedCountryFilter ? 'bg-blue-600 text-white border-blue-500 shadow-[0_0_15px_rgba(37,99,235,0.4)]' : 'bg-[#1a1a1a] text-gray-400 border-white/10 hover:border-white/30 hover:text-white'}`}
                    >
                    <FlagIcon countryCode={code} className="w-4" />
                    <span>{code}</span>
                    <span className="text-[10px] opacity-60 ml-1">({count})</span>
                    </button>
                ))}
            </div>
        </div>

        {/* Results Header */}
        {(searchQuery || selectedCategoryFilter || selectedCountryFilter) && (
          <div className="mb-6 text-gray-400 flex items-center gap-2">
            <span className="w-2 h-2 bg-blue-500 rounded-full"></span>
            {searchResults.length === 0 ? "No channels found" : `Found ${searchResults.length} channels`}
            {selectedCategoryFilter && <span className="text-white">in <span className="font-bold text-blue-400">{selectedCategoryFilter}</span></span>}
            {selectedCountryFilter && <span className="text-white">from <span className="font-bold text-blue-400">{selectedCountryFilter}</span></span>}
            {searchQuery && <span className="text-white">matching "<span className="font-bold text-white">{searchQuery}</span>"</span>}
          </div>
        )}

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6">
          {searchResults.map(channel => (
             <div 
               key={channel.id}
               onClick={() => setActiveChannel(channel)}
               className="bg-[#181818] aspect-video rounded-md hover:scale-105 transition-all duration-300 cursor-pointer relative group overflow-hidden border border-white/5 hover:border-blue-500/30 hover:shadow-2xl hover:z-10"
             >
                {channel.country && (
                   <div className="absolute top-2 left-2 z-10">
                      <FlagIcon countryCode={channel.country} className="w-5 opacity-80" />
                   </div>
                )}
                
                <div className="absolute inset-0 flex items-center justify-center p-6">
                  <img 
                    src={channel.logo || `https://ui-avatars.com/api/?name=${encodeURIComponent(channel.name)}&background=random&color=fff&background=2563eb`}
                    alt={channel.name}
                    className="max-w-full max-h-full object-contain opacity-70 group-hover:opacity-100 transition-opacity"
                    onError={(e) => {
                      const target = e.target as HTMLImageElement;
                      if (!target.src.includes('ui-avatars.com')) {
                         target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(channel.name)}&background=random&color=fff&background=2563eb`;
                      }
                    }}
                    loading="lazy"
                  />
                </div>
                
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-blue-900/90 to-transparent p-4 translate-y-full group-hover:translate-y-0 transition-transform duration-300 flex items-end justify-center">
                  <span className="text-white text-sm font-bold tracking-wide drop-shadow-md truncate w-full text-center px-2">{channel.name}</span>
                </div>
             </div>
          ))}
        </div>
      </div>
    </div>
  );

  const renderDiscover = () => (
    <div className="pt-24 px-12 md:px-16 min-h-screen">
      <h1 className="text-5xl font-black mb-12 bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-white">
        Global Discovery
      </h1>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
        {categories.map(cat => (
          <div 
            key={cat.name} 
            className="h-48 bg-[#1a1a1a] rounded-xl p-6 hover:-translate-y-2 hover:shadow-[0_20px_40px_-15px_rgba(37,99,235,0.3)] transition-all duration-300 cursor-pointer border border-white/5 hover:border-blue-500/40 relative overflow-hidden group"
            onClick={() => {
              setSearchQuery('');
              setSelectedCategoryFilter(cat.name);
              setCurrentView('Search');
            }}
          >
            {/* Background Gradient Blob */}
            <div className="absolute -right-10 -top-10 w-40 h-40 bg-blue-600/20 rounded-full blur-3xl group-hover:bg-blue-600/30 transition-colors" />
            
            <div className="relative z-10 h-full flex flex-col justify-between">
              <div>
                <h2 className="text-3xl font-bold text-white mb-2 group-hover:text-blue-400 transition-colors truncate">{cat.name}</h2>
                <div className="flex items-center gap-2">
                   <div className="h-1 w-8 bg-blue-600 rounded-full" />
                   <p className="text-gray-400 text-sm font-medium">{cat.channels.length} Live Channels</p>
                </div>
              </div>
              
              <div className="flex items-center gap-2 text-xs text-gray-500 uppercase tracking-widest font-bold group-hover:text-white transition-colors">
                <span>Browse Collection</span>
                <span className="group-hover:translate-x-1 transition-transform">→</span>
              </div>
            </div>

            <div className="absolute -right-6 -bottom-6 opacity-10 group-hover:opacity-30 transition-all duration-500 transform rotate-12 scale-125 group-hover:scale-150 grayscale group-hover:grayscale-0">
               {cat.channels[0]?.logo && <img src={cat.channels[0].logo} className="w-40 h-40 object-contain" />}
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  // Sidebar Nav Item Helper
  const NavIcon = ({ icon: Icon, name, view }: { icon: any, name: string, view: ViewState }) => (
    <div 
      onClick={() => setCurrentView(view)}
      className={`group relative flex items-center cursor-pointer py-5 px-6 transition-all duration-300 ${currentView === view ? 'text-white' : 'text-gray-500 hover:text-white'}`}
    >
      <div className={`absolute left-0 top-2 bottom-2 w-1.5 bg-blue-600 rounded-r-md transition-all duration-300 ${currentView === view ? 'opacity-100 scale-y-100' : 'opacity-0 scale-y-50'}`} />
      
      <div className={`relative z-10 transition-transform duration-300 ${currentView === view ? 'scale-110' : 'group-hover:scale-110'}`}>
         <Icon size={26} strokeWidth={currentView === view ? 2.5 : 2} />
      </div>

      <span className={`ml-5 font-bold tracking-wide whitespace-nowrap overflow-hidden transition-all duration-500 ${isSidebarHovered ? 'max-w-[200px] opacity-100 translate-x-0' : 'max-w-0 opacity-0 -translate-x-4'}`}>
        {name}
      </span>
      
      {/* Glow effect for active item */}
      {currentView === view && (
         <div className="absolute inset-0 bg-blue-600/10 blur-xl opacity-50" />
      )}
    </div>
  );

  const ActionIcon = ({ icon: Icon, name, onClick }: { icon: any, name: string, onClick: () => void }) => (
    <div 
      onClick={onClick}
      className={`group relative flex items-center cursor-pointer py-5 px-6 transition-all duration-300 text-gray-500 hover:text-white`}
    >
      <div className={`absolute left-0 top-2 bottom-2 w-1.5 bg-purple-500 rounded-r-md transition-all duration-300 opacity-0 scale-y-50 group-hover:opacity-100 group-hover:scale-y-75`} />
      
      <div className={`relative z-10 transition-transform duration-300 group-hover:scale-110 group-active:scale-95`}>
         <Icon size={26} strokeWidth={2} />
      </div>

      <span className={`ml-5 font-bold tracking-wide whitespace-nowrap overflow-hidden transition-all duration-500 ${isSidebarHovered ? 'max-w-[200px] opacity-100 translate-x-0' : 'max-w-0 opacity-0 -translate-x-4'}`}>
        {name}
      </span>
    </div>
  );

  return (
    <div className="bg-[#0f0f0f] min-h-screen text-white overflow-x-hidden font-sans">
      
      {/* Left Sidebar */}
      <nav 
        className={`fixed left-0 top-0 bottom-0 z-50 bg-black/95 flex flex-col pt-24 transition-all duration-500 cubic-bezier(0.4, 0, 0.2, 1) border-r border-white/5 ${isSidebarHovered ? 'w-72 shadow-[10px_0_30px_rgba(0,0,0,0.5)]' : 'w-24'}`}
        onMouseEnter={() => setIsSidebarHovered(true)}
        onMouseLeave={() => setIsSidebarHovered(false)}
      >
        <div className="flex flex-col gap-2">
          <NavIcon icon={Search} name="Search" view="Search" />
          <NavIcon icon={Home} name="Home" view="Home" />
          <NavIcon icon={Compass} name="Discover" view="Discover" />
          
          <div className="my-2 border-t border-white/5 mx-4" />
          
          <ActionIcon icon={Shuffle} name="Shuffle" onClick={handleShuffle} />
        </div>
      </nav>

      {/* Main Content */}
      <main className={`transition-all duration-500 ease-in-out ${isSidebarHovered ? 'pl-72' : 'pl-24'}`}>
        {currentView === 'Home' && renderHome()}
        {currentView === 'Search' && renderSearch()}
        {currentView === 'Discover' && renderDiscover()}
      </main>

      {/* Global Video Player Overlay */}
      {activeChannel && (
        <VideoPlayer 
          url={activeChannel.url} 
          name={activeChannel.name} 
          onClose={() => setActiveChannel(null)} 
        />
      )}
    </div>
  );
};

export default App;