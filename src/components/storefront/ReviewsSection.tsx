"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Heart, MessageSquarePlus, Send, Star, X } from "lucide-react";
import type { PublicReview } from "@/lib/reviews";

interface ReviewsSectionProps {
  defaultName?: string;
  defaultPlace?: string;
  onReviewAdded?: (msg: string) => void;
}

export function ReviewsSection({
  defaultName = "",
  defaultPlace = "",
  onReviewAdded,
}: ReviewsSectionProps) {
  const [reviews, setReviews] = useState<PublicReview[]>([]);
  const [averageRating, setAverageRating] = useState(5.0);
  const [loading, setLoading] = useState(true);
  const [carouselIdx, setCarouselIdx] = useState(0);
  const [mobileFormOpen, setMobileFormOpen] = useState(false);

  const [name, setName] = useState(defaultName);
  const [place, setPlace] = useState(defaultPlace);
  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState(0);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (defaultName && !name) setName(defaultName);
    if (defaultPlace && !place) setPlace(defaultPlace);
  }, [defaultName, defaultPlace, name, place]);

  useEffect(() => {
    fetch("/api/reviews", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.reviews) {
          setReviews(data.reviews);
          if (typeof data.averageRating === "number") {
            setAverageRating(data.averageRating);
          }
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          place: place.trim() || undefined,
          rating,
          comment: comment.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Could not submit review.");
      }
      const next = [data.review as PublicReview, ...reviews];
      setReviews(next);
      setCarouselIdx(0);
      setAverageRating(
        Number(
          (next.reduce((s, r) => s + r.rating, 0) / next.length).toFixed(1),
        ),
      );
      setComment("");
      setRating(5);
      setMobileFormOpen(false);
      onReviewAdded?.("Thank you for your review!");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit review.");
    } finally {
      setSubmitting(false);
    }
  };

  const maxStart = Math.max(0, reviews.length - 2);
  const visibleReviews = reviews.slice(carouselIdx, carouselIdx + 2);

  return (
    <section id="reviews" className="content-section reviews-section">
      <div className="reviews-showcase">
        {/* Left editorial column */}
        <div className="reviews-editorial">
          <p className="eyebrow">
            <span /> Customer Reviews
          </p>
          <h2>
            Loved by biriyani lovers across Kerala.{" "}
            <Heart
              size={24}
              className="reviews-heart-inline"
              stroke="#9b241d"
              fill="none"
              aria-hidden="true"
            />
          </h2>
          <p className="reviews-sub">
            Real people. Real love. Here&apos;s what our customers say!{" "}
            <span aria-hidden="true">❤️</span>
          </p>

          {/* Mobile-only compact Add Review trigger */}
          <div className="reviews-mobile-trigger">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setMobileFormOpen((o) => !o)}
            >
              {mobileFormOpen ? (
                <>
                  <X size={15} aria-hidden="true" />
                  <span>Close Review Form</span>
                </>
              ) : (
                <>
                  <MessageSquarePlus size={15} aria-hidden="true" />
                  <span>Add Review</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Right interactive column: Rating badge + Share your review + Carousel */}
        <div className="reviews-right-col">
          <div
            className={`reviews-form-wrap${mobileFormOpen ? " is-mobile-open" : ""}`}
          >
            <div className="reviews-rating-tab" aria-label="Average rating">
              <Star
                size={15}
                fill="#f5c54e"
                stroke="#dd7422"
                aria-hidden="true"
              />
              <b>{averageRating.toFixed(1)}</b>
              <span>
                (Based on {reviews.length}{" "}
                {reviews.length === 1 ? "review" : "reviews"})
              </span>
            </div>

            <form className="form-card review-form" onSubmit={handleSubmit}>
              <div className="review-form-head">
                <MessageSquarePlus size={18} aria-hidden="true" />
                <h3>Share your review</h3>
              </div>

              <div
                className="review-star-picker"
                role="group"
                aria-label="Select rating"
              >
                <span>Your rating:</span>
                <div>
                  {[1, 2, 3, 4, 5].map((star) => {
                    const active = star <= (hoverRating || rating);
                    return (
                      <button
                        key={star}
                        type="button"
                        aria-label={`${star} star${star > 1 ? "s" : ""}`}
                        aria-pressed={rating === star}
                        onMouseEnter={() => setHoverRating(star)}
                        onMouseLeave={() => setHoverRating(0)}
                        onClick={() => setRating(star)}
                      >
                        <Star
                          size={21}
                          fill={active ? "#f5c54e" : "none"}
                          stroke={active ? "#dd7422" : "#b8a898"}
                          aria-hidden="true"
                        />
                      </button>
                    );
                  })}
                </div>
              </div>

              {error ? <p className="review-error">{error}</p> : null}

              <div className="review-inputs-row">
                <label>
                  Your Name *
                  <input
                    type="text"
                    placeholder="e.g. Anand"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </label>
                <label>
                  Place
                  <input
                    type="text"
                    placeholder="e.g. Kochi"
                    value={place}
                    onChange={(e) => setPlace(e.target.value)}
                  />
                </label>
              </div>

              <label>
                Your Review *
                <textarea
                  rows={2}
                  placeholder="How was the biriyani?"
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  required
                />
              </label>

              <button
                type="submit"
                className="btn btn-primary"
                disabled={submitting}
              >
                <Send size={15} aria-hidden="true" />
                <span>{submitting ? "Submitting..." : "Post Review"}</span>
              </button>
            </form>
          </div>

          {/* What our customers say carousel */}
          <div className="reviews-carousel-block">
            <div className="reviews-carousel-head">
              <h3>What our customers say</h3>
              <div className="reviews-carousel-nav">
                <button
                  type="button"
                  aria-label="Previous reviews"
                  disabled={carouselIdx <= 0}
                  onClick={() => setCarouselIdx((i) => Math.max(0, i - 1))}
                >
                  <ChevronLeft size={16} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Next reviews"
                  disabled={carouselIdx >= maxStart}
                  onClick={() =>
                    setCarouselIdx((i) => Math.min(maxStart, i + 1))
                  }
                >
                  <ChevronRight size={16} aria-hidden="true" />
                </button>
              </div>
            </div>

            {loading ? (
              <p className="reviews-loading">Loading customer reviews…</p>
            ) : (
              <div className="reviews-grid">
                {visibleReviews.map((rev) => (
                  <article key={rev.id} className="review-card">
                    <div className="review-card-top">
                      <div className="review-person">
                        <span className="review-avatar" aria-hidden="true">
                          {rev.name.trim().charAt(0).toUpperCase()}
                        </span>
                        <div>
                          <b className="review-author">{rev.name}</b>
                          {rev.place ? (
                            <span className="review-place">{rev.place}</span>
                          ) : null}
                        </div>
                      </div>
                      <div
                        className="review-stars"
                        aria-label={`${rev.rating} out of 5 stars`}
                      >
                        {Array.from({ length: 5 }, (_, idx) => (
                          <Star
                            key={idx}
                            size={13}
                            fill={idx < rev.rating ? "#f5c54e" : "none"}
                            stroke={idx < rev.rating ? "#dd7422" : "#cbbeb0"}
                            aria-hidden="true"
                          />
                        ))}
                      </div>
                    </div>
                    <p className="review-comment">“{rev.comment}”</p>
                  </article>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
