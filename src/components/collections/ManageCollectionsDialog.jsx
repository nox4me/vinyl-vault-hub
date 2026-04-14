import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FolderOpen, Plus, Trash2, Loader2, Pencil, Check, X } from "lucide-react";

export default function ManageCollectionsDialog({ open, onClose }) {
  const [newName, setNewName] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [editingName, setEditingName] = useState("");
  const queryClient = useQueryClient();

  const { data: collections = [], isLoading } = useQuery({
    queryKey: ['collections'],
    queryFn: async () => {
      const user = await base44.auth.me();
      return base44.entities.Collection.filter({ created_by: user.email });
    },
    enabled: open,
  });

  const createMutation = useMutation({
    mutationFn: (name) => base44.entities.Collection.create({ name }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['collections'] });
      setNewName("");
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, name }) => base44.entities.Collection.update(id, { name }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['collections'] });
      setEditingId(null);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.Collection.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['collections'] });
    },
  });

  const handleCreate = () => {
    if (!newName.trim()) return;
    createMutation.mutate(newName.trim());
  };

  const handleStartEdit = (col) => {
    setEditingId(col.id);
    setEditingName(col.name);
  };

  const handleSaveEdit = () => {
    if (!editingName.trim()) return;
    updateMutation.mutate({ id: editingId, name: editingName.trim() });
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md" dir="rtl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FolderOpen className="w-5 h-5" />
            ניהול אוספים
          </DialogTitle>
        </DialogHeader>

        {/* Create new collection */}
        <div className="flex gap-2">
          <Input
            placeholder="שם האוסף החדש..."
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleCreate()}
            className="flex-1"
          />
          <Button
            onClick={handleCreate}
            disabled={!newName.trim() || createMutation.isPending}
            className="gap-2"
          >
            {createMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            הוסף
          </Button>
        </div>

        {/* Collections list */}
        <div className="space-y-2 max-h-72 overflow-y-auto">
          {isLoading ? (
            <div className="flex justify-center py-6">
              <Loader2 className="w-6 h-6 animate-spin text-stone-400" />
            </div>
          ) : collections.length === 0 ? (
            <p className="text-center text-stone-500 py-6 text-sm">אין אוספים עדיין</p>
          ) : (
            collections.map((col) => (
              <div
                key={col.id}
                className="flex items-center gap-2 p-3 bg-stone-50 dark:bg-stone-800 rounded-lg border border-stone-200 dark:border-stone-700"
              >
                <div
                  className="w-3 h-3 rounded-full flex-shrink-0"
                  style={{ backgroundColor: col.color || "#6366f1" }}
                />
                {editingId === col.id ? (
                  <>
                    <Input
                      value={editingName}
                      onChange={(e) => setEditingName(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && handleSaveEdit()}
                      className="flex-1 h-7 text-sm"
                      autoFocus
                    />
                    <Button size="icon" variant="ghost" onClick={handleSaveEdit} className="h-7 w-7">
                      <Check className="w-3.5 h-3.5 text-green-600" />
                    </Button>
                    <Button size="icon" variant="ghost" onClick={() => setEditingId(null)} className="h-7 w-7">
                      <X className="w-3.5 h-3.5 text-stone-400" />
                    </Button>
                  </>
                ) : (
                  <>
                    <span className="flex-1 text-stone-900 dark:text-white text-sm font-medium">{col.name}</span>
                    <Button size="icon" variant="ghost" onClick={() => handleStartEdit(col)} className="h-7 w-7">
                      <Pencil className="w-3.5 h-3.5 text-stone-400" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => {
                        if (confirm(`למחוק את האוסף "${col.name}"?`)) {
                          deleteMutation.mutate(col.id);
                        }
                      }}
                      className="h-7 w-7"
                    >
                      <Trash2 className="w-3.5 h-3.5 text-red-400" />
                    </Button>
                  </>
                )}
              </div>
            ))
          )}
        </div>

        <Button variant="outline" onClick={onClose} className="w-full">
          סגור
        </Button>
      </DialogContent>
    </Dialog>
  );
}