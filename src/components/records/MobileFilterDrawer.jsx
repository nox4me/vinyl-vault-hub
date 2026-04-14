import React from 'react';
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerTrigger } from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SlidersHorizontal } from "lucide-react";

const genres = ["רוק", "פופ", "ג'אז", "קלאסי", "היפ-הופ", "אלקטרוני", "ישראלי", "עולמי", "סול/פאנק", "מטאל", "אינדי", "אחר"];
const formats = ["תקליט", "CD", "קלטת"];

export default function MobileFilterDrawer({ filters, onFilterChange }) {
  const [open, setOpen] = React.useState(false);
  const hasActiveFilters = filters.genre !== "all" || filters.format !== "all" || 
                          filters.collection !== "all" || filters.yearFrom || 
                          filters.yearTo || filters.trackCount !== "all";

  const clearFilters = () => {
    onFilterChange({
      search: filters.search,
      genre: "all",
      format: "all",
      collection: "all",
      yearFrom: "",
      yearTo: "",
      trackCount: "all"
    });
    setOpen(false);
  };

  return (
    <Drawer open={open} onOpenChange={setOpen}>
      <DrawerTrigger asChild>
        <Button variant="outline" className="gap-2 relative">
          <SlidersHorizontal className="w-4 h-4" />
          סינון
          {hasActiveFilters && (
            <span className="absolute -top-1 -right-1 w-3 h-3 bg-amber-500 rounded-full" />
          )}
        </Button>
      </DrawerTrigger>
      <DrawerContent dir="rtl" className="px-4 pb-8">
        <DrawerHeader>
          <DrawerTitle>סינון תקליטים</DrawerTitle>
        </DrawerHeader>
        
        <div className="space-y-4 mt-4">
          {/* Genre */}
          <div className="space-y-2">
            <Label>ז'אנר</Label>
            <Select value={filters.genre} onValueChange={(value) => onFilterChange({ ...filters, genre: value })}>
              <SelectTrigger>
                <SelectValue placeholder="כל הז'אנרים" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">כל הז'אנרים</SelectItem>
                {genres.map(g => (
                  <SelectItem key={g} value={g}>{g}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Format */}
          <div className="space-y-2">
            <Label>פורמט</Label>
            <Select value={filters.format} onValueChange={(value) => onFilterChange({ ...filters, format: value })}>
              <SelectTrigger>
                <SelectValue placeholder="כל הפורמטים" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">כל הפורמטים</SelectItem>
                {formats.map(f => (
                  <SelectItem key={f} value={f}>{f}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Collection Type */}
          <div className="space-y-2">
            <Label>סוג</Label>
            <Select value={filters.collection} onValueChange={(value) => onFilterChange({ ...filters, collection: value })}>
              <SelectTrigger>
                <SelectValue placeholder="הכל" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">הכל</SelectItem>
                <SelectItem value="owned">באוסף</SelectItem>
                <SelectItem value="wishlist">רשימת משאלות</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Year Range */}
          <div className="space-y-2">
            <Label>טווח שנים</Label>
            <div className="flex gap-2">
              <Input
                type="number"
                placeholder="מ-"
                value={filters.yearFrom}
                onChange={(e) => onFilterChange({ ...filters, yearFrom: e.target.value })}
              />
              <Input
                type="number"
                placeholder="עד"
                value={filters.yearTo}
                onChange={(e) => onFilterChange({ ...filters, yearTo: e.target.value })}
              />
            </div>
          </div>

          {/* Track Count */}
          <div className="space-y-2">
            <Label>מספר שירים</Label>
            <Select value={filters.trackCount} onValueChange={(value) => onFilterChange({ ...filters, trackCount: value })}>
              <SelectTrigger>
                <SelectValue placeholder="הכל" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">הכל</SelectItem>
                <SelectItem value="single">סינגל (1-2)</SelectItem>
                <SelectItem value="ep">EP (3-6)</SelectItem>
                <SelectItem value="album">אלבום (7+)</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Actions */}
          <div className="flex gap-2 pt-4">
            <Button onClick={() => setOpen(false)} className="flex-1">
              החל
            </Button>
            {hasActiveFilters && (
              <Button variant="outline" onClick={clearFilters}>
                נקה
              </Button>
            )}
          </div>
        </div>
      </DrawerContent>
    </Drawer>
  );
}