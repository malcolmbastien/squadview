import { useState, useCallback, useRef, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import {
  Category,
  CardType,
  type Card,
  type CardMetadata,
  ConnectionDirection,
  ConnectionType,
  SystemType,
  SystemLifecycle,
  SystemCriticality,
  SystemOwnership,
  TeamType,
  Frequency,
  DemandType,
  type Connection,
} from "@/types";
import { useCardStore, type ConnectionChanges } from "@/stores/cardStore";
import { useGroupStore } from "@/stores/groupStore";
import { useConfirmStore } from "@/stores/confirmStore";
import {
  impactDescription,
  previewCardDeletion,
  previewConnectionDeletion,
} from "@/utils/impactPreview";
import {
  CATEGORY_LABELS,
  CATEGORY_ICONS,
  CATEGORY_DISPLAY_COLORS,
} from "@/constants";import {
  relationshipLabel,
  suggestConnectionType,
} from "@/utils/relationshipSemantics";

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

const inputClass =
  "w-full h-11 px-4 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-background-dark text-sm outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary";
const labelClass = "text-sm font-semibold text-[#111318] dark:text-white";

const CONNECTION_TYPES = Object.values(ConnectionType);

const NAME_LABEL_BY_CATEGORY: Record<Category, string> = {
  [Category.SOURCES_OF_DEMAND]: "Source of Demand Name",
  [Category.TEAMS_UNITS]: "Team/Unit Name",
  [Category.RITUALS_MEETINGS]: "Ritual/Meeting Name",
  [Category.WORK_ITEMS]: "Work Item Type Name",
  [Category.DELIVERY_BOARDS]: "Delivery Board Name",
  [Category.SYSTEMS_PLATFORMS]: "System/Platform Name",
};

const CREATE_LABEL_BY_CATEGORY: Record<Category, string> = {
  [Category.SOURCES_OF_DEMAND]: "Source of Demand",
  [Category.TEAMS_UNITS]: "Team/Unit",
  [Category.RITUALS_MEETINGS]: "Ritual/Meeting",
  [Category.WORK_ITEMS]: "Work Item",
  [Category.DELIVERY_BOARDS]: "Delivery Board",
  [Category.SYSTEMS_PLATFORMS]: "System/Platform",
};

/** A connection row inside the modal; new rows are only written on save. */
interface DraftConnection extends Connection {
  pendingCreate?: boolean;
}

function ConnectionTypeSelect({
  type,
  onTypeChange,
}: {
  type: ConnectionType;
  onTypeChange: (value: ConnectionType) => void;
}) {
  return (
    <select
      aria-label="Connection type"
      value={type}
      onChange={(e) => onTypeChange(e.target.value as ConnectionType)}
      className="h-8 rounded border border-gray-200 bg-white px-1 text-[11px] dark:border-gray-700 dark:bg-background-dark"
    >
      {CONNECTION_TYPES.map((value) => (
        <option key={value} value={value}>
          {value.replace(/_/g, " ")}
        </option>
      ))}
    </select>
  );
}

/** Keeps a connection description local while typing; commits on blur. */
function ConnectionDescriptionInput({
  description,
  onCommit,
}: {
  description: string;
  onCommit: (value: string) => void;
}) {
  // Remounted via `key` when the committed description changes, so no
  // setState-in-effect sync is needed.
  const [value, setValue] = useState(description);

  return (
    <input
      type="text"
      value={value}
      onChange={(e) => setValue(e.target.value)}
      onBlur={() => {
        if (value !== description) onCommit(value);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
      }}
      placeholder="Add context..."
      className="w-full bg-transparent border-none p-0 focus:ring-0 text-sm"
    />
  );
}

export function ObjectModal({
  isOpen,
  onClose,
  groupId,
  initialCategory,
  card,
}: ObjectModalProps) {
  // Narrow selectors: this modal must not re-render on unrelated store traffic.
  const addCard = useCardStore((state) => state.addCard);
  const updateCard = useCardStore((state) => state.updateCard);
  const deleteCard = useCardStore((state) => state.deleteCard);
  const allCardsMap = useCardStore((state) => state.cards);
  const getConnections = useCardStore((state) => state.getConnections);
  const commitConnectionChanges = useCardStore(
    (state) => state.commitConnectionChanges
  );
  const allGroupsMap = useGroupStore((state) => state.groups);
  const isEditMode = !!card;

  const selectedCategory =
    card?.category ?? initialCategory ?? Category.DELIVERY_BOARDS;
  const [title, setTitle] = useState(card?.title ?? "");
  const [description, setDescription] = useState(card?.description ?? "");
  // All type-specific fields live in one metadata object so edits preserve it.
  const [metadata, setMetadata] = useState<CardMetadata>(card?.metadata ?? {});
  const [error, setError] = useState<string | null>(null);

  const setMeta = <K extends keyof CardMetadata>(
    key: K,
    value: CardMetadata[K]
  ) => setMetadata((prev) => ({ ...prev, [key]: value }));

  const parseList = (value: string): string[] =>
    value
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);

  // Connection form state
  const [selectedObject, setSelectedObject] = useState("");
  const [objectSearch, setObjectSearch] = useState("");
  const [isObjectDropdownOpen, setIsObjectDropdownOpen] = useState(false);
  const [isDirectionDropdownOpen, setIsDirectionDropdownOpen] = useState(false);
  const [editingConnDirId, setEditingConnDirId] = useState<string | null>(null);
  const [editingConnDirPos, setEditingConnDirPos] = useState<{
    top: number;
    left: number;
  } | null>(null);
  const [selectedPerspectiveDirection, setSelectedPerspectiveDirection] =
    useState<PerspectiveDirection>("OUTGOING");
  const [connectionDescription, setConnectionDescription] = useState("");
  const [selectedConnectionType, setSelectedConnectionType] =
    useState<ConnectionType>(ConnectionType.INFORMS);

  // Connection edits are staged locally and only written when the user saves.
  const [draftConnections, setDraftConnections] = useState<DraftConnection[]>(
    () => (card ? getConnections(card.id).map((conn) => ({ ...conn })) : [])
  );
  const originalConnectionsRef = useRef<Connection[]>(
    card ? getConnections(card.id).map((conn) => ({ ...conn })) : []
  );

  // Refs for dropdown positioning and modal focus trap
  const modalRef = useRef<HTMLDivElement>(null);
  const directionButtonRef = useRef<HTMLButtonElement>(null);
  const objectInputRef = useRef<HTMLInputElement>(null);
  const [directionDropdownPos, setDirectionDropdownPos] = useState<{ top: number; left: number; width: number } | null>(null);
  const [objectDropdownPos, setObjectDropdownPos] = useState<{ top: number; left: number; width: number } | null>(null);

  // Update dropdown positions when opened
  useEffect(() => {
    if (isDirectionDropdownOpen && directionButtonRef.current) {
      const rect = directionButtonRef.current.getBoundingClientRect();
      // Portal is position: fixed — viewport coordinates, no scroll offset.
      setDirectionDropdownPos({
        top: rect.bottom,
        left: rect.left,
        width: rect.width,
      });
    }
  }, [isDirectionDropdownOpen]);

  useEffect(() => {
    if (isObjectDropdownOpen && objectInputRef.current) {
      const rect = objectInputRef.current.getBoundingClientRect();
      setObjectDropdownPos({
        top: rect.bottom,
        left: rect.left,
        width: rect.width,
      });
    }
  }, [isObjectDropdownOpen]);

  const filteredObjects = useMemo(() => {
    const needle = objectSearch.trim().toLowerCase();
    return Array.from(allCardsMap.values())
      .filter((c) => c.id !== card?.id) // Don't connect to self
      .filter((c) => {
        if (!needle) return true;
        const groupName = c.groupId ? allGroupsMap.get(c.groupId)?.name ?? "" : "";
        return (
          c.title.toLowerCase().includes(needle) ||
          CATEGORY_LABELS[c.category].toLowerCase().includes(needle) ||
          groupName.toLowerCase().includes(needle)
        );
      })
      .sort((a, b) => a.title.localeCompare(b.title));
  }, [allCardsMap, allGroupsMap, card?.id, objectSearch]);

  // Escape closes the dialog; Tab stays inside it.
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
        return;
      }
      if (event.key !== "Tab" || !modalRef.current) return;
      const focusables = Array.from(
        modalRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'
        )
      ).filter((el) => el.offsetParent !== null);
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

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

  // Diff the staged connection rows against what was loaded when the modal
  // opened, so a single Save commits everything (and Cancel commits nothing).
  const originalConnections = originalConnectionsRef.current;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!title.trim()) {
      setError("Object name is required");
      return;
    }

    if (isEditMode && card) {
      const originalById = new Map(
        originalConnections.map((conn) => [conn.id, conn])
      );
      const draftIds = new Set(draftConnections.map((conn) => conn.id));

      const updates: ConnectionChanges["update"] = [];
      draftConnections.forEach((conn) => {
        if (conn.pendingCreate) return;
        const original = originalById.get(conn.id);
        if (!original) return;

        const changed: ConnectionChanges["update"][number]["updates"] = {};
        if (conn.direction !== original.direction) {
          changed.direction = conn.direction;
        }
        if (conn.type !== original.type) changed.type = conn.type;
        if ((conn.description ?? "") !== (original.description ?? "")) {
          changed.description = conn.description;
        }
        if (Object.keys(changed).length > 0) {
          updates.push({ id: conn.id, updates: changed });
        }
      });

      const result = commitConnectionChanges({
        add: draftConnections
          .filter((conn) => conn.pendingCreate)
          .map((conn) => ({
            sourceCardId: conn.sourceCardId,
            targetCardId: conn.targetCardId,
            direction: conn.direction,
            type: conn.type,
            description: conn.description,
          })),
        update: updates,
        remove: originalConnections
          .map((conn) => conn.id)
          .filter((id) => !draftIds.has(id)),
      });
      if (!result.success) {
        setError(result.error);
        return;
      }

      // Update existing card
      updateCard(card.id, {
        title: title.trim(),
        description: description.trim() || undefined,
        category: selectedCategory,
        metadata,
      });
    } else {
      if (!groupId) {
        setError("No group selected. Choose a group before creating an item.");
        return;
      }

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
        case Category.SYSTEMS_PLATFORMS:
          cardType = CardType.SYSTEM;
          break;
        default:
          cardType = CardType.WORK;
      }

      addCard({
        groupId,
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

    const duplicate = draftConnections.some(
      (conn) =>
        (conn.sourceCardId === card.id && conn.targetCardId === selectedObject) ||
        (conn.sourceCardId === selectedObject && conn.targetCardId === card.id)
    );
    if (duplicate) {
      setError("Connection already exists");
      return;
    }

    // Perspective: we are adding connection FROM card.id TO selectedObject
    // So 'isWeSource' is effectively true for the new connection creation logic
    const direction = mapToConnectionDirection(
      selectedPerspectiveDirection,
      true,
    );

    setDraftConnections((prev) => [
      ...prev,
      {
        id: `draft-${crypto.randomUUID()}`,
        sourceCardId: card.id,
        targetCardId: selectedObject,
        direction,
        type: selectedConnectionType,
        description: connectionDescription.trim() || undefined,
        createdAt: new Date(),
        pendingCreate: true,
      },
    ]);

    setError(null);
    setSelectedObject("");
    setObjectSearch("");
    setConnectionDescription("");
    setSelectedPerspectiveDirection("OUTGOING");
  };

  const handleUpdateConnection = (
    conn: DraftConnection,
    updates: Partial<{
      perspectiveDirection: PerspectiveDirection;
      description: string;
      type: ConnectionType;
    }>,
  ) => {
    if (!card) return;

    const finalUpdates: Partial<
      Pick<Connection, "direction" | "description" | "type">
    > = {};
    if (updates.description !== undefined) {
      finalUpdates.description = updates.description;
    }
    if (updates.type !== undefined) finalUpdates.type = updates.type;
    if (updates.perspectiveDirection !== undefined) {
      const isWeSource = conn.sourceCardId === card.id;
      finalUpdates.direction = mapToConnectionDirection(
        updates.perspectiveDirection,
        isWeSource,
      );
    }

    setDraftConnections((prev) =>
      prev.map((existing) =>
        existing.id === conn.id ? { ...existing, ...finalUpdates } : existing
      )
    );
  };

  const handleRemoveConnection = (conn: DraftConnection) => {
    // An unsaved row can simply be dropped; there is nothing to preview.
    if (conn.pendingCreate) {
      setDraftConnections((prev) =>
        prev.filter((existing) => existing.id !== conn.id)
      );
      return;
    }

    const impact = previewConnectionDeletion(conn.id);
    useConfirmStore.getState().open({
      title: "Remove this connection?",
      description:
        "The relationship will be removed from both perspectives when you save. Cancelling the edit keeps it.",
      findings: impact.newFindings,
      criticalityNote: impactDescription(impact),
      confirmLabel: "Remove connection",
      onConfirm: () =>
        setDraftConnections((prev) =>
          prev.filter((existing) => existing.id !== conn.id)
        ),
    });
  };

  const handleDelete = () => {
    if (!card) return;

    const impact = previewCardDeletion(card.id);
    useConfirmStore.getState().open({
      title: `Delete ${card.title}?`,
      description:
        "The item and all its connections will be removed. You can undo this with Ctrl/Cmd+Z.",
      findings: impact.newFindings,
      criticalityNote: impactDescription(impact),
      confirmLabel: "Delete item",
      onConfirm: () => {
        deleteCard(card.id);
        onClose();
      },
    });
  };

  const nameLabel = NAME_LABEL_BY_CATEGORY[selectedCategory] ?? "Object Name";
  const categoryNoun = CREATE_LABEL_BY_CATEGORY[selectedCategory];
  const contextGroupId = card?.groupId ?? groupId;
  const contextGroupName = contextGroupId
    ? allGroupsMap.get(contextGroupId)?.name
    : undefined;

  const headerIcon = isEditMode
    ? CATEGORY_ICONS[selectedCategory]
    : "add_circle";
  const headerIconColor = isEditMode
    ? CATEGORY_DISPLAY_COLORS[selectedCategory].icon
    : "text-primary";
  const headerTitle = isEditMode
    ? `Edit ${categoryNoun}`
    : contextGroupName
      ? `New ${categoryNoun} in ${contextGroupName}`
      : `New ${categoryNoun}`;
  const submitButtonText = isEditMode
    ? "Save Changes"
    : `Create ${categoryNoun}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-[2px] p-4">
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-label={headerTitle}
        className="bg-white dark:bg-background-dark w-full max-w-[1000px] max-h-[90vh] rounded-xl shadow-2xl flex flex-col overflow-hidden"
      >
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

              <form id="object-form" onSubmit={handleSubmit} className="space-y-6">
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-[#111318] dark:text-white">
                    {nameLabel} *
                  </label>
                  <input
                    type="text"
                    aria-label={nameLabel}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={`e.g. New ${categoryNoun}`}
                    className="w-full h-11 px-4 border border-gray-200 dark:border-gray-700 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary bg-white dark:bg-background-dark outline-none transition-all"
                    autoFocus
                  />
                </div>

                {selectedCategory === Category.RITUALS_MEETINGS && (
                  <div className="space-y-2">
                    <label className={labelClass}>Frequency</label>
                    <select
                      aria-label="Frequency"
                      className={inputClass}
                      value={metadata.frequency ?? ""}
                      onChange={(e) =>
                        setMeta(
                          "frequency",
                          (e.target.value || undefined) as Frequency | undefined
                        )
                      }
                    >
                      <option value="">Not specified</option>
                      {Object.values(Frequency).map((value) => (
                        <option key={value} value={value}>
                          {value.replace(/_/g, " ")}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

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

                {/* Type-specific fields: capture how the organization organizes around work */}
                {selectedCategory === Category.TEAMS_UNITS && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className={labelClass}>Members / roles</label>
                      <input
                        aria-label="Members"
                        className={inputClass}
                        placeholder="CEO, CPO, CTO"
                        value={(metadata.members ?? []).join(", ")}
                        onChange={(e) => setMeta("members", parseList(e.target.value))}
                      />
                    </div>
                    <div className="space-y-2">
                      <label className={labelClass}>Team type</label>
                      <select
                        aria-label="Team type"
                        className={inputClass}
                        value={metadata.teamType ?? ""}
                        onChange={(e) =>
                          setMeta(
                            "teamType",
                            (e.target.value || undefined) as TeamType | undefined
                          )
                        }
                      >
                        <option value="">Not specified</option>
                        {Object.values(TeamType).map((value) => (
                          <option key={value} value={value}>
                            {value.replace(/_/g, " ")}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}

                {selectedCategory === Category.RITUALS_MEETINGS && (
                  <div className="space-y-2">
                    <label className={labelClass}>Attendees / roles</label>
                    <input
                      aria-label="Attendees"
                      className={inputClass}
                      placeholder="CEO, Product Lead, Tech Lead"
                      value={(metadata.attendees ?? []).join(", ")}
                      onChange={(e) => setMeta("attendees", parseList(e.target.value))}
                    />
                  </div>
                )}

                {selectedCategory === Category.SOURCES_OF_DEMAND && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className={labelClass}>Demand type</label>
                      <select
                        className={inputClass}
                        value={metadata.demandType ?? ""}
                        onChange={(e) =>
                          setMeta(
                            "demandType",
                            (e.target.value || undefined) as DemandType | undefined
                          )
                        }
                      >
                        <option value="">Not specified</option>
                        {Object.values(DemandType).map((value) => (
                          <option key={value} value={value}>
                            {value}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-2">
                      <label className={labelClass}>Origin group</label>
                      <select
                        className={inputClass}
                        value={metadata.originGroupId ?? ""}
                        onChange={(e) =>
                          setMeta("originGroupId", e.target.value || undefined)
                        }
                      >
                        <option value="">Not specified</option>
                        {Array.from(allGroupsMap.values()).map((group) => (
                          <option key={group.id} value={group.id}>
                            {group.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}

                {selectedCategory === Category.SYSTEMS_PLATFORMS && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <label className={labelClass}>System type</label>
                        <select
                          aria-label="System type"
                          className={inputClass}
                          value={metadata.systemType ?? ""}
                          onChange={(e) =>
                            setMeta(
                              "systemType",
                              (e.target.value || undefined) as
                                | SystemType
                                | undefined
                            )
                          }
                        >
                          <option value="">Not specified</option>
                          {Object.values(SystemType).map((value) => (
                            <option key={value} value={value}>
                              {value.replace(/_/g, " ")}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="space-y-2">
                        <label className={labelClass}>Ownership</label>
                        <select
                          aria-label="System ownership"
                          className={inputClass}
                          value={metadata.ownershipScope ?? ""}
                          onChange={(e) =>
                            setMeta(
                              "ownershipScope",
                              (e.target.value || undefined) as
                                | SystemOwnership
                                | undefined
                            )
                          }
                        >
                          <option value="">Not specified</option>
                          {Object.values(SystemOwnership).map((value) => (
                            <option key={value} value={value}>
                              {value}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="space-y-2">
                        <label className={labelClass}>Lifecycle</label>
                        <select
                          aria-label="System lifecycle"
                          className={inputClass}
                          value={metadata.lifecycle ?? ""}
                          onChange={(e) =>
                            setMeta(
                              "lifecycle",
                              (e.target.value || undefined) as
                                | SystemLifecycle
                                | undefined
                            )
                          }
                        >
                          <option value="">Not specified</option>
                          {Object.values(SystemLifecycle).map((value) => (
                            <option key={value} value={value}>
                              {value}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="space-y-2">
                        <label className={labelClass}>Criticality</label>
                        <select
                          aria-label="System criticality"
                          className={inputClass}
                          value={metadata.criticality ?? ""}
                          onChange={(e) =>
                            setMeta(
                              "criticality",
                              (e.target.value || undefined) as
                                | SystemCriticality
                                | undefined
                            )
                          }
                        >
                          <option value="">Not specified</option>
                          {Object.values(SystemCriticality).map((value) => (
                            <option key={value} value={value}>
                              {value}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <label className={labelClass}>Vendor</label>
                      <input
                        aria-label="Vendor"
                        className={inputClass}
                        placeholder="Internal or external vendor"
                        value={metadata.vendor ?? ""}
                        onChange={(e) =>
                          setMeta("vendor", e.target.value || undefined)
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <label className={labelClass}>Boundary / interface</label>
                      <textarea
                        aria-label="System boundary"
                        className={`${inputClass} h-auto min-h-20 resize-y py-2`}
                        placeholder="What is inside this system, and how do others interact with it?"
                        value={metadata.systemBoundary ?? ""}
                        onChange={(e) =>
                          setMeta(
                            "systemBoundary",
                            e.target.value || undefined
                          )
                        }
                      />
                    </div>
                  </div>
                )}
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

                {(selectedCategory === Category.SYSTEMS_PLATFORMS ||
                  selectedCategory === Category.TEAMS_UNITS) && (
                  <p className="mb-3 text-xs text-slate-500 dark:text-slate-400">
                    Ownership is an <strong>OWNS</strong> connection between a team and a
                    system. A system should have one accountable owner; other teams can
                    use it with <strong>USES</strong>.
                  </p>
                )}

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
                      {draftConnections.map((conn) => {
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
                                onClick={(e) => {
                                  if (editingConnDirId === conn.id) {
                                    setEditingConnDirId(null);
                                    return;
                                  }
                                  const rect = e.currentTarget.getBoundingClientRect();
                                  setEditingConnDirPos({
                                    top: rect.bottom + 4,
                                    left: rect.left,
                                  });
                                  setEditingConnDirId(conn.id);
                                }}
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

                              {editingConnDirId === conn.id &&
                                editingConnDirPos &&
                                createPortal(
                                  <>
                                    <div
                                      style={{
                                        position: "fixed",
                                        top: editingConnDirPos.top,
                                        left: editingConnDirPos.left,
                                        minWidth: 140,
                                      }}
                                      className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-xl z-[70] py-1"
                                    >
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
                                  </>,
                                  document.body
                                )}
                            </div>
                            <div className="min-w-0 pr-4">
                              <p className="text-sm font-semibold text-[#111318] dark:text-white truncate">
                                {otherCard.title}
                              </p>
                              <p className="text-[11px] text-[#616f89] leading-none mt-0.5">
                                {CATEGORY_LABELS[otherCard.category]}
                              </p>
                              <p className="text-[10px] font-semibold text-primary mt-1 capitalize">
                                {relationshipLabel(
                                  conn.type ??
                                    suggestConnectionType(
                                      card.category,
                                      otherCard.category
                                    ) ??
                                    ConnectionType.INFORMS,
                                  conn.sourceCardId === card.id
                                )}
                              </p>
                            </div>
                            <div className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed pr-4">
                              <ConnectionDescriptionInput
                                key={`${conn.id}:${conn.description ?? ""}`}
                                description={conn.description ?? ""}
                                onCommit={(description) =>
                                  handleUpdateConnection(conn, { description })
                                }
                              />
                              <div className="mt-1.5">
                                <ConnectionTypeSelect
                                  type={conn.type ?? ConnectionType.INFORMS}
                                  onTypeChange={(type) =>
                                    handleUpdateConnection(conn, { type })
                                  }
                                />
                              </div>
                            </div>
                            <div className="text-right">
                              <button
                                onClick={() => handleRemoveConnection(conn)}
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
                                        const suggested = suggestConnectionType(
                                          selectedCategory,
                                          obj.category
                                        );
                                        if (suggested) {
                                          setSelectedConnectionType(suggested);
                                        }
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
                      <div className="flex flex-col gap-1">
                        <ConnectionTypeSelect
                          type={selectedConnectionType}
                          onTypeChange={setSelectedConnectionType}
                        />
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
                          aria-label="Add connection"
                          title="Add connection"
                          className="h-8 w-8 flex-shrink-0 flex items-center justify-center bg-primary text-white rounded hover:bg-primary/90 shadow-sm transition-all disabled:opacity-50"
                        >
                          <span className="material-icons text-sm">add</span>
                        </button>
                        </div>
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
          <div className="flex items-center gap-2">
            {isEditMode && card && (
              <button
                type="button"
                onClick={handleDelete}
                className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold text-red-600 transition-colors hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/30"
              >
                <span className="material-icons text-base">delete</span>
                Delete item
              </button>
            )}
          </div>
          <div className="flex items-center gap-4">
            <button
              onClick={handleCancel}
              className="px-6 py-2.5 rounded-lg border border-gray-200 dark:border-gray-700 text-[#111318] dark:text-white font-semibold text-sm hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="object-form"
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
