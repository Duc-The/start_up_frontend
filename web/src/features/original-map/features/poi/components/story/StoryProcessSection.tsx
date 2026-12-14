import React, { useRef } from 'react';
import { AspectRatio } from '@original-map/components/ui/aspect-ratio';
import {
  type StoryMediaItem,
  type StoryProcessStep,
} from '@original-map/services/supabase/poiStory.service';
import { StorySection } from './StorySection';

interface StoryProcessSectionProps {
  /**
   * The poi_media VIDEO row with media_category = 'process_story'.
   * null hides the video area completely — the steps still render.
   */
  video: StoryMediaItem | null;
  /** poi_story.quy_trinh_steps, already ordered by step_number ASC. */
  steps: StoryProcessStep[];
}

/**
 * Section 05 — Quy trình sản xuất.
 *
 * Full-width video above the production steps. The video keeps a fixed 16:9
 * frame so every business gets the same proportions, and the step rows share
 * one padding, radius and number column so different description lengths only
 * change a row's height, never its alignment.
 *
 * Playback behaviour is unchanged: pointer-in plays, pointer-out pauses, and
 * the native controls stay available.
 */
export const StoryProcessSection: React.FC<StoryProcessSectionProps> = React.memo(
  ({ video, steps }) => {
    const videoRef = useRef<HTMLVideoElement>(null);

    const handleMouseEnter = () => {
      // Muted playback: browsers reject unmuted autoplay without a click, and a
      // rejected promise here must not surface as an unhandled rejection.
      videoRef.current?.play().catch(() => undefined);
    };

    const handleMouseLeave = () => {
      videoRef.current?.pause();
    };

    return (
      <StorySection title="Quy trình sản xuất">
        {video && (
          <AspectRatio ratio={16 / 9} className="w-full overflow-hidden bg-black">
            <video
              ref={videoRef}
              src={video.url}
              controls
              muted
              playsInline
              preload="metadata"
              className="absolute inset-0 h-full w-full object-cover"
              onMouseEnter={handleMouseEnter}
              onMouseLeave={handleMouseLeave}
            />
          </AspectRatio>
        )}

        {steps.length > 0 && (
          <ol className="flex flex-col gap-2">
            {steps.map((step) => (
              <li
                key={step.stepNumber}
                className="flex items-center gap-3 rounded-2xl bg-[#fff8ec] px-3 py-2.5"
              >
                <span className="w-7 shrink-0 text-center text-base font-bold leading-none text-[#fd9401]">
                  {String(step.stepNumber).padStart(2, '0')}
                </span>
                {/* As in the design, a step shows what is done, not its name
                    (e.g. "Nụ vối được hái…" rather than "Thu hoạch"); the name
                    is used only when no detail was entered. */}
                <p className="min-w-0 flex-1 whitespace-pre-line text-justify text-[11px] leading-normal text-foreground">
                  {step.description || step.title}
                </p>
              </li>
            ))}
          </ol>
        )}
      </StorySection>
    );
  }
);
