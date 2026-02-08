import { useState, useCallback, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import {
  Category,
  CardType,
  type Card,
  type CardMetadata,
  ConnectionDirection,
  type Connection,
} from "@/types";
import { useCardStore } from "@/stores/cardStore";
import { useGroupStore } from "@/stores/groupStore";
import {
  CATEGORY_LABELS,
  CATEGORY_ICONS,
  CATEGORY_DISPLAY_COLORS,
} from "@/constants";

interface ObjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  // Either provide groupId + category for creation, OR card for editing
  groupId?: string;
  initialCategory?: Category;
  card?: Card; // If provided, we're in edit mode
}

const PERSPECTIVE_DIRECTIONS = [
  {
    value: "OUTGOING",
    label: "Flows to",
    icon: "arrow_forward",
    color: "text-primary",
  },
  {
    value: "INCOMING",
    label: "Depends on",
    icon: "arrow_back",
    color: "text-gray-500",
  },
  {
    value: "BIDIRECTIONAL",
    label: "Bi-directional",
    icon: "sync",
    color: "text-amber-500",
  },
  { value: "NEUTRAL", label: "Informs", icon: "info", color: "text-gray-500" },
] as const;

type PerspectiveDirection = (typeof PERSPECTIVE_DIRECTIONS)[number]["value"];

export function ObjectModal({
  isOpen,
  onClose,
  groupId,
  initialCategory,
  card,
}: ObjectModalProps) {
  const {
    addCard,
    updateCard,
    cards: allCardsMap,
    getConnections,
    addConnection,
    updateConnection,
    removeConnection,
  } = useCardStore();
  const { groups: allGroupsMap } = useGroupStore();
  const isEditMode = !!card;

  const selectedCategory =
    card?.category ?? initialCategory ?? Category.DELIVERY_BOARDS;
  const [title, setTitle] = useState(card?.title ?? "");
  const [description, setDescription] = useState(card?.description ?? "");
  const [error, setError] = useState<string | null>(null);

  // Connection form state
  const [selectedObject, setSelectedObject] = useState("");
  const [objectSearch, setObjectSearch] = useState("");
  const [isObjectDropdownOpen, setIsObjectDropdownOpen] = useState(false);
  const [isDirectionDropdownOpen, setIsDirectionDropdownOpen] = useState(false);
  const [editingConnDirId, setEditingConnDirId] = useState<string | null>(null);
  const [selectedPerspectiveDirection, setSelectedPerspectiveDirection] =
    useState<PerspectiveDirection>("OUTGOING");
  const [connectionDescription, setConnectionDescription] = useState("");

  // Refs for dropdown positioning
  const directionButtonRef = useRef<HTMLButtonElement>(null);
  const objectInputRef = useRef<HTMLInputElement>(null);
  const [directionDropdownPos, setDirectionDropdownPos] = useState<{ top: number; left: number; width: number } | null>(null);
  const [objectDropdownPos, setObjectDropdownPos] = useState<{ top: number; left: number; width: number } | null>(null);

  // Update dropdown positions when opened
  useEffect(() => {
    if (isDirectionDropdownOpen && directionButtonRef.current) {
      const rect = directionButtonRef.current.getBoundingClientRect();
      setDirectionDropdownPos({
        top: rect.bottom + window.scrollY,
        left: rect.left + window.scrollX,
        width: rect.width,
      });
    }
  }, [isDirectionDropdownOpen]);

  useEffect(() => {
    if (isObjectDropdownOpen && objectInputRef.current) {
      const rect = objectInputRef.current.getBoundingClientRect();
      setObjectDropdownPos({
        top: rect.bottom + window.scrollY,
        left: rect.left + window.scrollX,
        width: rect.width,
      });
    }
  }, [isObjectDropdownOpen]);

  const allCards = Array.from(allCardsMap.values());
  const filteredObjects = allCards
    .filter((c) => c.id !== card?.id) // Don't connect to self
    .filter((c) => {
      const groupName = c.groupId
        ? allGroupsMap.get(c.groupId)?.name || ""
        : "";
      return (
        c.title.toLowerCase().includes(objectSearch.toLowerCase()) ||
        CATEGORY_LABELS[c.category]
          .toLowerCase()
          .includes(objectSearch.toLowerCase()) ||
        groupName.toLowerCase().includes(objectSearch.toLowerCase())
      );
    })
    .sort((a, b) => a.title.localeCompare(b.title));

  // Helper to map underlying direction to perspective direction
  const getPerspectiveDirection = useCallback(
    (conn: Connection): PerspectiveDirection => {
      if (conn.direction === ConnectionDirection.BIDIRECTIONAL)
        return "BIDIRECTIONAL";
      if (conn.direction === ConnectionDirection.NEUTRAL) return "NEUTRAL";

      const isWeSource = card ? conn.sourceCardId === card.id : true;
      if (conn.direction === ConnectionDirection.SOURCE_TO_TARGET) {
        return isWeSource ? "OUTGOING" : "INCOMING";
      } else {
        return isWeSource ? "INCOMING" : "OUTGOING";
      }
    },
    [card],
  );

  // Helper to map perspective direction back to underlying direction
  const mapToConnectionDirection = useCallback(
    (
      perspective: PerspectiveDirection,
      isWeSource: boolean,
    ): ConnectionDirection => {
      if (perspective === "BIDIRECTIONAL")
        return ConnectionDirection.BIDIRECTIONAL;
      if (perspective === "NEUTRAL") return ConnectionDirection.NEUTRAL;

      if (perspective === "OUTGOING") {
        return isWeSource
          ? ConnectionDirection.SOURCE_TO_TARGET
          : ConnectionDirection.TARGET_TO_SOURCE;
      } else {
        return isWeSource
          ? ConnectionDirection.TARGET_TO_SOURCE
          : ConnectionDirection.SOURCE_TO_TARGET;
      }
    },
    [],
  );

  if (!isOpen) return null;

  // Real connections for this card
  const existingConnections = card ? getConnections(card.id) : [];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!title.trim()) {
      setError("Object name is required");
      return;
    }

    if (isEditMode && card) {
      // Update existing card
      updateCard(card.id, {
        title: title.trim(),
        description: description.trim() || undefined,
        category: selectedCategory,
      });
    } else {
      // Determine card type based on category
      let cardType: CardType;
      switch (selectedCategory) {
        case Category.SOURCES_OF_DEMAND:
          cardType = CardType.DEMAND;
          break;
        case Category.TEAMS_UNITS:
          cardType = CardType.TEAM;
          break;
        case Category.RITUALS_MEETINGS:
          cardType = CardType.RITUAL;
          break;
        case Category.WORK_ITEMS:
          cardType = CardType.WORK_ITEM;
          break;
        case Category.DELIVERY_BOARDS:
          cardType = CardType.WORK;
          break;
        default:
          cardType = CardType.WORK;
      }

      const metadata: CardMetadata = {};

      addCard({
        groupId: groupId!,
        category: selectedCategory,
        type: cardType,
        title: title.trim(),
        description: description.trim() || undefined,
        metadata,
      });
    }

    // Reset and close
    handleCancel();
  };

  const handleCancel = () => {
    setTitle("");
    setDescription("");
    setError(null);
    setSelectedObject("");
    setObjectSearch("");
    setConnectionDescription("");
    onClose();
  };

  const handleAddConnection = () => {
    if (!card || !selectedObject) return;

    // Perspective: we are adding connection FROM card.id TO selectedObject
    // So 'isWeSource' is effectively true for the new connection creation logic
    const direction = mapToConnectionDirection(
      selectedPerspectiveDirection,
      true,
    );

    const result = addConnection(
      card.id,
      selectedObject,
      direction,
      undefined,
      undefined,
      connectionDescription.trim() || undefined,
    );

    if (result.success) {
      setSelectedObject("");
      setObjectSearch("");
      setConnectionDescription("");
      setSelectedPerspectiveDirection("OUTGOING");
    } else {
      setError(result.error);
    }
  };

  const handleUpdateConnection = (
    conn: Connection,
    updates: Partial<{
      perspectiveDirection: PerspectiveDirection;
      description: string;
    }>,
  ) => {
    if (!card) return;

    const finalUpdates: Partial<Pick<Connection, "direction" | "description">> =
      {};
    if (updates.description !== undefined) {
      finalUpdates.description = updates.description;
    }
    if (updates.perspectiveDirection !== undefined) {
      const isWeSource = conn.sourceCardId === card.id;
      finalUpdates.direction = mapToConnectionDirection(
        updates.perspectiveDirection,
        isWeSource,
      );
    }

    updateConnection(conn.id, finalUpdates);
  };

  const handleRemoveConnection = (id: string) => {
    if (window.confirm("Are you sure you want to delete this connection?")) {
      removeConnection(id);
    }
  };

  const categoryLabel = CATEGORY_LABELS[selectedCategory];

  const headerIcon = isEditMode
    ? CATEGORY_ICONS[selectedCategory]
    : "add_circle";
  const headerIconColor = isEditMode
    ? CATEGORY_DISPLAY_COLORS[selectedCategory].icon
    : "text-primary";
  const headerTitle = isEditMode ? "Edit Item" : "New Item";
  const submitButtonText = isEditMode
    ? "Save Changes"
    : `Create ${categoryLabel}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-[2px] p-4">
      <div className="bg-white dark:bg-background-dark w-full max-w-[1000px] max-h-[90vh] rounded-xl shadow-2xl flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-gray-100 dark:border-gray-800 px-8 py-4 shrink-0">
          <div className="flex items-center gap-3">
            <span
              className={`material-icons ${headerIconColor} ${isEditMode ? "material-symbols-outlined" : ""}`}
            >
              {headerIcon}
            </span>
            <h2 className="text-[#111318] dark:text-white text-xl font-bold leading-tight tracking-[-0.015em]">
              {headerTitle}
            </h2>
          </div>
          <button
            onClick={handleCancel}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
          >
            <span className="material-icons">close</span>
          </button>
        </div>

        {/* Modal Content - Single Column Layout */}
        <div className="flex-1 overflow-y-auto custom-scrollbar bg-white dark:bg-background-dark">
          <div className="p-8 space-y-12">
            {/* 1. General Details Section */}
            <section className="max-w-4xl mx-auto">
              {error && (
                <div className="mb-6 rounded-lg border border-red-200 bg-red-50 p-4 text-red-600 dark:border-red-900 dark:bg-red-950/20">
                  {error}
                </div>
              )}

              <form className="space-y-6">
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-[#111318] dark:text-white">
                    Object Name *
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={`e.g. New ${categoryLabel}`}
                    className="w-full h-11 px-4 border border-gray-200 dark:border-gray-700 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary bg-white dark:bg-background-dark outline-none transition-all"
                    autoFocus
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-semibold text-[#111318] dark:text-white">
                    Description
                  </label>
                  <textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Describe the purpose of this object..."
                    rows={3}
                    className="w-full px-4 py-3 border border-gray-200 dark:border-gray-700 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary bg-white dark:bg-background-dark outline-none transition-all resize-none"
                  />
                </div>
              </form>
            </section>

            {/* 2. Connections Section */}
            {isEditMode && (
              <section className="max-w-4xl mx-auto">
                <header className="mb-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-[#111318] dark:text-white tracking-tight text-xl font-bold leading-tight">
                        Connections
                      </h3>
                    </div>
                  </div>
                </header>

                <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-lg overflow-hidden">
                  {/* Table Header */}
                  <div className="connection-table-grid bg-gray-50 dark:bg-gray-800/50 border-b border-gray-200 dark:border-gray-800 px-4 py-2.5">
                    <div className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                      Direction
                    </div>
                    <div className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                      Relationship
                    </div>
                    <div className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                      Context/Description
                    </div>
                    <div className="text-[11px] font-bold text-gray-500 uppercase tracking-wider text-right"></div>
                  </div>

                  {/* Table Content */}
                  <div className="flex flex-col max-h-[320px]">
                    {/* Existing Relationships - Scrollable */}
                    <div className="divide-y divide-gray-100 dark:divide-gray-800 flex-1 overflow-y-auto min-h-0">
                      {existingConnections.map((conn) => {
                        const otherCardId =
                          conn.sourceCardId === card.id
                            ? conn.targetCardId
                            : conn.sourceCardId;
                        const otherCard = allCardsMap.get(otherCardId);
                        if (!otherCard) return null;

                        const perspectiveDir = getPerspectiveDirection(conn);
                        const visual = PERSPECTIVE_DIRECTIONS.find(
                          (d) => d.value === perspectiveDir,
                        )!;

                        return (
                          <div
                            key={conn.id}
                            className="connection-table-grid px-4 py-3 hover:bg-gray-50/50 dark:hover:bg-gray-800/30 transition-colors"
                          >
                            <div className="flex items-center gap-1.5 relative">
                              <button
                                onClick={() =>
                                  setEditingConnDirId(
                                    editingConnDirId === conn.id ? null : conn.id,
                                  )
                                }
                                className="flex items-center gap-1.5 px-2 py-1 rounded hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                              >
                                <span
                                  className={`material-icons ${visual.color} text-sm`}
                                >
                                  {visual.icon}
                                </span>
                                <span className="text-[11px] font-medium text-gray-700 dark:text-gray-300">
                                  {visual.label}
                                </span>
                                <span className="material-icons text-gray-400 text-xs">
                                  expand_more
                                </span>
                              </button>

                              {editingConnDirId === conn.id && (
                                <>
                                  <div className="absolute top-full left-0 mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-xl z-[70] min-w-[140px] py-1">
                                    {PERSPECTIVE_DIRECTIONS.map((opt) => (
                                      <button
                                        key={opt.value}
                                        onClick={() => {
                                          handleUpdateConnection(conn, {
                                            perspectiveDirection:
                                              opt.value as PerspectiveDirection,
                                          });
                                          setEditingConnDirId(null);
                                        }}
                                        className="w-full text-left px-3 py-1.5 hover:bg-primary/5 dark:hover:bg-primary/20 flex items-center gap-2 transition-colors"
                                      >
                                        <span
                                          className={`material-icons ${opt.color} text-sm`}
                                        >
                                          {opt.icon}
                                        </span>
                                        <span className="text-[11px] font-medium text-gray-700 dark:text-gray-300">
                                          {opt.label}
                                        </span>
                                      </button>
                                    ))}
                                  </div>
                                  <div
                                    className="fixed inset-0 z-[65]"
                                    onClick={() => setEditingConnDirId(null)}
                                  />
                                </>
                              )}
                            </div>
                            <div className="min-w-0 pr-4">
                              <p className="text-sm font-semibold text-[#111318] dark:text-white truncate">
                                {otherCard.title}
                              </p>
                              <p className="text-[11px] text-[#616f89] leading-none mt-0.5">
                                {CATEGORY_LABELS[otherCard.category]}
                              </p>
                            </div>
                            <div className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed pr-4">
                              <input
                                type="text"
                                value={conn.description || ""}
                                onChange={(e) =>
                                  handleUpdateConnection(conn, {
                                    description: e.target.value,
                                  })
                                }
                                placeholder="Add context..."
                                className="w-full bg-transparent border-none p-0 focus:ring-0 text-sm"
                              />
                            </div>
                            <div className="text-right">
                              <button
                                onClick={() => handleRemoveConnection(conn.id)}
                                className="text-gray-400 hover:text-red-500 transition-colors"
                              >
                                <span className="material-icons text-lg">
                                  delete
                                </span>
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* New Connection Form Row - Fixed at bottom */}
                    <div className="connection-table-grid px-4 py-3 bg-primary/5 dark:bg-primary/10 border-t border-primary/10 overflow-visible relative flex-shrink-0">
                      <div className="pr-3">
                        <div className="relative">
                          <button
                            ref={directionButtonRef}
                            onClick={() =>
                              setIsDirectionDropdownOpen(
                                !isDirectionDropdownOpen,
                              )
                            }
                            className="w-full h-8 px-2 border border-gray-200 dark:border-gray-700 rounded text-xs bg-white dark:bg-background-dark focus:ring-1 focus:ring-primary flex items-center justify-between gap-2"
                          >
                            <div className="flex items-center gap-1.5 overflow-hidden">
                              <span
                                className={`material-icons ${PERSPECTIVE_DIRECTIONS.find((d) => d.value === selectedPerspectiveDirection)?.color} text-sm`}
                              >
                                {
                                  PERSPECTIVE_DIRECTIONS.find(
                                    (d) =>
                                      d.value === selectedPerspectiveDirection,
                                  )?.icon
                                }
                              </span>
                              <span className="truncate">
                                {
                                  PERSPECTIVE_DIRECTIONS.find(
                                    (d) =>
                                      d.value === selectedPerspectiveDirection,
                                  )?.label
                                }
                              </span>
                            </div>
                            <span className="material-icons text-gray-400 text-sm">
                              expand_more
                            </span>
                          </button>

                          {isDirectionDropdownOpen && directionDropdownPos && createPortal(
                            <>
                              <div
                                className="fixed bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-2xl z-[100] min-w-[140px] py-1"
                                style={{
                                  top: `${directionDropdownPos.top}px`,
                                  left: `${directionDropdownPos.left}px`,
                                  minWidth: `${directionDropdownPos.width}px`,
                                }}
                              >
                                {PERSPECTIVE_DIRECTIONS.map((opt) => (
                                  <button
                                    key={opt.value}
                                    onClick={() => {
                                      setSelectedPerspectiveDirection(
                                        opt.value,
                                      );
                                      setIsDirectionDropdownOpen(false);
                                    }}
                                    className="w-full text-left px-3 py-1.5 hover:bg-primary/5 dark:hover:bg-primary/20 flex items-center gap-2 transition-colors"
                                  >
                                    <span
                                      className={`material-icons ${opt.color} text-sm`}
                                    >
                                      {opt.icon}
                                    </span>
                                    <span className="text-[11px] font-medium text-gray-700 dark:text-gray-300">
                                      {opt.label}
                                    </span>
                                  </button>
                                ))}
                              </div>
                              <div
                                className="fixed inset-0 z-[95]"
                                onClick={() =>
                                  setIsDirectionDropdownOpen(false)
                                }
                              />
                            </>,
                            document.body
                          )}
                        </div>
                      </div>
                      <div className="pr-3 relative">
                        <div className="relative">
                          <input
                            ref={objectInputRef}
                            type="text"
                            value={
                              selectedObject
                                ? allCardsMap.get(selectedObject)?.title
                                : objectSearch
                            }
                            onChange={(e) => {
                              if (selectedObject) setSelectedObject("");
                              setObjectSearch(e.target.value);
                              setIsObjectDropdownOpen(true);
                            }}
                            onFocus={() => setIsObjectDropdownOpen(true)}
                            placeholder="Search objects..."
                            className="w-full h-8 pl-8 pr-2 border border-gray-200 dark:border-gray-700 rounded text-xs bg-white dark:bg-background-dark focus:ring-1 focus:ring-primary outline-none"
                          />
                          <span className="absolute left-2 top-1/2 -translate-y-1/2 material-icons text-gray-400 text-sm pointer-events-none">
                            search
                          </span>
                          {selectedObject && (
                            <button
                              onClick={() => {
                                setSelectedObject("");
                                setObjectSearch("");
                              }}
                              className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                            >
                              <span className="material-icons text-xs">
                                close
                              </span>
                            </button>
                          )}
                        </div>

                        {isObjectDropdownOpen && objectDropdownPos && createPortal(
                          <>
                            <div
                              className="fixed bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-2xl z-[100] max-h-48 overflow-y-auto custom-scrollbar text-left"
                              style={{
                                top: `${objectDropdownPos.top}px`,
                                left: `${objectDropdownPos.left}px`,
                                width: `${objectDropdownPos.width}px`,
                              }}
                            >
                              {filteredObjects.length > 0 ? (
                                filteredObjects.map((obj) => {
                                  const objGroup = obj.groupId
                                    ? allGroupsMap.get(obj.groupId)
                                    : null;
                                  return (
                                    <button
                                      key={obj.id}
                                      onClick={() => {
                                        setSelectedObject(obj.id);
                                        setObjectSearch(obj.title);
                                        setIsObjectDropdownOpen(false);
                                      }}
                                      className="w-full text-left px-3 py-2 hover:bg-primary/5 dark:hover:bg-primary/20 flex items-center gap-3 transition-colors border-b border-gray-50 dark:border-gray-700 last:border-0"
                                    >
                                      <div className="shrink-0 text-gray-400">
                                        <span className="material-icons text-sm">
                                          {CATEGORY_ICONS[obj.category]}
                                        </span>
                                      </div>
                                      <div className="flex-1 min-w-0 flex flex-col">
                                        <div className="flex items-center gap-2">
                                          <span className="text-[11px] font-bold text-gray-900 dark:text-white truncate">
                                            {obj.title}
                                          </span>
                                          <span className="text-[9px] text-gray-400 font-medium uppercase tracking-wider">
                                            • {CATEGORY_LABELS[obj.category]}
                                          </span>
                                        </div>
                                        {objGroup && (
                                          <span className="text-[9px] text-primary/70 font-semibold truncate">
                                            Group: {objGroup.name}
                                          </span>
                                        )}
                                      </div>
                                    </button>
                                  );
                                })
                              ) : (
                                <div className="px-3 py-4 text-[11px] text-gray-500 text-center italic">
                                  No matching objects found
                                </div>
                              )}
                            </div>
                            <div
                              className="fixed inset-0 z-[95] cursor-default"
                              onClick={() => setIsObjectDropdownOpen(false)}
                            />
                          </>,
                          document.body
                        )}
                      </div>
                      <div className="flex gap-2 items-center">
                        <input
                          type="text"
                          value={connectionDescription}
                          onChange={(e) =>
                            setConnectionDescription(e.target.value)
                          }
                          placeholder="Add description..."
                          className="flex-1 h-8 px-2 border border-gray-200 dark:border-gray-700 rounded text-xs bg-white dark:bg-background-dark focus:ring-1 focus:ring-primary outline-none"
                        />
                        <button
                          onClick={handleAddConnection}
                          disabled={!selectedObject}
                          className="h-8 w-8 flex-shrink-0 flex items-center justify-center bg-primary text-white rounded hover:bg-primary/90 shadow-sm transition-all disabled:opacity-50"
                        >
                          <span className="material-icons text-sm">add</span>
                        </button>
                      </div>
                      <div className="text-right"></div>
                    </div>
                  </div>
                </div>
              </section>
            )}
          </div>
        </div>

        {/* Modal Footer */}
        <div className="border-t border-gray-100 dark:border-gray-800 px-8 py-5 flex items-center justify-between bg-gray-50/30 dark:bg-background-dark/30 shrink-0">
          <div className="flex items-center gap-2 text-[#616f89] text-xs"></div>
          <div className="flex items-center gap-4">
            <button
              onClick={handleCancel}
              className="px-6 py-2.5 rounded-lg border border-gray-200 dark:border-gray-700 text-[#111318] dark:text-white font-semibold text-sm hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleSubmit}
              disabled={!title.trim()}
              className="px-6 py-2.5 rounded-lg bg-primary text-white font-semibold text-sm hover:bg-primary/90 transition-all shadow-md shadow-primary/20 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {submitButtonText}
            </button>
          </div>
        </div>
      </div>

      <style>{`
        .connection-table-grid {
          display: grid;
          grid-template-columns: 140px 1fr 250px 40px;
          align-items: center;
        }
      `}</style>
    </div>
  );
}

export default ObjectModal;
