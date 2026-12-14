import React from 'react';
import { User, CalendarDays, Briefcase} from 'lucide-react';
import { Card } from '@original-map/components/ui/card';
import {
  type StoryFounderInfo,
  type StoryMediaItem,
} from '@original-map/services/supabase/poiStory.service';
import { StorySection } from './StorySection';
import { StoryMetaRow } from './StoryMetaRow';
import { StoryExpandableText } from './StoryExpandableText';

interface StoryFounderSectionProps {
  /** poi_story.founder_info */
  founder: StoryFounderInfo;
  /** First poi_media row with media_category = 'founder_story', when one exists. */
  image: StoryMediaItem | null;
}

/**
 * Section 02 — founder story.
 *
 * One accented card holding the whole story: founder portrait on the left,
 * title and metadata on the right, quote as a highlight underneath. The
 * portrait stretches to the height of the metadata column, so the two halves
 * stay balanced no matter how long the role or the name turns out to be.
 */
export const StoryFounderSection: React.FC<StoryFounderSectionProps> = React.memo(
  ({ founder, image }) => {
    const { founderName, foundedYear, founderRole, founderStory, founderQuote } = founder;
    const hasMeta = Boolean(founderName || foundedYear !== null || founderRole);

    return (
      <StorySection>
        {/* Accented card — the founder story is the page's highlight block */}
        <Card size="sm" className="gap-5 bg-[#ffa500] p-5 ring-0">
          <div
            className={
              image
                ? 'grid grid-cols-1 gap-5 @min-[260px]/story:grid-cols-2'
                : ''
            }
          >
            {/* Founder portrait — fills the height of the column beside it */}
            {image && (
              <div className="aspect-[4/5] w-full self-start overflow-hidden rounded-xl bg-muted">
                <img
                  src={image.url}
                  alt={image.caption || founderName || 'Nhà sáng lập'}
                  title={image.caption || undefined}
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
              </div>
            )}

            {/* Static UI title — never derived from business or product data */}
            <div className="flex min-w-0 flex-col gap-2.5">
              <h4 className="text-sm font-extrabold uppercase leading-tight tracking-normal text-stone-900">
                Câu chuyện của nhà sáng lập
              </h4>

              {hasMeta && (
                <div className="flex flex-col gap-2">
                  {founderName && (
                    <StoryMetaRow
                      icon={<User className="size-3.5" />}
                      label="Nhà sáng lập"
                      value={founderName}
                    />
                  )}
                  {foundedYear !== null && (
                    <StoryMetaRow
                      icon={<CalendarDays className="size-3.5" />}
                      label="Năm thành lập"
                      value={foundedYear}
                    />
                  )}
                  {founderRole && (
                    <StoryMetaRow
                      icon={<Briefcase className="size-3.5" />}
                      label="Vai trò"
                      value={founderRole}
                    />
                  )}
                </div>
              )}
            </div>
          </div>

          {founderStory && (
            <StoryExpandableText
              text={founderStory}
              clampClass="line-clamp-6"
              className="text-[13px] leading-relaxed text-stone-900 text-justify"
            />
          )}

          {/* Quote — a highlight block, rendered only when one is configured */}
            {founderQuote && (
              <figure className="rounded-2xl bg-[#fff8ec] px-4 pb-3 pt-2 text-justify">
                <span className="block text-2xl font-black leading-none text-[#7a1f12]" aria-hidden="true">
                  “
                </span>
                <blockquote>
                  <StoryExpandableText
                    text={founderQuote}
                    clampClass="line-clamp-5"
                    className="text-[11px] leading-relaxed text-stone-800"
                  />
                </blockquote>
              </figure>
            )}
        </Card>
      </StorySection>
    );
  }
);
