import React, { useEffect, useRef } from 'react';
import Hls from 'hls.js';

interface BackgroundPlayerProps {
  url: string;
  onError?: () => void;
}

const BackgroundPlayer: React.FC<BackgroundPlayerProps> = ({ url, onError }) => {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const handleError = () => {
       if (onError) onError();
    };

    let hls: Hls | null = null;

    if (Hls.isSupported()) {
      hls = new Hls({
        enableWorker: true,
        lowLatencyMode: true,
        autoStartLoad: true,
      });
      hls.loadSource(url);
      hls.attachMedia(video);
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        video.play().catch(() => {
          // Auto-play might fail if not muted, but we set muted={true} prop
        });
      });
      hls.on(Hls.Events.ERROR, (event, data) => {
        if (data.fatal) {
            handleError();
        }
      });
    } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = url;
      video.addEventListener('loadedmetadata', () => {
        video.play().catch(() => {});
      });
      video.addEventListener('error', handleError);
    } else {
        // Not supported
        handleError();
    }
    
    // Catch standard video errors (404, network error)
    video.addEventListener('error', handleError);

    return () => {
      if (hls) {
        hls.destroy();
      }
      video.removeEventListener('error', handleError);
    };
  }, [url, onError]);

  return (
    <div className="absolute inset-0 w-full h-full overflow-hidden pointer-events-none">
      <video
        ref={videoRef}
        className="w-full h-full object-cover scale-110" // scale to remove potential black borders
        muted
        loop
        playsInline
        autoPlay
      />
      {/* Gradient Overlay for text readability */}
      <div className="absolute inset-0 bg-gradient-to-r from-[#0f1014] via-[#0f1014]/60 to-transparent" />
      <div className="absolute inset-0 bg-gradient-to-t from-[#0f1014] via-transparent to-black/20" />
    </div>
  );
};

export default BackgroundPlayer;