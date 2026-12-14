import React from 'react';
import { ImageIcon } from 'lucide-react';
import type { SearchSuggestion } from '../types/SearchSuggestion';

interface SearchListingCardProps {
  result: SearchSuggestion;
  onSelect: (result: SearchSuggestion) => void;
  /** Called with the result on mouse enter, and null on mouse leave. */
  onHover?: (result: SearchSuggestion | null) => void;
}

/**
 * SearchListingCard — pure UI component.
 *
 * Depends ONLY on SearchSuggestion. Never imports any provider type.
 */
export const SearchListingCard: React.FC<SearchListingCardProps> = ({
  result,
  onSelect,
  onHover,
}) => {


  return (
    <button
      type="button"
      className="w-full text-left flex gap-3 p-3 rounded-lg hover:bg-muted transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      onClick={() => onSelect(result)}
      onMouseEnter={() => onHover?.(result)}
      onMouseLeave={() => onHover?.(null)}
      aria-label={`Select ${result.title}`}
    >
      {/* Thumbnail — uses image if available, falls back to placeholder */}
      <div className="relative size-16 shrink-0 overflow-hidden rounded-md bg-muted">
        {result.image ? (
          <img
            src={result.image}
            alt={result.title}
            className="absolute inset-0 size-full object-cover"
          />
        ) : (
          <div className="flex size-full items-center justify-center">
            <ImageIcon className="h-6 w-6 text-muted-foreground/40" />
          </div>
        )}
      </div>

      {/* Text content */}
      <div className="flex-1 min-w-0 flex flex-col justify-center gap-1">
        <p className="text-sm font-semibold leading-snug text-foreground truncate">
          {result.title}
        </p>
        {result.description && (
          <p className="text-justify text-xs text-muted-foreground leading-snug line-clamp-2 flex items-start gap-1">
            {/* <Icon className="h-3 w-3 mt-0.5 shrink-0" /> */}
            <span>{result.description}</span>
          </p>
        )}

      </div>
    </button>
  );
};

export default SearchListingCard;
