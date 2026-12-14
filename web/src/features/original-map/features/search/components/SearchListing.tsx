import React, { useState } from 'react';
import { ArrowLeft, Loader2, SearchX } from 'lucide-react';
import type { SearchSuggestion } from '../types/SearchSuggestion';
import { SearchListingCard } from './SearchListingCard';
import { Separator } from '@original-map/components/ui/separator';
import { Button } from '@original-map/components/ui/button';

/** Results shown at first, and how many more each "Xem thêm" adds. */
const PAGE = 5;

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface SearchListingProps {
  results: SearchSuggestion[];
  loading: boolean;
  query: string;
  onSelectItem: (result: SearchSuggestion) => void;
  /** Called with the hovered result, and null when the mouse leaves it. */
  onHoverItem?: (result: SearchSuggestion | null) => void;
  /**
   * When provided, shows a back arrow next to the "Results" title — used
   * when this listing was reached from another view (e.g. the "Khám phá
   * nhà sản xuất" card in Product Detail) that the user should return to.
   */
  onBack?: () => void;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

/**
 * SearchListing — pure UI component.
 *
 * Depends only on SearchSuggestion (the unified DTO).
 * Never imports PlaceSuggestion or any provider-specific type.
 * Renders identically for both Destination Search and Product Search results.
 */
export const SearchListing: React.FC<SearchListingProps> = ({
  results,
  loading,
  query,
  onSelectItem,
  onHoverItem,
  onBack,
}) => {
  // A short list at first; the count starts over for every new set of results.
  const [shown, setShown] = useState({ results, count: PAGE });
  const count = shown.results === results ? shown.count : PAGE;
  const visible = results.slice(0, count);
  const more = results.length - visible.length;

  return (
    <div className="flex flex-col flex-1 overflow-hidden h-full">
      {/* Header */}
      <div className="shrink-0 px-4 pt-4 pb-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1">
            {onBack && (
              <Button
                variant="ghost"
                size="icon"
                onClick={onBack}
                className="-ml-2 h-8 w-8 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted"
                aria-label="Quay lại"
                title="Quay lại"
              >
                <ArrowLeft size={18} />
              </Button>
            )}
            <h2 className="text-base font-semibold text-foreground">Kết quả</h2>
          </div>
          {!loading && results.length > 0 && (
            <span className="text-xs text-muted-foreground">
              {results.length} kết quả
            </span>
          )}
        </div>
        {query && (
          <p className="text-xs text-muted-foreground mt-0.5 truncate">
            "{query}"
          </p>
        )}
      </div>

      <Separator />

      {/* Body */}
      <div className="flex-1 overflow-y-auto">
        {/* Loading state */}
        {loading && (
          <div className="flex flex-col items-center justify-center h-32 gap-2">
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
            <p className="text-sm text-muted-foreground">Đang tìm…</p>
          </div>
        )}

        {/* Empty state */}
        {!loading && results.length === 0 && (
          <div className="flex flex-col items-center justify-center h-32 gap-2 px-4 text-center">
            <SearchX className="h-8 w-8 text-muted-foreground/40" />
            <p className="text-sm text-muted-foreground">Không tìm thấy kết quả</p>
            <p className="text-xs text-muted-foreground/60">
              Hãy thử từ khóa khác
            </p>
          </div>
        )}

        {/* Results list */}
        {!loading && results.length > 0 && (
          <div className="flex flex-col divide-y divide-border/50 px-2 py-1">
            {visible.map((result) => (
              <SearchListingCard
                key={result.id}
                result={result}
                onSelect={onSelectItem}
                onHover={onHoverItem}
              />
            ))}
          </div>
        )}

        {/* Show more — the list stays short until the visitor asks for more */}
        {!loading && more > 0 && (
          <div className="px-4 pb-4 pt-1">
            <Button
              variant="outline"
              onClick={() => setShown({ results, count: count + PAGE })}
              className="h-9 w-full rounded-full border-[#fd9401]/60 text-sm font-semibold text-[#e08300] hover:bg-[#fff4e3]"
            >
              Xem thêm ({more})
            </Button>
          </div>
        )}
      </div>
    </div>
  );
};

export default SearchListing;
