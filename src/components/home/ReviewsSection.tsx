"use client";
import React, { useState, useEffect, useRef } from "react";
import {
  Star,
  Quote,
  CheckCircle,
  PenLine,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  X,
} from "lucide-react";
import { ReviewItem } from "@/lib/reviews-store";

interface ReviewsSectionProps {
  initialReviews?: ReviewItem[];
}

export const ReviewsSection: React.FC<ReviewsSectionProps> = ({ initialReviews = [] }) => {
  const [reviews, setReviews] = useState<ReviewItem[]>(() =>
    initialReviews.filter((r) => r.status === "approved")
  );

  // Form Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");

  // Simplified Form: ONLY Name, Star Rating, Review comment
  const [name, setName] = useState("");
  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState(0);
  const [comment, setComment] = useState("");

  // Continuous Smooth Marquee State & Refs
  const containerRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const offsetRef = useRef(0);
  const isPausedRef = useRef(false);
  const [centerId, setCenterId] = useState<string>("");
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  // Always fetch live approved reviews on client mount to sync with admin changes
  useEffect(() => {
    fetch("/api/reviews?status=approved")
      .then((res) => res.json())
      .then((data) => {
        if (data.success && Array.isArray(data.reviews)) {
          setReviews(data.reviews.filter((r: ReviewItem) => r.status === "approved"));
        }
      })
      .catch((err) => console.error("Error fetching reviews:", err));
  }, []);

  const list = (reviews.length > 0 ? reviews : initialReviews).filter(
    (r) => r.status === "approved"
  );

  // Triplicate the list for seamless infinite loop
  const duplicatedList = [...list, ...list, ...list];

  // Keep ref of isModalOpen so animation loop pauses without restarting
  const isModalOpenRef = useRef(false);
  useEffect(() => {
    isModalOpenRef.current = isModalOpen;
  }, [isModalOpen]);

  // Touch swipe support for mobile
  const touchLastX = useRef<number | null>(null);
  const touchTimer = useRef<NodeJS.Timeout | null>(null);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchLastX.current = e.touches[0].clientX;
    isPausedRef.current = true;
    if (touchTimer.current) clearTimeout(touchTimer.current);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (touchLastX.current === null) return;
    const currentX = e.touches[0].clientX;
    const deltaX = touchLastX.current - currentX;
    offsetRef.current += deltaX;
    touchLastX.current = currentX;
  };

  const handleTouchEnd = () => {
    touchLastX.current = null;
    if (touchTimer.current) clearTimeout(touchTimer.current);
    touchTimer.current = setTimeout(() => {
      isPausedRef.current = false;
      setHoveredId(null);
    }, 2000);
  };

  // Continuous 60fps smooth horizontal scrolling animation
  useEffect(() => {
    if (list.length === 0) return;

    let animationFrameId: number;
    const speed = 0.65; // pixels per frame ~ 40px/sec smooth continuous glide

    const animate = () => {
      if (!isPausedRef.current && !isModalOpenRef.current && trackRef.current && containerRef.current) {
        const containerWidth = containerRef.current.offsetWidth;
        const containerCenter = containerWidth / 2;

        // Card width: 420px on desktop, 320px on mobile, 280px on small mobile + 24px gap
        const cardWidth = window.innerWidth < 480 ? (window.innerWidth < 360 ? 280 : 320) : 420;
        const cardGap = 24;
        const step = cardWidth + cardGap;
        const singleSetWidth = list.length * step;

        offsetRef.current += speed;
        if (offsetRef.current >= singleSetWidth) {
          offsetRef.current -= singleSetWidth;
        }

        trackRef.current.style.transform = `translate3d(-${offsetRef.current}px, 0, 0)`;

        // Calculate which card is currently closest to the center of the container
        let closestDist = Infinity;
        let closestKey = "";

        const cardElements = trackRef.current.children;
        for (let i = 0; i < cardElements.length; i++) {
          const el = cardElements[i] as HTMLElement;
          const rect = el.getBoundingClientRect();
          const containerRect = containerRef.current.getBoundingClientRect();
          const cardCenterRelativeToContainer =
            rect.left - containerRect.left + rect.width / 2;
          const dist = Math.abs(cardCenterRelativeToContainer - containerCenter);

          if (dist < closestDist) {
            closestDist = dist;
            closestKey = el.getAttribute("data-key") || "";
          }
        }

        // STRICT CENTER SPOTLIGHT: ONLY zoom and turn green when the card is ACTUALLY in the center zone!
        // When outside the center zone, no card is zoomed and all stay flat/white.
        const isMobileScreen = window.innerWidth < 640;
        const centerThreshold = isMobileScreen ? 65 : 85;
        if (closestDist <= centerThreshold) {
          setCenterId((prev) => (prev !== closestKey ? closestKey : prev));
        } else {
          setCenterId((prev) => (prev !== "" ? "" : prev));
        }
      }

      animationFrameId = requestAnimationFrame(animate);
    };

    animationFrameId = requestAnimationFrame(animate);
    return () => {
      cancelAnimationFrame(animationFrameId);
      if (touchTimer.current) clearTimeout(touchTimer.current);
    };
  }, [list]);

  // Next / Prev click handlers for manual step
  const handleNext = () => {
    const isMobile = typeof window !== "undefined" && window.innerWidth < 640;
    const step = (isMobile ? 320 : 420) + 24;
    offsetRef.current += step;
  };

  const handlePrev = () => {
    const isMobile = typeof window !== "undefined" && window.innerWidth < 640;
    const step = (isMobile ? 320 : 420) + 24;
    offsetRef.current = Math.max(0, offsetRef.current - step);
  };

  // Handle Form Submission
  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !comment.trim()) return;

    setSubmitting(true);
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          rating,
          comment: comment.trim(),
        }),
      });

      const data = await res.json();
      if (data.success && data.review) {
        if (!data.pending) setReviews((prev) => [data.review, ...prev]);
        setSuccessMsg(
          data.pending
            ? "Thank you! Your review was submitted and will appear after approval."
            : "Thank you! Your review has been added."
        );
        setTimeout(() => {
          setSuccessMsg("");
          setIsModalOpen(false);
          setName("");
          setComment("");
          setRating(5);
        }, 1500);
      }
    } catch (err) {
      console.error("Submission failed:", err);
    } finally {
      setSubmitting(false);
    }
  };

  // Helper for 1st letter of name
  const getFirstLetter = (n: string) => {
    return n ? n.trim().charAt(0).toUpperCase() : "U";
  };

  return (
    <section className="w-full bg-[#fdf7f9] py-14 sm:py-20 border-b border-stone-200/70 overflow-hidden relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* ── Section Header (Matching Reference Design) ── */}
        <div className="text-center max-w-2xl mx-auto mb-8 sm:mb-12">
          <p className="text-[11px] font-bold tracking-[0.2em] text-[#7b2d8e] uppercase mb-2">
            Customer Love
          </p>
          <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-bold text-[#201423] tracking-tight">
            Real Stories from <span className="text-[#a3266a]">Our Customers</span>
          </h2>
          <p className="text-stone-600 text-xs sm:text-sm mt-2 max-w-md mx-auto">
            Loved by women across India for our quality, comfort and style.
          </p>
        </div>

      </div>

      {/* ── Continuous Scrolling Track Container (Center Card Zooms Forward & Turns Green!) ── */}
      <div
        ref={containerRef}
        className="relative isolate w-full overflow-hidden py-12 sm:py-16 touch-pan-y"
        onMouseEnter={() => {
          isPausedRef.current = true;
        }}
        onMouseLeave={() => {
          isPausedRef.current = false;
        }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        {/* Left & Right Soft Fade Masks so borders NEVER cut off harshly ("left side border cut aagatha maari") */}
        <div className="pointer-events-none absolute inset-y-0 left-0 w-12 sm:w-28 bg-gradient-to-r from-[#fdf7f9] via-[#fdf7f9]/80 to-transparent z-40" />
        <div className="pointer-events-none absolute inset-y-0 right-0 w-12 sm:w-28 bg-gradient-to-l from-[#fdf7f9] via-[#fdf7f9]/80 to-transparent z-40" />

        {list.length === 0 && (
          <div className="relative z-50 mx-auto max-w-xl text-center px-6 py-10 rounded-[32px] bg-gradient-to-br from-white to-[#fbeef5] border border-[#f0dcea] shadow-[0_20px_50px_-25px_rgba(102,58,139,.45)]">
            <div className="text-4xl zuhi-float inline-block">💜</div>
            <h3 className="font-serif text-2xl font-bold text-[#2d1238] mt-3">Be the first Zuhi queen to share your story</h3>
            <p className="text-sm text-[#5b4560] mt-2">Loved your hijab? Tap &ldquo;Write a Review&rdquo; below — your words help other sisters choose with confidence.</p>
          </div>
        )}
        {/* ── Moving Track (Continuous 60fps Smooth Scroll) ── */}
        <div
          ref={trackRef}
          className="flex items-center gap-6 will-change-transform pl-4"
          style={{ width: "max-content" }}
        >
          {duplicatedList.map((rev, index) => {
            const uniqueKey = `card-${rev.id}-${index}`;
            const isHighlighted =
              hoveredId === uniqueKey || (!hoveredId && centerId === uniqueKey);

            return (
              <div
                key={uniqueKey}
                data-key={uniqueKey}
                onMouseEnter={() => {
                  setHoveredId(uniqueKey);
                  isPausedRef.current = true;
                }}
                onMouseLeave={() => {
                  setHoveredId(null);
                  isPausedRef.current = false;
                }}
                onClick={() => {
                  setHoveredId((prev) => (prev === uniqueKey ? null : uniqueKey));
                }}
                className={`w-[280px] xs:w-[320px] sm:w-[420px] shrink-0 min-h-[200px] sm:h-[210px] rounded-3xl p-5 sm:p-6 transition-all duration-500 ease-out flex flex-col justify-between select-none cursor-pointer relative ${
                  isHighlighted
                    ? "bg-[#7b2d8e] text-white border-2 border-[#64237a] shadow-[0_25px_60px_-10px_rgba(123,45,142,0.45)] scale-[1.04] sm:scale-[1.14] -translate-y-2 sm:-translate-y-4 z-30 opacity-100"
                    : "bg-white text-stone-700 border border-stone-200/90 shadow-sm scale-95 sm:scale-100 translate-y-0 z-10 opacity-75 hover:opacity-100"
                }`}
              >
                <div>
                  {/* Top Row: Quote Icon + Stars + Verified Badge */}
                  <div className="flex items-center justify-between mb-2">
                    <Quote
                      className={`w-7 h-7 sm:w-8 sm:h-8 transition-colors ${
                        isHighlighted
                          ? "text-emerald-300 fill-emerald-300/40"
                          : "text-emerald-200 fill-emerald-100/70"
                      }`}
                    />

                    {/* Star Rating */}
                    <div className="flex text-amber-400 gap-0.5">
                      {[...Array(5)].map((_, i) => (
                        <Star
                          key={i}
                          className={`w-3.5 h-3.5 ${
                            i < rev.rating
                              ? isHighlighted
                                ? "fill-amber-300 text-amber-300"
                                : "fill-amber-400 text-amber-400"
                              : isHighlighted
                              ? "text-emerald-800"
                              : "text-stone-200"
                          }`}
                        />
                      ))}
                    </div>

                    {/* Verified Badge */}
                    {rev.verified && (
                      <span
                        className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full transition-colors ${
                          isHighlighted
                            ? "bg-white/15 text-emerald-100 border border-white/20"
                            : "bg-[#f8edf5] text-[#7b2d8e]"
                        }`}
                      >
                        <CheckCircle className="w-2.5 h-2.5" />
                        <span>Verified</span>
                      </span>
                    )}
                  </div>

                  {/* Review Text (Compact & Wide) */}
                  <p
                    className={`text-xs sm:text-[13px] leading-relaxed line-clamp-3 transition-colors ${
                      isHighlighted ? "text-white font-normal" : "text-stone-600"
                    }`}
                  >
                    &ldquo;{rev.comment}&rdquo;
                  </p>
                </div>

                {/* Bottom Row: Customer 1st Letter Avatar & Name (NO OORU / NO LOCATION) */}
                <div
                  className={`pt-2.5 mt-2 border-t flex items-center gap-2.5 transition-colors ${
                    isHighlighted ? "border-emerald-800/80" : "border-stone-100"
                  }`}
                >
                  {/* 1st Letter Avatar Circle ("image ku pathila avunga 1st letter") */}
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs shrink-0 shadow-xs transition-colors ${
                      isHighlighted
                        ? "bg-white text-[#7b2d8e] border-2 border-emerald-300"
                        : "bg-emerald-100 text-[#7b2d8e] border border-emerald-200/60"
                    }`}
                  >
                    {getFirstLetter(rev.name)}
                  </div>

                  {/* ONLY Customer Name ("name amd review thaana kudukurom ooru en view aaguthu atha del pannu") */}
                  <div className="min-w-0">
                    <p
                      className={`text-xs sm:text-sm font-bold truncate transition-colors ${
                        isHighlighted ? "text-white" : "text-stone-900"
                      }`}
                    >
                      {rev.name}
                    </p>
                  </div>
                </div>

              </div>
            );
          })}
        </div>
      </div>

      {/* ── Controls: Navigation Arrows & Write Review Button ── */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-4">
        <div className="flex items-center justify-center gap-3 sm:gap-4">
          <button
            onClick={handlePrev}
            className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-full bg-white border border-stone-200 text-stone-700 hover:bg-stone-50 hover:border-emerald-300 shadow-xs flex items-center justify-center transition-all cursor-pointer active:scale-95"
            aria-label="Previous review"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <button
            onClick={() => setIsModalOpen(true)}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] rounded-full bg-white hover:bg-emerald-50 text-[#7b2d8e] text-xs sm:text-sm font-semibold border border-emerald-700/25 shadow-2xs hover:shadow-xs transition-all cursor-pointer active:scale-95"
          >
            <PenLine className="w-4 h-4 text-[#7b2d8e]" />
            <span>Write a Review</span>
          </button>

          <button
            onClick={handleNext}
            className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-full bg-white border border-stone-200 text-stone-700 hover:bg-stone-50 hover:border-emerald-300 shadow-xs flex items-center justify-center transition-all cursor-pointer active:scale-95"
            aria-label="Next review"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* ── Clean Scrollable Non-clipping Modal (ONLY Name, Star, Review Box) ── */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/60 backdrop-blur-xs overflow-y-auto">
          <div className="relative bg-white rounded-3xl max-w-md w-full p-6 sm:p-7 shadow-2xl border border-stone-200 my-auto max-h-[85vh] flex flex-col animate-in fade-in zoom-in-95 duration-200">
            
            {/* Close Button */}
            <button
              onClick={() => setIsModalOpen(false)}
              className="absolute top-5 right-5 p-1.5 rounded-full hover:bg-stone-100 text-stone-400 hover:text-stone-700 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Modal Header */}
            <div className="mb-4 pr-6 shrink-0">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 text-[#7b2d8e] text-[11px] font-bold uppercase tracking-wider mb-1.5">
                <Sparkles className="w-3 h-3" />
                <span>Customer Feedback</span>
              </div>
              <h3 className="font-serif text-xl sm:text-2xl font-bold text-[#201423]">
                Share Your Review
              </h3>
            </div>

            {/* Success Notification */}
            {successMsg && (
              <div className="mb-3 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-[#7b2d8e] text-xs font-semibold flex items-center gap-2 shrink-0">
                <CheckCircle className="w-4 h-4 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}

            {/* Scrollable Form Body - ONLY Star, Name, and Review Comment! */}
            <form onSubmit={handleSubmitReview} className="overflow-y-auto px-2 py-1.5 space-y-4">
              
              {/* 1. Star Rating */}
              <div>
                <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1.5">
                  Rating *
                </label>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onMouseEnter={() => setHoverRating(star)}
                      onMouseLeave={() => setHoverRating(0)}
                      onClick={() => setRating(star)}
                      className="p-1 hover:scale-115 transition-transform cursor-pointer"
                    >
                      <Star
                        className={`w-7 h-7 ${
                          star <= (hoverRating || rating)
                            ? "fill-amber-400 text-amber-400"
                            : "text-stone-200"
                        }`}
                      />
                    </button>
                  ))}
                  <span className="text-xs font-bold text-stone-600 ml-2">
                    {rating} of 5 Stars
                  </span>
                </div>
              </div>

              {/* 2. Customer Name */}
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Your Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Ramesh Kumar"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border-2 border-stone-200 focus:border-[#7b2d8e] focus:outline-none focus:ring-2 focus:ring-[#7b2d8e]/20 bg-stone-50/60 transition-all"
                />
              </div>

              {/* 3. Review Comment Box */}
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Your Review *
                </label>
                <textarea
                  required
                  rows={4}
                  placeholder="Write your review about the fabric, quality, packaging, and experience..."
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border-2 border-stone-200 focus:border-[#7b2d8e] focus:outline-none focus:ring-2 focus:ring-[#7b2d8e]/20 bg-stone-50/60 resize-none transition-all"
                />
              </div>

              {/* Submit / Cancel Buttons */}
              <div className="flex items-center justify-end gap-3 pt-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2.5 rounded-full border border-stone-200 text-stone-600 text-xs sm:text-sm font-semibold hover:bg-stone-50 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-6 py-2.5 rounded-full bg-[#7b2d8e] hover:bg-[#64237a] text-white text-xs sm:text-sm font-semibold shadow-sm hover:shadow transition-all disabled:opacity-50 active:scale-95 cursor-pointer"
                >
                  {submitting ? "Submitting..." : "Submit Review"}
                </button>
              </div>

            </form>

          </div>
        </div>
      )}

    </section>
  );
};
