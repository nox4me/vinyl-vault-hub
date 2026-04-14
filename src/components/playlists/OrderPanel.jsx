import React from 'react';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import { Button } from "@/components/ui/button";
import { Disc3, Music2, X, GripVertical } from "lucide-react";

export default function OrderPanel({ selectedTrackObjects, handleDragEnd, toggleTrack }) {
  if (selectedTrackObjects.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full py-16 text-center">
        <Music2 className="w-10 h-10 text-stone-300 dark:text-stone-600 mb-2" />
        <p className="text-sm text-stone-500">בחר שירים קודם</p>
      </div>
    );
  }

  return (
    <DragDropContext onDragEnd={handleDragEnd}>
      <Droppable droppableId="tracks">
        {(provided) => (
          <div {...provided.droppableProps} ref={provided.innerRef} className="space-y-1.5">
            {selectedTrackObjects.map((track, index) => (
              <Draggable key={track.trackId} draggableId={track.trackId} index={index}>
                {(provided, snapshot) => (
                  <div
                    ref={provided.innerRef}
                    {...provided.draggableProps}
                    className={`flex items-center gap-2 p-2.5 rounded-xl border dark:border-stone-700 bg-white dark:bg-stone-800/80 ${snapshot.isDragging ? 'shadow-xl' : ''}`}
                  >
                    <div {...provided.dragHandleProps} className="text-stone-300 dark:text-stone-600 flex-shrink-0">
                      <GripVertical className="w-4 h-4" />
                    </div>
                    <span className="text-xs font-mono text-stone-400 w-5 text-center flex-shrink-0">{index + 1}</span>
                    {track.recordCover ? (
                      <img src={track.recordCover} className="w-8 h-8 rounded-lg object-cover flex-shrink-0" alt="" />
                    ) : (
                      <div className="w-8 h-8 rounded-lg bg-stone-100 dark:bg-stone-700 flex items-center justify-center flex-shrink-0">
                        <Disc3 className="w-4 h-4 text-stone-400" />
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-stone-900 dark:text-white truncate">{track.title}</p>
                      <p className="text-xs text-stone-500 truncate">{track.recordArtist}</p>
                    </div>
                    {track.duration && <span className="text-xs text-stone-400 font-mono flex-shrink-0">{track.duration}</span>}
                    <Button size="icon" variant="ghost" onClick={() => toggleTrack(track)} className="h-6 w-6 flex-shrink-0 text-stone-400 hover:text-red-500">
                      <X className="w-3 h-3" />
                    </Button>
                  </div>
                )}
              </Draggable>
            ))}
            {provided.placeholder}
          </div>
        )}
      </Droppable>
    </DragDropContext>
  );
}