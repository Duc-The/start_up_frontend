import React, { useEffect, useRef, useState } from 'react';
import { ChevronRight, ChevronUp } from 'lucide-react';
import { Button } from '@original-map/components/ui/button';
import { type StoryProductItem } from '@original-map/services/supabase/poiStory.service';

/** Line height of the description (11px × 1.5), used to fit it in the space left. */
const DESCRIPTION_LINE_PX = 16.5;

/** Tag colour of the highlight label, as in the design: main product blue, best seller green. */
function labelColor(label: string) {
  const l = label.toLowerCase();
  if (l.includes('chủ đạo')) return 'text-[#4c5fd5]';
  if (l.includes('bán chạy')) return 'text-[#00793f]';
  return 'text-[#c46a00]';
}

interface StoryProductCardProps {
  item: StoryProductItem;
  /** Opens the existing Product Detail flow for this product. */
  onLearnMore: (item: StoryProductItem) => void;
}

/**
 * One highlighted product: a square photo on the left and, on the right, a block
 * exactly as tall as the photo with the label, name, the start of the product
 * story and the call to action.
 *
 * Collapsed, the photo sets the row height and the text block is laid over its
 * cell, so the description shows only the whole lines that fit, ending in "…".
 * Clicking a cut description opens the whole text: the block then grows and
 * the photo stays a square at the top.
 */
export const StoryProductCard: React.FC<StoryProductCardProps> = React.memo(
  ({ item, onLearnMore }) => {
    const descriptionRef = useRef<HTMLParagraphElement>(null);
    const [lines, setLines] = useState(3);
    const [cut, setCut] = useState(false);
    const [expanded, setExpanded] = useState(false);

    useEffect(() => {
      const el = descriptionRef.current;
      if (!el || expanded) return;
      const fit = () => {
        const shown = Math.max(1, Math.floor(el.clientHeight / DESCRIPTION_LINE_PX));
        // Height of the whole text, read with the clamp lifted for a moment.
        const clamp = el.style.webkitLineClamp;
        el.style.webkitLineClamp = 'unset';
        const full = el.scrollHeight;
        el.style.webkitLineClamp = clamp;
        setLines(shown);
        // The text is longer than the lines shown: it can be opened.
        setCut(full > shown * DESCRIPTION_LINE_PX + 1);
      };
      fit();
      const observer = new ResizeObserver(fit);
      observer.observe(el);
      return () => observer.disconnect();
    }, [item.storyContent, expanded]);

    const block = (
      <>
        {item.productLabel && (
          <p
            className={`shrink-0 text-[10px] font-semibold leading-none tracking-normal ${labelColor(item.productLabel)}`}
          >
            {item.productLabel}
          </p>
        )}

        <h4
          className={`shrink-0 text-xs font-bold uppercase leading-snug text-foreground ${expanded ? '' : 'line-clamp-2'}`}
        >
          {item.name}
        </h4>

        {expanded ? (
          <>
            <p className="whitespace-pre-line text-justify text-[11px] leading-normal text-stone-700">
              {item.storyContent}
            </p>
            <button
              type="button"
              onClick={() => setExpanded(false)}
              aria-expanded
              className="flex items-center gap-0.5 self-start rounded-sm text-[11px] font-semibold text-[#e08300] hover:text-amber-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fd9401]/50"
            >
              Thu gọn
              <ChevronUp size={12} strokeWidth={2.5} aria-hidden="true" />
            </button>
          </>
        ) : (
          /* Fills the space left; overflow is cut at a whole line with "…". */
          <p
            ref={descriptionRef}
            onClick={cut ? () => setExpanded(true) : undefined}
            onKeyDown={
              cut
                ? (e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setExpanded(true);
                    }
                  }
                : undefined
            }
            role={cut ? 'button' : undefined}
            tabIndex={cut ? 0 : undefined}
            aria-expanded={cut ? false : undefined}
            title={cut ? 'Bấm để xem toàn bộ' : undefined}
            className={`min-h-0 flex-1 overflow-hidden text-justify text-[11px] leading-normal text-stone-700 ${cut ? 'cursor-pointer hover:text-stone-900' : ''}`}
            style={{ display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: lines }}
          >
            {item.storyContent}
          </p>
        )}

        <Button
          id={`story-product-detail-${item.id}`}
          variant="outline"
          size="sm"
          onClick={() => onLearnMore(item)}
          className="h-7 shrink-0 self-start rounded-full border-[#fd9401]/70 px-3 text-[11px] font-semibold text-[#fd9401] hover:bg-[#fd9401] hover:text-white"
          aria-label={`Tìm hiểu thêm về ${item.name}`}
          title={`Tìm hiểu thêm về ${item.name}`}
        >
          Tìm hiểu thêm
          <ChevronRight className="size-3.5" />
        </Button>
      </>
    );

    return (
      <div className="grid grid-cols-[46%_minmax(0,1fr)] items-start gap-3">
        {/* Square photo — collapsed, its width decides the height of the row. */}
        <div className="relative aspect-square overflow-hidden rounded-2xl bg-muted">
          {item.img && (
            <img
              src={item.img}
              alt={item.name}
              loading="lazy"
              className="absolute inset-0 h-full w-full object-cover"
            />
          )}
        </div>

        {expanded ? (
          <div className="flex flex-col gap-1.5 rounded-2xl bg-[#fff6e6] p-3">{block}</div>
        ) : (
          <div className="relative self-stretch">
            <div className="absolute inset-0 flex flex-col gap-1 overflow-hidden rounded-2xl bg-[#fff6e6] p-3">
              {block}
            </div>
          </div>
        )}
      </div>
    );
  }
);
