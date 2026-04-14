import React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Search, X } from "lucide-react";
import MobileFilterDrawer from "./MobileFilterDrawer";

const genres = ["רוק", "פופ", "ג'אז", "קלאסי", "היפ-הופ", "אלקטרוני", "ישראלי", "עולמי", "סול/פאנק", "מטאל", "אינדי", "אחר"];
const formats = ["תקליט", "CD", "קלטת"];

export default function RecordFilters({ filters, onFilterChange, collections = [], allTags = [] }) {
  const hasFilters = filters.search || filters.genre !== "all" || filters.format !== "all" || 
                     filters.collection !== "all" || filters.collectionId !== "all" || 
                     filters.yearFrom || filters.yearTo || filters.trackCount !== "all" ||
                     filters.tag !== "all" || filters.rating !== "all";

  const clearFilters = () => {
    onFilterChange({
      search: "",
      genre: "all",
      format: "all",
      collection: "all",
      collectionId: "all",
      yearFrom: "",
      yearTo: "",
      trackCount: "all",
      tag: "all",
      rating: "all"
    });
  };

  return (
    <div className="space-y-4" dir="rtl">
      {/* Mobile Filter Bar */}
      <div className="md:hidden flex gap-2">
        <div className="relative flex-1">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
          <Input
            placeholder="חיפוש..."
            value={filters.search}
            onChange={(e) => onFilterChange({ ...filters, search: e.target.value })}
            className="pr-10 text-stone-900 dark:bg-stone-900 dark:text-white"
          />
        </div>
        <MobileFilterDrawer filters={filters} onFilterChange={onFilterChange} />
        {hasFilters && (
          <Button variant="outline" onClick={clearFilters} size="icon" className="dark:bg-stone-900 dark:text-white dark:hover:bg-stone-800">
            <X className="w-4 h-4" />
          </Button>
        )}
      </div>

      {/* Desktop Filter Bar */}
      <div className="hidden md:block">
        <div className="flex gap-2 mb-3">
          <div className="relative flex-1">
            <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
            <Input
              placeholder="חיפוש..."
              value={filters.search}
              onChange={(e) => onFilterChange({ ...filters, search: e.target.value })}
              className="pr-10 text-stone-900 dark:bg-stone-900 dark:text-white"
            />
          </div>
          {hasFilters && (
            <Button variant="outline" onClick={clearFilters} className="gap-2 dark:bg-stone-900 dark:text-white dark:hover:bg-stone-800">
              <X className="w-4 h-4" />
              נקה
            </Button>
          )}
        </div>

        <div className="grid grid-cols-2 md:grid-cols-7 gap-3">
        <Select value={filters.genre} onValueChange={(v) => onFilterChange({ ...filters, genre: v })}>
          <SelectTrigger className="text-stone-900 dark:bg-stone-900 dark:text-white">
            <SelectValue placeholder="ז'אנר" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">כל הז'אנרים</SelectItem>
            {genres.map(g => (
              <SelectItem key={g} value={g}>{g}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={filters.format} onValueChange={(v) => onFilterChange({ ...filters, format: v })}>
          <SelectTrigger className="text-stone-900 dark:bg-stone-900 dark:text-white">
            <SelectValue placeholder="פורמט" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">כל הפורמטים</SelectItem>
            {formats.map(f => (
              <SelectItem key={f} value={f}>{f}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={filters.collection} onValueChange={(v) => onFilterChange({ ...filters, collection: v })}>
          <SelectTrigger className="text-stone-900 dark:bg-stone-900 dark:text-white">
            <SelectValue placeholder="סוג" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">הכל</SelectItem>
            <SelectItem value="owned">באוסף</SelectItem>
            <SelectItem value="wishlist">רשימת משאלות</SelectItem>
          </SelectContent>
        </Select>

        <Input
          type="number"
          placeholder="משנה"
          value={filters.yearFrom || ""}
          onChange={(e) => onFilterChange({ ...filters, yearFrom: e.target.value })}
          className="text-stone-900 dark:bg-stone-900 dark:text-white"
        />

        <Input
          type="number"
          placeholder="עד שנה"
          value={filters.yearTo || ""}
          onChange={(e) => onFilterChange({ ...filters, yearTo: e.target.value })}
          className="text-stone-900 dark:bg-stone-900 dark:text-white"
        />

        <Select value={filters.trackCount || "all"} onValueChange={(v) => onFilterChange({ ...filters, trackCount: v })}>
          <SelectTrigger className="text-stone-900 dark:bg-stone-900 dark:text-white">
            <SelectValue placeholder="מס' שירים" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">הכל</SelectItem>
            <SelectItem value="ep">EP (3-6 שירים)</SelectItem>
            <SelectItem value="album">אלבום (7+ שירים)</SelectItem>
            <SelectItem value="single">סינגל (1-2 שירים)</SelectItem>
          </SelectContent>
        </Select>

        {collections.length > 0 && (
          <Select value={filters.collectionId || "all"} onValueChange={(v) => onFilterChange({ ...filters, collectionId: v })}>
            <SelectTrigger className="text-stone-900 dark:bg-stone-900 dark:text-white">
              <SelectValue placeholder="אוסף" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">כל האוספים</SelectItem>
              {collections.map(c => (
                <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}

        <Select value={filters.rating || "all"} onValueChange={(v) => onFilterChange({ ...filters, rating: v })}>
          <SelectTrigger className="text-stone-900 dark:bg-stone-900 dark:text-white">
            <SelectValue placeholder="דירוג" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">כל הדירוגים</SelectItem>
            <SelectItem value="5">★★★★★ מושלם</SelectItem>
            <SelectItem value="4">★★★★ מצוין</SelectItem>
            <SelectItem value="3">★★★ טוב</SelectItem>
            <SelectItem value="2">★★ סביר</SelectItem>
            <SelectItem value="1">★ חלש</SelectItem>
          </SelectContent>
        </Select>

        {allTags.length > 0 && (
          <Select value={filters.tag || "all"} onValueChange={(v) => onFilterChange({ ...filters, tag: v })}>
            <SelectTrigger className="text-stone-900 dark:bg-stone-900 dark:text-white">
              <SelectValue placeholder="תגית" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">כל התגיות</SelectItem>
              {allTags.map(tag => (
                <SelectItem key={tag} value={tag}>{tag}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        </div>
      </div>
    </div>
  );
}