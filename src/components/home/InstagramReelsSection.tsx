"use client";

import React, { useState, useEffect, useRef } from "react";
import Image from "next/image";
import {
  Instagram,
  Heart,
  MessageCircle,
  Send,
  Bookmark,
  Play,
  Pause,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Volume2,
  VolumeX,
} from "lucide-react";

interface ReelItem {
  id: string;
  url: string;
  title: string;
  fabric: string;
  views: string;
  likes: string;
  comments: string;
  duration: string;
  image: string;
  videoUrl: string;
  caption: string;
}

const INSTAGRAM_PROFILE_URL = "https://www.instagram.com/zuhi_hijabs?lqvp=OTF4YjNrcDFidXAx";

// All 7 Real Zuhi Hijabs Instagram Reels downloaded from user's links
const REELS: ReelItem[] = [
  {
    id: "DgFwnVPAhMG",
    url: "https://www.instagram.com/reel/DgFwnVPAhMG/?avpt=c25nZmhmMTA0eWh6",
    title: "Signature Satin Silk Hijab Drape ✨",
    fabric: "Satin Silk Collection",
    views: "184K",
    likes: "8.9K",
    comments: "420",
    duration: "0:28",
    image: "/videos/reels/reel-1.jpg",
    videoUrl: "/videos/reels/reel-1.mp4",
    caption: "Luxe Champagne Satin Silk drape — high sheen with zero slips. Perfect for weddings & festive evenings ♡",
  },
  {
    id: "Df929TRAaow",
    url: "https://www.instagram.com/reel/Df929TRAaow/?bqrl=MXd3amVwMDg5cWo3cg==",
    title: "Everyday Dusty Rose Jersey Tutorial 🌸",
    fabric: "Premium Cotton Jersey",
    views: "245K",
    likes: "14.2K",
    comments: "610",
    duration: "0:30",
    image: "/videos/reels/reel-2.jpg",
    videoUrl: "/videos/reels/reel-2.mp4",
    caption: "The 30-second no-fuss morning drape using our #1 bestselling Dusty Rose Jersey. Stays put all day long!",
  },
  {
    id: "Df7gydcA5TQ",
    url: "https://www.instagram.com/reel/Df7gydcA5TQ/?jplx=eGhhdnIweWxjN3Jk",
    title: "Royal Wedding Guest Style Guide 💍",
    fabric: "Festive Occasion Series",
    views: "310K",
    likes: "19.5K",
    comments: "980",
    duration: "0:35",
    image: "/videos/reels/reel-3.jpg",
    videoUrl: "/videos/reels/reel-3.mp4",
    caption: "How to style rich jewel tones with magnetic pins for family celebrations without ruining delicate fabrics.",
  },
  {
    id: "Df4vaAYAgVG",
    url: "https://www.instagram.com/reel/Df4vaAYAgVG/?knvt=c3YxdjBtaGV4Nmlj",
    title: "College & Office Ready Instant Drape 🏃‍♀️",
    fabric: "Instant Hijab Collection",
    views: "198K",
    likes: "11.3K",
    comments: "540",
    duration: "0:22",
    image: "/videos/reels/reel-4.jpg",
    videoUrl: "/videos/reels/reel-4.mp4",
    caption: "Slip on, wrap once, step out. Zero safety pins needed. Breathable cotton that never gives you a headache.",
  },
  {
    id: "Df2Lenugwqy",
    url: "https://www.instagram.com/reel/Df2Lenugwqy/?lqvp=MnYxd2FxZW1qZ3p3",
    title: "Royal Plum Modal Silk Soft Pleats 🌙",
    fabric: "Modal Silk Collection",
    views: "280K",
    likes: "16.7K",
    comments: "730",
    duration: "0:33",
    image: "/videos/reels/reel-5.jpg",
    videoUrl: "/videos/reels/reel-5.mp4",
    caption: "Silky soft modal drape with natural fall. Loved by thousands of sisters for its cool-touch feeling.",
  },
  {
    id: "DfxFJgYArJA",
    url: "https://www.instagram.com/reel/DfxFJgYArJA/?hvrq=MW9yaXFvaTc1NDdpcQ==",
    title: "Midnight Black Jersey — Non-Slip 🖤",
    fabric: "Heavy Cotton Jersey",
    views: "350K",
    likes: "21.0K",
    comments: "1.1K",
    duration: "0:25",
    image: "/videos/reels/reel-6.jpg",
    videoUrl: "/videos/reels/reel-6.mp4",
    caption: "True jet black with neatly finished edges. Opaque, non-slip, and stays deep black even after 50+ washes.",
  },
  {
    id: "Dfwu0KGA30u",
    url: "https://www.instagram.com/reel/Dfwu0KGA30u/?cnvx=OXMwcWN3eWVtMWZ4",
    title: "Breezy Korean Chiffon Styling 🌅",
    fabric: "Chiffon Collection",
    views: "165K",
    likes: "9.8K",
    comments: "415",
    duration: "0:29",
    image: "/videos/reels/reel-7.jpg",
    videoUrl: "/videos/reels/reel-7.mp4",
    caption: "Featherlight chiffon in berry wine tones. Effortlessly flowy, pairs gracefully with abayas & ethnic wear.",
  },
];

export const InstagramReelsSection: React.FC = () => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(true);
  const videoRef = useRef<HTMLVideoElement>(null);
  const total = REELS.length;

  const nextReel = () => setCurrentIndex((prev) => (prev + 1) % total);
  const prevReel = () => setCurrentIndex((prev) => (prev - 1 + total) % total);

  // Auto-play the video whenever currentIndex changes
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.currentTime = 0;
      videoRef.current
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    }
  }, [currentIndex]);

  const togglePlay = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!videoRef.current) return;
    if (isPlaying) {
      videoRef.current.pause();
      setIsPlaying(false);
    } else {
      videoRef.current.play();
      setIsPlaying(true);
    }
  };

  const toggleMute = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!videoRef.current) return;
    videoRef.current.muted = !isMuted;
    setIsMuted(!isMuted);
  };

  const activeReel = REELS[currentIndex];

  // Helper to fetch reel at relative offset (-2, -1, 0, +1, +2)
  const getReelAt = (offset: number) => {
    const idx = (currentIndex + offset + total * 10) % total;
    return { reel: REELS[idx], index: idx };
  };

  return (
    <section className="py-6 sm:py-8 lg:py-10 bg-[#1f0b29] text-white relative overflow-hidden border-t-2 border-[#4a165c]">
      {/* Ambient Boutique Background Glows */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[350px] bg-[#7b2d8e]/20 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute top-6 right-10 w-52 h-52 bg-[#b1276f]/15 rounded-full blur-[80px] pointer-events-none" />

      <div className="max-w-[1350px] mx-auto px-3 sm:px-6 relative z-10">
        
        {/* ========================================================
            1. SECTION HEADER (Compact)
           ======================================================== */}
        <div className="text-center max-w-2xl mx-auto mb-4 sm:mb-6">
          <a
            href={INSTAGRAM_PROFILE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 hover:bg-white/15 backdrop-blur-md border border-white/20 text-white text-[11px] font-bold tracking-wide transition-all duration-300 shadow-sm mb-2 group cursor-pointer"
          >
            <span className="w-4 h-4 rounded-full bg-gradient-to-tr from-[#fd5949] via-[#d6249f] to-[#285AEB] flex items-center justify-center text-white shrink-0 group-hover:scale-110 transition-transform">
              <Instagram className="w-2.5 h-2.5" />
            </span>
            <span>@zuhi_hijabs ON INSTAGRAM</span>
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse ml-0.5" />
          </a>

          <h2 className="font-serif text-2xl sm:text-3xl font-bold text-white tracking-tight leading-tight">
            Watch Our Reels in Motion <span className="text-[#f59ebd]">♡</span>
          </h2>
          <p className="text-[11px] sm:text-xs text-stone-300 mt-1 leading-relaxed font-light">
            Real styling tutorials, festive drapes, and fabric stories. The reel in the center sits inside our Instagram phone — tap to play or watch on Instagram!
          </p>
        </div>

        {/* ========================================================
            2. 5-CARD CAROUSEL STAGE:
            - Far Left Card (-2)
            - Near Left Card (-1)
            - CENTER INSTAGRAM PHONE (Height calibrated so NO CUT-OFF!)
            - Near Right Card (+1)
            - Far Right Card (+2)
            - Arrows outside on extreme left & right
           ======================================================== */}
        <div className="flex items-center justify-center gap-2 sm:gap-3 lg:gap-5 max-w-[1250px] mx-auto">
          
          {/* ========================================================
              LEFT ARROW: Outside the cards completely
             ======================================================== */}
          <button
            type="button"
            onClick={prevReel}
            aria-label="Previous Reel"
            className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-white text-stone-900 shadow-xl hover:bg-[#7b2d8e] hover:text-white transition-all duration-300 hover:scale-110 active:scale-95 flex items-center justify-center shrink-0 cursor-pointer border border-stone-200 z-30"
            title="Previous Reel"
          >
            <ChevronLeft className="w-4 h-4 sm:w-5 sm:h-5 stroke-[2.5]" />
          </button>

          {/* ========================================================
              CARD -2: FAR LEFT SIBLING (Visible on large screens)
             ======================================================== */}
          <div
            onClick={() => setCurrentIndex(getReelAt(-2).index)}
            className="hidden xl:block w-[125px] h-[300px] rounded-2xl overflow-hidden shadow-lg opacity-35 hover:opacity-75 transition-all duration-500 scale-90 hover:scale-95 cursor-pointer shrink-0 border border-white/10 relative group/farleft select-none"
            title="Click to view this reel"
          >
            <Image
              src={getReelAt(-2).reel.image}
              alt={getReelAt(-2).reel.title}
              fill
              className="object-cover object-top transition-transform duration-700 group-hover/farleft:scale-105"
              sizes="125px"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-black/20" />
            <div className="absolute top-2 left-2 px-1.5 py-0.2 rounded-md bg-black/60 text-white text-[8px] font-bold flex items-center gap-1">
              <Play className="w-1.5 h-1.5 fill-current" />
              {getReelAt(-2).reel.duration}
            </div>
            <div className="absolute bottom-2 left-2 right-2 text-white">
              <p className="text-[8px] text-amber-300 font-bold uppercase truncate">
                {getReelAt(-2).reel.fabric}
              </p>
              <p className="text-[10px] font-semibold line-clamp-1">
                {getReelAt(-2).reel.title}
              </p>
            </div>
          </div>

          {/* ========================================================
              CARD -1: NEAR LEFT SIBLING (Visible on tablet & desktop)
             ======================================================== */}
          <div
            onClick={() => setCurrentIndex(getReelAt(-1).index)}
            className="hidden md:block w-[150px] lg:w-[165px] h-[340px] lg:h-[365px] rounded-2xl overflow-hidden shadow-xl opacity-50 hover:opacity-85 transition-all duration-500 scale-95 hover:scale-100 cursor-pointer shrink-0 border border-white/15 relative group/left select-none"
            title="Click to view this reel"
          >
            <Image
              src={getReelAt(-1).reel.image}
              alt={getReelAt(-1).reel.title}
              fill
              className="object-cover object-top transition-transform duration-700 group-hover/left:scale-105"
              sizes="165px"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-black/20" />
            <div className="absolute top-2 left-2 px-1.5 py-0.5 rounded-md bg-black/60 text-white text-[9px] font-bold flex items-center gap-1">
              <Play className="w-2 h-2 fill-current" />
              {getReelAt(-1).reel.duration}
            </div>
            <div className="absolute bottom-2.5 left-2.5 right-2.5 text-white">
              <p className="text-[9px] text-amber-300 font-bold uppercase tracking-wider">
                {getReelAt(-1).reel.fabric}
              </p>
              <p className="text-[11px] font-semibold line-clamp-1">
                {getReelAt(-1).reel.title}
              </p>
            </div>
          </div>

          {/* ========================================================
              CENTER STAGE: INSTAGRAM SMARTPHONE MOCKUP
              Calibrated height (max 440px) so it NEVER cuts off!
             ======================================================== */}
          <div className="relative w-[220px] sm:w-[235px] lg:w-[250px] h-[395px] sm:h-[425px] lg:h-[445px] rounded-[36px] sm:rounded-[40px] bg-[#0c0410] border-[5px] sm:border-[6px] border-[#441954] shadow-[0_15px_50px_-10px_rgba(0,0,0,0.8),0_0_40px_rgba(123,45,142,0.4)] overflow-hidden flex flex-col shrink-0 transition-all duration-500 scale-100 ring-2 ring-white/15 z-20">
            
            {/* Phone Top Notch / Speaker Bar */}
            <div className="absolute top-1 left-1/2 -translate-x-1/2 z-30 flex items-center justify-center gap-1 px-2.5 py-0.5 rounded-full bg-black/80 border border-white/10 pointer-events-none">
              <span className="w-1.5 h-1.5 rounded-full bg-[#1c1c1e] border border-white/20" />
              <span className="w-7 h-0.5 rounded-full bg-[#2c2c2e]" />
            </div>

            {/* Instagram In-App Header */}
            <div className="pt-4 px-2.5 pb-1.5 flex items-center justify-between z-20 bg-gradient-to-b from-black/90 via-black/60 to-transparent">
              <a
                href={activeReel.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 min-w-0"
              >
                {/* Profile Avatar with Instagram Story Gradient Ring */}
                <div className="w-6 h-6 rounded-full p-[1px] bg-gradient-to-tr from-[#f09433] via-[#dc2743] to-[#bc1888] shrink-0">
                  <div className="w-full h-full rounded-full bg-white p-[1px] overflow-hidden relative">
                    <Image
                      src="/images/logo-mark.png"
                      alt="Zuhi Hijabs"
                      fill
                      className="object-cover"
                      sizes="24px"
                    />
                  </div>
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] font-bold text-white flex items-center gap-1 leading-tight truncate">
                    <span>zuhi_hijabs</span>
                    <CheckCircle2 className="w-2.5 h-2.5 fill-[#1877F2] text-white shrink-0" />
                  </p>
                  <p className="text-[8px] text-stone-300 leading-tight truncate">
                    Original audio
                  </p>
                </div>
              </a>

              <a
                href={INSTAGRAM_PROFILE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[8px] font-bold px-2.5 py-0.5 rounded-full bg-gradient-to-r from-[#833ab4] to-[#fd1d1d] text-white shadow-xs hover:scale-105 transition-transform"
              >
                More
              </a>
            </div>

            {/* Active Reel Video Container */}
            <div
              onClick={togglePlay}
              className="relative flex-1 w-full overflow-hidden block group/reel cursor-pointer"
              title="Click to play / pause video"
            >
              {/* Actual Looping Video */}
              <video
                ref={videoRef}
                key={activeReel.id}
                src={activeReel.videoUrl}
                poster={activeReel.image}
                playsInline
                autoPlay
                loop
                muted={isMuted}
                onEnded={nextReel}
                onPlay={() => setIsPlaying(true)}
                onPause={() => setIsPlaying(false)}
                className="absolute inset-0 w-full h-full object-cover"
              />

              {/* Vignette Overlay */}
              <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-transparent via-50% to-transparent pointer-events-none" />

              {/* Reel Badge, Views Counter & Sound Mute Toggle */}
              <div className="absolute top-1.5 left-2 right-2 flex items-center justify-between z-20">
                <div className="flex items-center gap-1">
                  <span className="px-1.5 py-0.2 rounded bg-black/60 text-white text-[8px] font-bold flex items-center gap-0.5">
                    <Play className="w-1.5 h-1.5 fill-current" />
                    {activeReel.duration}
                  </span>
                  <span className="px-1.5 py-0.2 rounded bg-white/20 text-white text-[8px] font-bold">
                    {activeReel.views}
                  </span>
                </div>

                {/* Round Mute Button */}
                <button
                  type="button"
                  onClick={toggleMute}
                  className="w-5 h-5 rounded-full bg-black/70 hover:bg-[#7b2d8e] text-white flex items-center justify-center transition-colors shadow-md border border-white/20 cursor-pointer"
                  title={isMuted ? "Click to unmute sound" : "Click to mute sound"}
                >
                  {isMuted ? (
                    <VolumeX className="w-2.5 h-2.5 text-stone-200" />
                  ) : (
                    <Volume2 className="w-2.5 h-2.5 text-emerald-400" />
                  )}
                </button>
              </div>

              {/* Center Play Button Pulse (Only shows when paused or on hover) */}
              <div
                className={`absolute inset-0 flex items-center justify-center pointer-events-none z-10 transition-opacity duration-300 ${
                  isPlaying ? "opacity-0 group-hover/reel:opacity-85" : "opacity-100"
                }`}
              >
                <div className="w-10 h-10 rounded-full bg-black/60 backdrop-blur-md flex items-center justify-center text-white border border-white/50 shadow-2xl">
                  {isPlaying ? (
                    <Pause className="w-4 h-4 fill-current" />
                  ) : (
                    <Play className="w-4 h-4 fill-current ml-0.5" />
                  )}
                </div>
              </div>

              {/* Floating Instagram Action Column on Right Side of Reel */}
              <div className="absolute right-1.5 bottom-8 z-20 flex flex-col items-center gap-1.5 text-white">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    window.open(activeReel.url, "_blank");
                  }}
                  className="flex flex-col items-center gap-0.5 group/btn cursor-pointer"
                  title="Like on Instagram"
                >
                  <div className="w-6 h-6 rounded-full bg-black/50 backdrop-blur-md flex items-center justify-center group-hover/btn:bg-red-500/80 transition-colors">
                    <Heart className="w-3 h-3 text-white" />
                  </div>
                  <span className="text-[7px] font-bold">{activeReel.likes}</span>
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    window.open(activeReel.url, "_blank");
                  }}
                  className="flex flex-col items-center gap-0.5 group/btn cursor-pointer"
                  title="Comments"
                >
                  <div className="w-6 h-6 rounded-full bg-black/50 backdrop-blur-md flex items-center justify-center group-hover/btn:bg-white/30 transition-colors">
                    <MessageCircle className="w-3 h-3 text-white" />
                  </div>
                  <span className="text-[7px] font-bold">{activeReel.comments}</span>
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    window.open(activeReel.url, "_blank");
                  }}
                  className="flex flex-col items-center gap-0.5 group/btn cursor-pointer"
                  title="Share"
                >
                  <div className="w-6 h-6 rounded-full bg-black/50 backdrop-blur-md flex items-center justify-center group-hover/btn:bg-white/30 transition-colors">
                    <Send className="w-2.5 h-2.5 text-white" />
                  </div>
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    window.open(activeReel.url, "_blank");
                  }}
                  className="flex flex-col items-center gap-0.5 group/btn cursor-pointer"
                  title="Save post"
                >
                  <div className="w-6 h-6 rounded-full bg-black/50 backdrop-blur-md flex items-center justify-center group-hover/btn:bg-white/30 transition-colors">
                    <Bookmark className="w-2.5 h-2.5 text-white" />
                  </div>
                </button>
              </div>

              {/* Bottom Caption Overlay */}
              <div className="absolute bottom-1.5 left-2 right-8 z-20 text-white text-left pointer-events-none">
                <span className="inline-block px-1.5 py-0.2 rounded-full bg-amber-400/20 text-amber-300 border border-amber-300/30 text-[7px] font-bold uppercase tracking-wider mb-0.5">
                  {activeReel.fabric}
                </span>
                <p className="text-[10px] font-bold leading-tight line-clamp-1 drop-shadow-md">
                  {activeReel.title}
                </p>
              </div>
            </div>

            {/* Bottom In-Phone Action Banner: Watch Reel on Instagram */}
            <a
              href={activeReel.url}
              target="_blank"
              rel="noopener noreferrer"
              className="py-1 px-2 bg-[#13071a] border-t border-white/10 flex items-center justify-center gap-1 text-[9px] font-bold text-[#f59ebd] hover:text-white hover:bg-[#7b2d8e] transition-colors z-20 shrink-0"
            >
              <Instagram className="w-2.5 h-2.5" />
              <span>Watch on Instagram</span>
              <ExternalLink className="w-2 h-2" />
            </a>
          </div>

          {/* ========================================================
              CARD +1: NEAR RIGHT SIBLING (Visible on tablet & desktop)
             ======================================================== */}
          <div
            onClick={() => setCurrentIndex(getReelAt(1).index)}
            className="hidden md:block w-[150px] lg:w-[165px] h-[340px] lg:h-[365px] rounded-2xl overflow-hidden shadow-xl opacity-50 hover:opacity-85 transition-all duration-500 scale-95 hover:scale-100 cursor-pointer shrink-0 border border-white/15 relative group/right select-none"
            title="Click to view this reel"
          >
            <Image
              src={getReelAt(1).reel.image}
              alt={getReelAt(1).reel.title}
              fill
              className="object-cover object-top transition-transform duration-700 group-hover/right:scale-105"
              sizes="165px"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-black/20" />
            <div className="absolute top-2 left-2 px-1.5 py-0.5 rounded-md bg-black/60 text-white text-[9px] font-bold flex items-center gap-1">
              <Play className="w-2 h-2 fill-current" />
              {getReelAt(1).reel.duration}
            </div>
            <div className="absolute bottom-2.5 left-2.5 right-2.5 text-white">
              <p className="text-[9px] text-amber-300 font-bold uppercase tracking-wider">
                {getReelAt(1).reel.fabric}
              </p>
              <p className="text-[11px] font-semibold line-clamp-1">
                {getReelAt(1).reel.title}
              </p>
            </div>
          </div>

          {/* ========================================================
              CARD +2: FAR RIGHT SIBLING (Visible on large screens)
             ======================================================== */}
          <div
            onClick={() => setCurrentIndex(getReelAt(2).index)}
            className="hidden xl:block w-[125px] h-[300px] rounded-2xl overflow-hidden shadow-lg opacity-35 hover:opacity-75 transition-all duration-500 scale-90 hover:scale-95 cursor-pointer shrink-0 border border-white/10 relative group/farright select-none"
            title="Click to view this reel"
          >
            <Image
              src={getReelAt(2).reel.image}
              alt={getReelAt(2).reel.title}
              fill
              className="object-cover object-top transition-transform duration-700 group-hover/farright:scale-105"
              sizes="125px"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-black/20" />
            <div className="absolute top-2 left-2 px-1.5 py-0.2 rounded-md bg-black/60 text-white text-[8px] font-bold flex items-center gap-1">
              <Play className="w-1.5 h-1.5 fill-current" />
              {getReelAt(2).reel.duration}
            </div>
            <div className="absolute bottom-2 left-2 right-2 text-white">
              <p className="text-[8px] text-amber-300 font-bold uppercase truncate">
                {getReelAt(2).reel.fabric}
              </p>
              <p className="text-[10px] font-semibold line-clamp-1">
                {getReelAt(2).reel.title}
              </p>
            </div>
          </div>

          {/* ========================================================
              RIGHT ARROW: Outside the cards completely
             ======================================================== */}
          <button
            type="button"
            onClick={nextReel}
            aria-label="Next Reel"
            className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-white text-stone-900 shadow-xl hover:bg-[#7b2d8e] hover:text-white transition-all duration-300 hover:scale-110 active:scale-95 flex items-center justify-center shrink-0 cursor-pointer border border-stone-200 z-30"
            title="Next Reel"
          >
            <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5 stroke-[2.5]" />
          </button>

        </div>

        {/* ========================================================
            3. CAROUSEL DOTS & DIRECT INSTAGRAM CTA BUTTON
           ======================================================== */}
        <div className="mt-4 sm:mt-5 flex flex-col items-center justify-center gap-2.5">
          
          {/* Dot Navigation */}
          <div className="flex items-center gap-1.5">
            {REELS.map((reel, idx) => (
              <button
                key={reel.id}
                type="button"
                onClick={() => setCurrentIndex(idx)}
                aria-label={`Go to reel ${idx + 1}`}
                className={`transition-all duration-300 rounded-full cursor-pointer ${
                  currentIndex === idx
                    ? "w-6 h-1.5 bg-gradient-to-r from-[#d6249f] to-[#fd5949]"
                    : "w-1.5 h-1.5 bg-white/30 hover:bg-white/60"
                }`}
              />
            ))}
          </div>

          {/* Action Button: Open Profile on Instagram */}
          <a
            href={INSTAGRAM_PROFILE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-gradient-to-r from-[#833ab4] via-[#fd1d1d] to-[#fcb045] hover:opacity-95 text-white text-[11px] font-bold tracking-wide shadow-md hover:shadow-lg hover:scale-105 transition-all duration-300 cursor-pointer"
          >
            <Instagram className="w-3.5 h-3.5" />
            <span>View More on Instagram</span>
            <ExternalLink className="w-2.5 h-2.5" />
          </a>
        </div>

      </div>
    </section>
  );
};
