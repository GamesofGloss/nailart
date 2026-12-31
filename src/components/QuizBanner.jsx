import React from "react";
import { Sparkles } from "lucide-react";
import { Photo } from "./Photo.jsx";

export const QuizBanner = ({ onOpenQuiz }) => (
  <section className="glam-section quiz">
    <div className="container-custom">
      <button type="button" className="quiz-cards" onClick={onOpenQuiz} aria-label="Take the nail vibe quiz">
        <Photo src="/images/lilac_nail.jpg" alt="" loading="lazy" />
        <Photo src="/images/velvetnoir_nail.jpg" alt="" loading="lazy" />
        <Photo src="/images/sugar_nail.jpg" alt="" loading="lazy" />
      </button>
      <div className="quiz-copy">
        <h2>Soft girl, baddie, or both?</h2>
        <p>Answer a few fun questions and meet the three sets that are most you.</p>
        <button type="button" className="glam-btn" onClick={onOpenQuiz}><Sparkles />Take the nail vibe quiz</button>
        <small>Takes 60 seconds</small>
      </div>
    </div>
  </section>
);
