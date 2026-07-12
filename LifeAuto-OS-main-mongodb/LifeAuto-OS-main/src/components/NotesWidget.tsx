import React, { useState } from "react";
import { FileText, Plus, Trash2, Sparkles, RefreshCw, AlertCircle, Edit3 } from "lucide-react";
import { Note } from "../types.js";

interface NotesWidgetProps {
  notes: Note[];
  onAddNote: (title: string, content: string) => void;
  onUpdateNote: (id: string, updates: Partial<Note>) => void;
  onDeleteNote: (id: string) => void;
}

export default function NotesWidget({ notes, onAddNote, onUpdateNote, onDeleteNote }: NotesWidgetProps) {
  const [selectedNote, setSelectedNote] = useState<Note | null>(null);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [summarizing, setSummarizing] = useState(false);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    onAddNote(title, content);
    setTitle("");
    setContent("");
    setIsCreating(false);
  };

  const handleSummarize = async (note: Note) => {
    setSummarizing(true);
    try {
      const res = await fetch("/api/ai/notes-summarize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: note.title, content: note.content }),
      });
      if (!res.ok) throw new Error("Summarization failed");
      const data = await res.json();
      onUpdateNote(note.id, { summary: data.summary });
      // Update selectedNote if active
      if (selectedNote && selectedNote.id === note.id) {
        setSelectedNote({ ...selectedNote, summary: data.summary });
      }
    } catch (err) {
      alert("Error summarizing note: " + err);
    } finally {
      setSummarizing(false);
    }
  };

  const startNewNote = () => {
    setSelectedNote(null);
    setIsCreating(true);
  };

  const viewNote = (note: Note) => {
    setIsCreating(false);
    setSelectedNote(note);
  };

  return (
    <div className="frosted-glass-panel rounded-3xl p-6 text-slate-100 grid grid-cols-1 md:grid-cols-3 gap-6">
      {/* List Panel */}
      <div className="md:col-span-1 border-r border-white/5 pr-4 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold flex items-center gap-2">
            <FileText className="h-4.5 w-4.5 text-indigo-500" />
            <span>My Notebook</span>
          </h2>
          <button
            onClick={startNewNote}
            className="p-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg active:scale-95 transition-all cursor-pointer"
            title="Create Note"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="space-y-1.5 max-h-[450px] overflow-y-auto pr-1">
          {notes.length === 0 ? (
            <div className="text-center py-10 text-xs text-slate-500 border border-dashed border-slate-850 rounded-xl">
              No notes captured yet.
            </div>
          ) : (
            notes.map((note) => (
              <div
                key={note.id}
                onClick={() => viewNote(note)}
                className={`p-3 rounded-xl border text-left cursor-pointer transition-all duration-300 ${
                  selectedNote?.id === note.id
                    ? "bg-indigo-600/25 border-indigo-500/30 text-slate-100"
                    : "bg-white/5 border-white/5 text-slate-400 hover:bg-white/10"
                }`}
              >
                <h4 className="text-xs font-bold truncate text-slate-200">{note.title}</h4>
                <p className="text-[10px] truncate mt-1 text-slate-400">{note.content}</p>
                <span className="text-[9px] font-mono text-slate-500 mt-2 block">
                  {new Date(note.createdAt).toLocaleDateString()}
                </span>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Editor / Reader Panel */}
      <div className="md:col-span-2 flex flex-col min-h-[300px]">
        {isCreating ? (
          <form onSubmit={handleCreate} className="space-y-4 flex-1 flex flex-col justify-between">
            <div className="space-y-3">
              <p className="text-xs font-bold text-slate-300 uppercase tracking-wider font-mono">Create New Note</p>
              <input
                type="text"
                placeholder="Note Title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full frosted-glass-input rounded-xl px-4 py-2 text-sm text-slate-100 focus:outline-none"
                required
              />
              <textarea
                placeholder="Write note contents..."
                value={content}
                onChange={(e) => setContent(e.target.value)}
                rows={10}
                className="w-full flex-1 frosted-glass-input rounded-xl p-4 text-xs text-slate-100 focus:outline-none resize-none"
                required
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsCreating(false)}
                className="px-4 py-2 border border-slate-800 rounded-xl text-xs text-slate-400 hover:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 active:scale-95 text-white text-xs font-bold rounded-xl transition-all cursor-pointer"
              >
                Save Note
              </button>
            </div>
          </form>
        ) : selectedNote ? (
          <div className="space-y-4 flex-1 flex flex-col justify-between">
            <div>
              <div className="flex items-start justify-between border-b border-white/5 pb-3 mb-3">
                <div>
                  <h3 className="text-base font-bold text-slate-100">{selectedNote.title}</h3>
                  <span className="text-[10px] font-mono text-slate-500 block mt-1">
                    Created on {new Date(selectedNote.createdAt).toLocaleString()}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleSummarize(selectedNote)}
                    disabled={summarizing}
                    className="p-1.5 bg-white/5 border border-white/5 rounded-lg text-xs font-semibold text-cyan-400 hover:text-cyan-300 flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`h-3 w-3 ${summarizing ? "animate-spin" : ""}`} />
                    <span>AI Brief</span>
                  </button>
                  <button
                    onClick={() => {
                      onDeleteNote(selectedNote.id);
                      setSelectedNote(null);
                    }}
                    className="p-1.5 bg-white/5 border border-white/5 rounded-lg text-rose-400 hover:text-rose-300 cursor-pointer"
                    title="Delete Note"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Note Summary Banner */}
              {selectedNote.summary && (
                <div className="mb-4 frosted-glass-card border border-cyan-500/10 p-3.5 rounded-xl">
                  <div className="flex items-center gap-1.5 text-cyan-400 text-[10px] font-bold uppercase tracking-wider font-mono">
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>AI Summary</span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed mt-2 pl-1 font-sans">
                    {selectedNote.summary}
                  </p>
                </div>
              )}

              <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-wrap font-sans max-h-72 overflow-y-auto">
                {selectedNote.content}
              </p>
            </div>
          </div>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-center py-20 bg-slate-950/10 border border-dashed border-slate-800 rounded-2xl">
            <FileText className="h-8 w-8 text-slate-600 mb-2" />
            <p className="text-sm font-semibold text-slate-400">No note selected</p>
            <p className="text-xs text-slate-500 max-w-xs mt-1">
              Select an existing note from the notebook list or click Plus to create a new record.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
