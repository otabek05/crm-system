import { useState, useEffect, useCallback, useRef } from 'react';
import { DocRenderer } from './DocRenderer';

interface Props {
  content: string;
  title?: string;
  onClose: () => void;
}

function parseSlides(content: string): string[] {
  const slides = content
    .split(/\n(?=#{1,2}\s)|(?:^|\n)---+\n/m)
    .map((s) => s.trim())
    .filter(Boolean);
  return slides.length ? slides : [content];
}

function isMediaOnlySlide(slide: string): boolean {
  const t = slide.trim();
  return (
    /^!\[.*?\]\(.*?\)$/.test(t) ||
    /^<video[\s>]/.test(t) ||
    /^\[pdf:[a-f0-9]+:/.test(t)
  );
}

export function SlideShowMode({ content, onClose }: Props) {
  const slides = parseSlides(content);
  const [current, setCurrent] = useState(0);
  const [, setIsFullscreen] = useState(false);
  const overlayRef = useRef<HTMLDivElement>(null);

  const next = useCallback(() => setCurrent((c) => Math.min(c + 1, slides.length - 1)), [slides.length]);
  const prev = useCallback(() => setCurrent((c) => Math.max(c - 1, 0)), []);

  // Enter fullscreen on mount
  useEffect(() => {
    const el = overlayRef.current;
    if (el?.requestFullscreen) {
      el.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => {});
    }

    const handleFsChange = () => {
      if (!document.fullscreenElement) {
        // User pressed Esc or F11 to exit fullscreen — close the slideshow
        setIsFullscreen(false);
        onClose();
      }
    };

    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  // Keyboard navigation
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); next(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); prev(); }
      else if (e.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [next, prev]);

  const handleClose = () => {
    if (document.fullscreenElement) {
      document.exitFullscreen().finally(() => onClose());
    } else {
      onClose();
    }
  };

  const mediaOnly = isMediaOnlySlide(slides[current]);

  return (
    <div ref={overlayRef} className="slideshow-fs">
      {/* Slide content */}
      <div className={`slideshow-slide ${mediaOnly ? 'slideshow-slide--media' : 'slideshow-slide--text'}`}>
        <div className={`prose ${mediaOnly ? 'slide-media-prose' : 'slide-text-prose'}`}>
          <DocRenderer content={slides[current]} />
        </div>
      </div>

      {/* Bottom bar — navigation + counter + thumbnails */}
      <div className="slideshow-bar">
        <button className="slide-nav-btn" onClick={prev} disabled={current === 0}>‹</button>

        <div className="slide-thumbs">
          {slides.map((_, i) => (
            <button
              key={i}
              className={`slide-dot ${i === current ? 'slide-dot--active' : ''}`}
              onClick={() => setCurrent(i)}
              title={`Slide ${i + 1}`}
            />
          ))}
        </div>

        <span className="slide-counter-text">{current + 1} / {slides.length}</span>

        <button className="slide-nav-btn" onClick={next} disabled={current === slides.length - 1}>›</button>

        <button className="slide-exit-btn" onClick={handleClose} title="Exit (Esc)">Exit</button>
      </div>
    </div>
  );
}
