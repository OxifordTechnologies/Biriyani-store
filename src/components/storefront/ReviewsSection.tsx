"use client";

import { useEffect, useState } from "react";
import { MessageSquarePlus, Send, Star } from "lucide-react";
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
      setAverageRating(
        Number(
          (next.reduce((s, r) => s + r.rating, 0) / next.length).toFixed(1),
        ),
      );
      setComment("");
      setRating(5);
      onReviewAdded?.("Thank you for your review!");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit review.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section id="reviews" className="content-section reviews-section">
      <div className="section-heading">
        <div>
          <p className="eyebrow">
            <span /> Customer Reviews
          </p>
          <h2>Loved by biriyani lovers across Kerala.</h2>
        </div>
        <div className="reviews-summary-pill" aria-label="Average rating">
          <Star size={18} fill="#f5c54e" stroke="#dd7422" aria-hidden="true" />
          <b>{averageRating.toFixed(1)}</b>
          <span>
            ({reviews.length} {reviews.length === 1 ? "review" : "reviews"})
          </span>
        </div>
      </div>

      <div className="reviews-layout">
        <div className="reviews-grid">
          {loading ? (
            <p className="reviews-loading">Loading customer reviews…</p>
          ) : (
            reviews.slice(0, 6).map((rev) => (
              <article key={rev.id} className="review-card">
                <div className="review-card-top">
                  <div className="review-stars" aria-label={`${rev.rating} out of 5 stars`}>
                    {Array.from({ length: 5 }, (_, idx) => (
                      <Star
                        key={idx}
                        size={14}
                        fill={idx < rev.rating ? "#f5c54e" : "none"}
                        stroke={idx < rev.rating ? "#dd7422" : "#cbbeb0"}
                        aria-hidden="true"
                      />
                    ))}
                  </div>
                  {rev.place ? (
                    <span className="review-place">{rev.place}</span>
                  ) : null}
                </div>
                <p className="review-comment">“{rev.comment}”</p>
                <b className="review-author">— {rev.name}</b>
              </article>
            ))
          )}
        </div>

        <form className="form-card review-form" onSubmit={handleSubmit}>
          <div className="review-form-head">
            <MessageSquarePlus size={18} aria-hidden="true" />
            <h3>Share your review</h3>
          </div>

          <div className="review-star-picker" role="group" aria-label="Select rating">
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
                      size={22}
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
              rows={3}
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
    </section>
  );
}
