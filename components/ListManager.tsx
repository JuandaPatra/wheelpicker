'use client';

import { useState, useRef, useCallback } from 'react';
import {
  parseItems,
  validateItems,
  parseFileContent,
  sortArrayAZ,
  sortArrayZA,
  generateCsvContent,
  MAX_ITEMS,
} from '@/utils/validation';
import type { WheelList } from '@/utils/wheelUtils';

interface ListManagerProps {
  items: string[];
  setItems: (items: string[]) => void;
  disabledIndices: number[];
  onToggleDisable: (index: number) => void;
  onEnableAll: () => void;
  onShuffle?: () => void;
  onRemoveItem?: (index: number) => void;
  onClearAll?: () => void;
  lists?: WheelList[];
  activeListId?: string;
  onSelectList?: (listId: string) => void;
  onToggleListEnabled?: (listId: string) => void;
  onAddList?: () => void;
}

export default function ListManager({
  items,
  setItems,
  disabledIndices,
  onToggleDisable,
  onEnableAll,
  onShuffle,
  onRemoveItem,
  onClearAll,
  lists,
  activeListId,
  onSelectList,
  onToggleListEnabled,
  onAddList,
}: ListManagerProps) {
  const [inputValue, setInputValue] = useState('');
  const [showAlert, setShowAlert] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const showAlertMessage = useCallback((message: string) => {
    setShowAlert(message);
    setTimeout(() => setShowAlert(null), 4000);
  }, []);

  // Add single item
  const handleAddItem = () => {
    const trimmed = inputValue.trim();
    if (!trimmed) return;

    if (items.length >= MAX_ITEMS) {
      showAlertMessage(`You can only add a maximum of ${MAX_ITEMS} items.`);
      return;
    }

    setItems([...items, trimmed]);
    setInputValue('');
  };

  // Handle paste multiline
  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    e.preventDefault();
    const pastedText = e.clipboardData.getData('text');
    const parsed = parseItems(pastedText);
    const result = validateItems(parsed, items.length);

    if (result.wasTruncated) {
      showAlertMessage(
        `Your input contains more than ${MAX_ITEMS} items. We have kept only the first ${MAX_ITEMS}.`
      );
    }

    if (result.items.length > 0) {
      setItems([...items, ...result.items]);
    }
  };

  // Handle file import
  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      const parsed = parseFileContent(content, file.name);
      const result = validateItems(parsed, items.length);

      if (result.wasTruncated) {
        showAlertMessage(
          `Your file contains more than ${MAX_ITEMS} items. We have kept only the first ${MAX_ITEMS}.`
        );
      }

      if (result.items.length > 0) {
        setItems([...items, ...result.items]);
      }
    };
    reader.readAsText(file);

    // Reset file input
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Remove item
  const handleRemoveItem = (index: number) => {
    if (onRemoveItem) {
      onRemoveItem(index);
      return;
    }
    setItems(items.filter((_, i) => i !== index));
  };

  // Sort and shuffle
  const handleSortAZ = () => setItems(sortArrayAZ(items));
  const handleSortZA = () => setItems(sortArrayZA(items));
  const handleShuffle = onShuffle ?? (() => {});
  const handleClearAll = () => {
    if (onClearAll) {
      onClearAll();
      return;
    }
    setItems([]);
  };

  // Export as CSV
  const handleExportCsv = () => {
    const csv = generateCsvContent(items);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'wheel-items.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const hasMultiLists = Boolean(lists && lists.length > 0 && onSelectList && onToggleListEnabled && onAddList);
  const enabledListCount = lists ? lists.filter((l) => l.enabledOnWheel).length : 0;

  return (
    <div className="bg-gray-800/50 backdrop-blur-sm rounded-xl p-6 border border-gray-700 w-full min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <h2 className="text-xl font-bold text-white flex items-center gap-2">
          <span className="text-2xl">📝</span> List Items
          <span className="text-sm font-normal text-gray-400">
            ({items.length}/{MAX_ITEMS})
          </span>
        </h2>
        {hasMultiLists && lists && (
          <span className="text-xs font-medium text-gray-200 bg-gray-700/70 border border-gray-600 rounded-md px-2.5 py-1">
            {enabledListCount} of {lists.length} {lists.length === 1 ? 'list' : 'lists'} on wheel
          </span>
        )}
      </div>

      {/* Multi-select list tabs */}
      {hasMultiLists && lists && onSelectList && onToggleListEnabled && onAddList && (
        <div className="mb-4">
          <div
            className="flex flex-wrap items-center gap-2"
            role="group"
            aria-label="Wheel lists"
          >
            {lists.map((list) => {
              const isViewing = list.id === activeListId;
              const disabledInList = list.disabledIndices.filter(
                (i) => i >= 0 && i < list.items.length
              ).length;
              const activeCount = Math.max(0, list.items.length - disabledInList);

              return (
                <div
                  key={list.id}
                  className={`inline-flex items-center rounded-lg border transition-colors min-h-[44px] ${
                    isViewing
                      ? 'bg-blue-600/20 border-blue-500 text-white'
                      : list.enabledOnWheel
                        ? 'bg-gray-700/70 border-gray-600 text-gray-200 hover:bg-gray-700'
                        : 'bg-gray-800/70 border-gray-700 text-gray-400 hover:text-gray-200'
                  }`}
                >
                  <label
                    className="inline-flex items-center justify-center pl-2.5 pr-1.5 min-h-[42px] cursor-pointer"
                    title={list.enabledOnWheel ? `Exclude ${list.name} from wheel` : `Include ${list.name} on wheel`}
                  >
                    <input
                      type="checkbox"
                      checked={list.enabledOnWheel}
                      onChange={() => onToggleListEnabled(list.id)}
                      aria-label={`Use ${list.name} on wheel`}
                      className="h-4 w-4 rounded border-gray-500 bg-gray-900 accent-blue-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400 cursor-pointer"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => onSelectList(list.id)}
                    aria-pressed={isViewing}
                    className="inline-flex items-center gap-1.5 pr-3 pl-1 py-2 min-h-[42px] text-sm font-medium rounded-r-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400"
                  >
                    <span>{list.name}</span>
                    <span
                      className={`text-xs px-1.5 py-0.5 rounded ${
                        isViewing
                          ? 'bg-blue-500/30 text-blue-100'
                          : 'bg-gray-900/60 text-gray-300'
                      }`}
                    >
                      {activeCount}
                    </span>
                  </button>
                </div>
              );
            })}

            <button
              type="button"
              onClick={onAddList}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-3 py-2 rounded-lg text-sm font-medium border border-dashed border-gray-500 text-gray-200 hover:border-blue-400 hover:text-white hover:bg-blue-500/10 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400"
            >
              <span aria-hidden="true">+</span>
              <span>New List</span>
            </button>
          </div>

          {enabledListCount === 0 && (
            <p
              role="status"
              className="mt-2.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs font-medium text-amber-200"
            >
              No list is selected for the wheel. Check at least one list above to spin.
            </p>
          )}
        </div>
      )}

      {/* Alert popup */}
      {showAlert && (
        <div className="fixed top-4 right-4 z-50 bg-yellow-500 text-black px-6 py-3 rounded-lg shadow-lg animate-slide-in">
          <div className="flex items-center gap-2">
            <span className="text-xl">⚠️</span>
            <span>{showAlert}</span>
          </div>
        </div>
      )}

      {/* Add single item */}
      <div className="flex gap-2 mb-4">
        <input
          type="text"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleAddItem()}
          placeholder="Type an item and press Enter"
          className="flex-1 min-w-0 bg-gray-700 border border-gray-600 rounded-lg px-4 py-2 text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <button
          type="button"
          onClick={handleAddItem}
          disabled={items.length >= MAX_ITEMS}
          className="bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 disabled:cursor-not-allowed text-white px-4 py-2 rounded-lg font-medium transition-colors"
        >
          Add
        </button>
      </div>

      {/* Paste area */}
      <div className="mb-4">
        <textarea
          onPaste={handlePaste}
          onChange={(e) => e.target.value !== '' && (e.target.value = '')}
          placeholder="Paste multiple items here (one per line or comma-separated)"
          className="w-full h-20 bg-gray-700 border border-gray-600 rounded-lg px-4 py-2 text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
        />
      </div>

      {/* File import + export */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,.txt"
          onChange={handleFileImport}
          className="hidden"
          id="file-import"
        />
        <label
          htmlFor="file-import"
          className="inline-flex items-center gap-2 bg-gray-700 hover:bg-gray-600 text-white px-4 py-2 rounded-lg cursor-pointer transition-colors"
        >
          <span>📁</span> Import CSV/TXT
        </label>
        <button
          type="button"
          onClick={handleExportCsv}
          disabled={items.length === 0}
          title="Download wheel items as CSV"
          className="inline-flex items-center gap-2 bg-gray-700 hover:bg-gray-600 disabled:opacity-50 disabled:cursor-not-allowed text-white px-4 py-2 rounded-lg transition-colors"
        >
          <span>📤</span> Export CSV
        </button>
      </div>

      {/* Action buttons */}
      <div className="flex flex-wrap gap-2 mb-4">
        <button
          type="button"
          onClick={handleSortAZ}
          disabled={items.length === 0}
          className="bg-gray-700 hover:bg-gray-600 disabled:opacity-50 disabled:cursor-not-allowed text-white px-3 py-1.5 rounded-lg text-sm transition-colors"
        >
          A → Z
        </button>
        <button
          type="button"
          onClick={handleSortZA}
          disabled={items.length === 0}
          className="bg-gray-700 hover:bg-gray-600 disabled:opacity-50 disabled:cursor-not-allowed text-white px-3 py-1.5 rounded-lg text-sm transition-colors"
        >
          Z → A
        </button>
        <button
          type="button"
          onClick={handleShuffle}
          disabled={items.length === 0}
          className="bg-gray-700 hover:bg-gray-600 disabled:opacity-50 disabled:cursor-not-allowed text-white px-3 py-1.5 rounded-lg text-sm transition-colors"
        >
          🔀 Shuffle
        </button>
        <button
          type="button"
          onClick={handleClearAll}
          disabled={items.length === 0}
          className="bg-red-600/50 hover:bg-red-600 disabled:opacity-50 disabled:cursor-not-allowed text-white px-3 py-1.5 rounded-lg text-sm transition-colors"
        >
          🗑️ Clear All
        </button>
        {disabledIndices.length > 0 && (
          <button
            type="button"
            onClick={onEnableAll}
            className="bg-yellow-600/50 hover:bg-yellow-600 text-white px-3 py-1.5 rounded-lg text-sm transition-colors"
          >
            👁️ Enable All
          </button>
        )}
      </div>

      {/* Items list */}
      <div className="max-h-[600px] overflow-y-auto space-y-1">
        {items.length === 0 ? (
          <p className="text-gray-400 text-center py-4">No items yet. Add some above!</p>
        ) : (
          items.map((item, index) => (
            <div
              key={index}
              className={`flex items-center justify-between bg-gray-700/50 rounded-lg px-3 py-2 group hover:bg-gray-700 transition-opacity ${
                disabledIndices.includes(index) ? 'opacity-50' : 'opacity-100'
              }`}
            >
              <span
                className={`text-white truncate mr-2 min-w-0 ${
                  disabledIndices.includes(index) ? 'line-through text-gray-400' : ''
                }`}
              >
                {item}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onToggleDisable(index)}
                  className={`transition-colors whitespace-nowrap ${
                    disabledIndices.includes(index)
                      ? 'text-yellow-500 hover:text-yellow-400'
                      : 'text-gray-400 hover:text-white lg:opacity-0 lg:group-hover:opacity-100'
                  }`}
                  title={disabledIndices.includes(index) ? 'Enable item' : 'Disable item'}
                >
                  {disabledIndices.includes(index) ? '👁️‍🗨️' : '👁️'}
                </button>
                <button
                  type="button"
                  onClick={() => handleRemoveItem(index)}
                  className="text-red-400 hover:text-red-300 lg:opacity-0 lg:group-hover:opacity-100 transition-opacity"
                  title="Remove item"
                >
                  ✕
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
