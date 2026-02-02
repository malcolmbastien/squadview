/**
 * CardDrawer Component
 * Slide-in drawer for card configuration and connection management
 * Based on OrgFlow Modeler reference design
 */

import { useState, useEffect, useCallback, useMemo } from "react";
import { useCardStore } from "@/stores/cardStore";
import { useGroupStore } from "@/stores/groupStore";
import {
  FREQUENCY_LABELS,
  TEAM_TYPE_LABELS,
  DEMAND_TYPE_LABELS,
} from "@/constants";
import {
  CardType,
  Frequency,
  TeamType,
  DemandType,
  Category,
  ConnectionDirection,
} from "@/types";
import type { Card, Connection } from "@/types";

interface CardDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  card: Card | null;
  creationContext?: { groupId: string; category: Category } | null;
}

interface FormState {
  title: string;
  description: string;
  frequency: Frequency | "";
  attendees: string[];
  attendeeInput: string;
  teamType: TeamType | "";
  members: string[];
  memberInput: string;
  demandType: DemandType | "";
}

type LinkTab = "TEAMS" | "RITUALS" | "SOURCES" | "WORK" | "BOARDS";

const initialFormState: FormState = {
  title: "",
  description: "",
  frequency: "",
  attendees: [],
  attendeeInput: "",
  teamType: "",
  members: [],
  memberInput: "",
  demandType: "",
};

// Get group color from groupId using the group store
function getGroupColor(groupId: string): string {
  const group = useGroupStore.getState().groups.get(groupId);
  return group?.color || "#999";
}

// Get group name from groupId using the group store
function getGroupName(groupId: string): string {
  const group = useGroupStore.getState().groups.get(groupId);
  return group?.name || "Unknown Group";
}

// Get card type from category tab
function getCardTypeFromTab(tab: LinkTab): CardType {
  switch (tab) {
    case "TEAMS":
      return CardType.TEAM;
    case "RITUALS":
      return CardType.RITUAL;
    case "SOURCES":
      return CardType.DEMAND;
    case "WORK":
      return CardType.WORK_ITEM;
    case "BOARDS":
      return CardType.WORK;
    default:
      return CardType.TEAM;
  }
}

// Active Link Item Component
function ActiveLinkItem({
  cardId,
  connection,
  targetCard,
  onRemove,
  onUpdate,
}: {
  cardId: string;
  connection: Connection;
  targetCard: Card | undefined;
  onRemove: (connectionId: string) => void;
  onUpdate: (connectionId: string, updates: Partial<Connection>) => void;
}) {
  if (!targetCard) return null;

  const groupColor = getGroupColor(targetCard.groupId);
  const groupName = getGroupName(targetCard.groupId);

  // Determine direction from the perspective of current card (cardId)
  const isSource = connection.sourceCardId === cardId;
  const currentDirection = connection.direction;

  const getDirectionIcon = () => {
    switch (currentDirection) {
      case "BIDIRECTIONAL":
        return "swap_horiz";
      case "NEUTRAL":
        return "remove";
      case "SOURCE_TO_TARGET":
        return isSource ? "east" : "west";
      case "TARGET_TO_SOURCE":
        return isSource ? "west" : "east";
      default:
        return "remove";
    }
  };

  const cycleDirection = () => {
    const directions: ConnectionDirection[] = [
      "SOURCE_TO_TARGET",
      "TARGET_TO_SOURCE",
      "BIDIRECTIONAL",
      "NEUTRAL",
    ];
    const currentIndex = directions.indexOf(currentDirection);
    const nextDirection = directions[(currentIndex + 1) % directions.length];
    onUpdate(connection.id, { direction: nextDirection });
  };

  return (
    <div className="group flex flex-col gap-1.5 p-3 bg-slate-50 dark:bg-slate-800/50 rounded-lg mb-2 border border-slate-100 dark:border-slate-700/50 transition-all hover:bg-slate-100 dark:hover:bg-slate-800">
      <div className="flex items-center justify-between gap-3">
        <div className="flex-1 min-w-0">
          <input
            type="text"
            value={connection.description || ""}
            onChange={(e) =>
              onUpdate(connection.id, { description: e.target.value })
            }
            placeholder="Define relationship..."
            className="w-full bg-transparent border-none p-0 text-sm font-medium text-slate-500 dark:text-slate-400 placeholder-slate-300 focus:outline-none focus:ring-0 italic"
          />
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={cycleDirection}
            className="p-1 rounded bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 text-slate-500 hover:text-primary transition-colors flex items-center"
            title="Change direction"
          >
            <span className="material-icons text-sm">{getDirectionIcon()}</span>
          </button>

          <button
            onClick={() => onRemove(connection.id)}
            className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-red-500 dark:text-slate-500 dark:hover:text-red-400 transition-all p-1"
            title="Remove connection"
          >
            <span className="material-icons text-lg">close</span>
          </button>
        </div>
      </div>

      <div className="flex items-center gap-2.5">
        <span className="material-icons text-[14px] text-slate-400">
          subdirectory_arrow_right
        </span>
        <div
          className="w-2 h-2 rounded-full flex-shrink-0"
          style={{ background: groupColor }}
        />
        <div className="flex-1 min-w-0">
          <div className="text-xs font-black text-slate-900 dark:text-slate-100 uppercase tracking-tight truncate">
            {targetCard.title}
          </div>
          <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400 truncate">
            {groupName}
          </div>
        </div>
      </div>
    </div>
  );
}

// Available Card Item Component
function AvailableCardItem({
  card,
  onLink,
}: {
  card: Card;
  onLink: (cardId: string) => void;
}) {
  const groupColor = getGroupColor(card.groupId);
  const groupName = getGroupName(card.groupId);

  return (
    <div className="flex items-center gap-3 p-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg mb-2 shadow-sm transition-shadow hover:shadow">
      <div
        className="w-2.5 h-2.5 rounded-full flex-shrink-0"
        style={{ background: groupColor }}
      />
      <div className="flex-1 min-w-0">
        <div className="text-xs font-bold text-slate-900 dark:text-slate-100 uppercase tracking-tight truncate">
          {card.title}
        </div>
        <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400 mt-0.5">
          {groupName}
        </div>
      </div>
      <button
        onClick={() => onLink(card.id)}
        className="px-3 py-1.5 bg-primary hover:bg-blue-600 text-white text-[10px] font-bold uppercase rounded transition-colors"
      >
        LINK
      </button>
    </div>
  );
}

// Chip Input Component
function ChipInput({
  chips,
  inputValue,
  onInputChange,
  onAdd,
  onRemove,
  placeholder,
}: {
  chips: string[];
  inputValue: string;
  onInputChange: (value: string) => void;
  onAdd: () => void;
  onRemove: (chip: string) => void;
  placeholder: string;
}) {
  return (
    <div>
      <div className="flex gap-2 mb-3">
        <input
          type="text"
          value={inputValue}
          onChange={(e) => onInputChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              onAdd();
            }
          }}
          placeholder={placeholder}
          className="flex-1 px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-primary"
        />
        <button
          type="button"
          onClick={onAdd}
          className="px-3 py-2 bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 text-slate-600 dark:text-slate-200 text-sm font-semibold rounded-md hover:bg-slate-50 dark:hover:bg-slate-600 transition-colors"
        >
          Add
        </button>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {chips.map((chip) => (
          <span
            key={chip}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-[10px] font-bold uppercase rounded border border-slate-200/50 dark:border-slate-600/50"
          >
            {chip}
            <button
              type="button"
              onClick={() => onRemove(chip)}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-100 transition-colors"
            >
              <span className="material-icons text-sm">close</span>
            </button>
          </span>
        ))}
      </div>
    </div>
  );
}

// Get default type for category
function getDefaultTypeForCategory(category: Category): CardType {
  switch (category) {
    case "SOURCES_OF_DEMAND":
      return CardType.DEMAND;
    case "TEAMS_UNITS":
      return CardType.TEAM;
    case "RITUALS_MEETINGS":
      return CardType.RITUAL;
    case "WORK_ITEMS":
      return CardType.WORK_ITEM;
    case "DELIVERY_BOARDS":
      return CardType.WORK;
    default:
      return CardType.TEAM;
  }
}

export function CardDrawer({
  isOpen,
  onClose,
  card,
  creationContext,
}: CardDrawerProps) {
  const [formState, setFormState] = useState<FormState>(initialFormState);
  const [activeTab, setActiveTab] = useState<LinkTab>("TEAMS");
  const [isVisible, setIsVisible] = useState(false);

  const updateCard = useCardStore((state) => state.updateCard);
  const addCard = useCardStore((state) => state.addCard);
  const deleteCard = useCardStore((state) => state.deleteCard);
  const getConnections = useCardStore((state) => state.getConnections);
  const removeConnection = useCardStore((state) => state.removeConnection);
  const addConnection = useCardStore((state) => state.addConnection);
  const updateConnection = useCardStore((state) => state.updateConnection);
  const cards = useCardStore((state) => state.cards);
  const connections = useCardStore((state) => state.connections);
  const getCard = useCardStore((state) => state.getCard);

  // Handle animation
  useEffect(() => {
    if (isOpen) {
      setIsVisible(true);
    } else {
      const timer = setTimeout(() => setIsVisible(false), 300);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  // Initialize form when card or creation context changes
  useEffect(() => {
    if (card) {
      const metadata = card.metadata || {};
      setFormState({
        title: card.title,
        description: card.description || "",
        frequency: metadata.frequency || "",
        attendees: metadata.attendees || [],
        attendeeInput: "",
        teamType: metadata.teamType || "",
        members: metadata.members || [],
        memberInput: "",
        demandType: metadata.demandType || "",
      });
    } else if (creationContext) {
      setFormState({
        ...initialFormState,
        title: "",
        description: "",
      });
    }
  }, [card, creationContext]);

  // Get current connections - depends on connections Map to trigger re-renders
  const currentConnections = useMemo(() => {
    if (!card) return [];
    return getConnections(card.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [card, getConnections, connections]);

  // Get available cards for linking (exclude current card and already connected)
  // Depends on connections Map to update when connections change
  const availableCards = useMemo(() => {
    if (!card) return [];
    const connectedIds = new Set(
      currentConnections.map((c) =>
        c.sourceCardId === card.id ? c.targetCardId : c.sourceCardId,
      ),
    );
    const available: Card[] = [];
    cards.forEach((c) => {
      if (
        c.id !== card.id &&
        !connectedIds.has(c.id) &&
        c.type === getCardTypeFromTab(activeTab)
      ) {
        available.push(c);
      }
    });
    return available.sort((a, b) => a.title.localeCompare(b.title));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [card, cards, currentConnections, activeTab, connections]);

  // Handle form changes
  const handleTitleChange = useCallback((value: string) => {
    setFormState((prev) => ({ ...prev, title: value }));
  }, []);

  const handleDescriptionChange = useCallback((value: string) => {
    setFormState((prev) => ({ ...prev, description: value }));
  }, []);

  const handleFrequencyChange = useCallback((value: Frequency | "") => {
    setFormState((prev) => ({ ...prev, frequency: value }));
  }, []);

  const handleTeamTypeChange = useCallback((value: TeamType | "") => {
    setFormState((prev) => ({ ...prev, teamType: value }));
  }, []);

  const handleDemandTypeChange = useCallback((value: DemandType | "") => {
    setFormState((prev) => ({ ...prev, demandType: value }));
  }, []);

  // Chip input handlers
  const handleAddAttendee = useCallback(() => {
    const value = formState.attendeeInput.trim();
    if (value && !formState.attendees.includes(value)) {
      setFormState((prev) => ({
        ...prev,
        attendees: [...prev.attendees, value],
        attendeeInput: "",
      }));
    }
  }, [formState.attendeeInput, formState.attendees]);

  const handleRemoveAttendee = useCallback((attendee: string) => {
    setFormState((prev) => ({
      ...prev,
      attendees: prev.attendees.filter((a) => a !== attendee),
    }));
  }, []);

  const handleAddMember = useCallback(() => {
    const value = formState.memberInput.trim();
    if (value && !formState.members.includes(value)) {
      setFormState((prev) => ({
        ...prev,
        members: [...prev.members, value],
        memberInput: "",
      }));
    }
  }, [formState.memberInput, formState.members]);

  const handleRemoveMember = useCallback((member: string) => {
    setFormState((prev) => ({
      ...prev,
      members: prev.members.filter((m) => m !== member),
    }));
  }, []);

  // Save changes
  const handleSave = useCallback(() => {
    if (!card && !creationContext) return;

    const metadata: Card["metadata"] = {};
    const type = card
      ? card.type
      : creationContext
        ? getDefaultTypeForCategory(creationContext.category)
        : CardType.TEAM;

    switch (type) {
      case CardType.RITUAL:
        if (formState.frequency)
          metadata.frequency = formState.frequency as Frequency;
        if (formState.attendees.length > 0)
          metadata.attendees = formState.attendees;
        break;
      case CardType.TEAM:
        if (formState.teamType)
          metadata.teamType = formState.teamType as TeamType;
        if (formState.members.length > 0) metadata.members = formState.members;
        break;
      case CardType.DEMAND:
        if (formState.demandType)
          metadata.demandType = formState.demandType as DemandType;
        break;
    }

    if (card) {
      updateCard(card.id, {
        title: formState.title,
        description: formState.description || undefined,
        metadata,
      });
    } else if (creationContext) {
      addCard({
        groupId: creationContext.groupId,
        category: creationContext.category,
        type,
        title: formState.title || "New Object",
        description: formState.description || undefined,
        metadata,
      });
    }
  }, [card, creationContext, formState, updateCard, addCard]);

  // Handle remove connection
  const handleRemoveConnection = useCallback(
    (connectionId: string) => {
      removeConnection(connectionId);
    },
    [removeConnection],
  );

  // Handle update connection
  const handleUpdateConnection = useCallback(
    (connectionId: string, updates: Partial<Connection>) => {
      updateConnection(connectionId, updates);
    },
    [updateConnection],
  );

  // Handle link card
  const handleLinkCard = useCallback(
    (targetCardId: string) => {
      if (!card) return;
      addConnection(card.id, targetCardId, "BIDIRECTIONAL");
    },
    [card, addConnection],
  );

  // Handle backdrop click
  const handleBackdropClick = useCallback(
    (e: React.MouseEvent) => {
      if (e.target === e.currentTarget) {
        handleSave();
        onClose();
      }
    },
    [handleSave, onClose],
  );

  // Handle close button
  const handleClose = useCallback(() => {
    handleSave();
    onClose();
  }, [handleSave, onClose]);

  // Handle delete card
  const handleDelete = useCallback(() => {
    if (
      card &&
      window.confirm(
        `Are you sure you want to delete "${card.title}"? This will also remove all connections to this object.`,
      )
    ) {
      deleteCard(card.id);
      onClose();
    }
  }, [card, deleteCard, onClose]);

  if (!isVisible || (!card && !creationContext)) return null;

  const isEditMode = !!card;
  const currentType = card
    ? card.type
    : creationContext
      ? getDefaultTypeForCategory(creationContext.category)
      : CardType.TEAM;

  // Get type-specific fields based on card type
  const renderTypeSpecificFields = () => {
    switch (currentType) {
      case CardType.RITUAL:
        return (
          <>
            <div className="mb-5">
              <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-2">
                Meeting Frequency
              </label>
              <select
                value={formState.frequency}
                onChange={(e) =>
                  handleFrequencyChange(e.target.value as Frequency | "")
                }
                className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-primary"
              >
                <option value="">Select frequency...</option>
                {Object.entries(FREQUENCY_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div className="mb-5">
              <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-2">
                Participants
              </label>
              <ChipInput
                chips={formState.attendees}
                inputValue={formState.attendeeInput}
                onInputChange={(value) =>
                  setFormState((prev) => ({ ...prev, attendeeInput: value }))
                }
                onAdd={handleAddAttendee}
                onRemove={handleRemoveAttendee}
                placeholder="Add participant role..."
              />
            </div>
          </>
        );
      case CardType.TEAM:
        return (
          <>
            <div className="mb-5">
              <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-2">
                Team Type
              </label>
              <select
                value={formState.teamType}
                onChange={(e) =>
                  handleTeamTypeChange(e.target.value as TeamType | "")
                }
                className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-primary"
              >
                <option value="">Select team type...</option>
                {Object.entries(TEAM_TYPE_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div className="mb-5">
              <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-2">
                Members
              </label>
              <ChipInput
                chips={formState.members}
                inputValue={formState.memberInput}
                onInputChange={(value) =>
                  setFormState((prev) => ({ ...prev, memberInput: value }))
                }
                onAdd={handleAddMember}
                onRemove={handleRemoveMember}
                placeholder="Add member role..."
              />
            </div>
          </>
        );
      case CardType.DEMAND:
        return (
          <div className="mb-5">
            <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-2">
              Demand Type
            </label>
            <select
              value={formState.demandType}
              onChange={(e) =>
                handleDemandTypeChange(e.target.value as DemandType | "")
              }
              className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-primary"
            >
              <option value="">Select demand type...</option>
              {Object.entries(DEMAND_TYPE_LABELS).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <div
      onClick={handleBackdropClick}
      className={`fixed inset-0 z-[1000] ${isOpen ? "" : "pointer-events-none"}`}
    >
      <div
        className={`fixed top-0 right-0 h-screen w-full max-w-[400px] bg-white dark:bg-slate-900 shadow-2xl transition-transform duration-300 ease-out flex flex-col ${isOpen ? "translate-x-0" : "translate-x-full"}`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 sticky top-0 z-10">
          <h2 className="text-[11px] font-black uppercase tracking-[0.15em] text-slate-900 dark:text-white">
            {isEditMode ? "Object Configuration" : `Create New ${currentType}`}
          </h2>
          <div className="flex items-center gap-2">
            {isEditMode && (
              <button
                onClick={handleDelete}
                className="p-1.5 rounded-full hover:bg-red-50 dark:hover:bg-red-900/20 text-slate-400 hover:text-red-500 dark:text-slate-500 dark:hover:text-red-400 transition-all"
                title="Delete object"
              >
                <span className="material-icons text-xl">delete</span>
              </button>
            )}
            <button
              onClick={handleClose}
              className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-200 transition-all"
            >
              <span className="material-icons text-xl">close</span>
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-6 py-6 scrollbar-hide">
          {/* Title / Name */}
          <div className="mb-6">
            <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-2">
              Title / Name
            </label>
            <input
              type="text"
              value={formState.title}
              onChange={(e) => handleTitleChange(e.target.value)}
              className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md text-sm font-bold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>

          {/* Type-specific fields */}
          {renderTypeSpecificFields()}

          {/* Contextual Description */}
          <div className="mb-8">
            <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-2">
              Contextual Description
            </label>
            <textarea
              value={formState.description}
              onChange={(e) => handleDescriptionChange(e.target.value)}
              placeholder="Enter description..."
              rows={3}
              className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-primary resize-none min-h-[100px]"
            />
          </div>

          {/* Active Links Section */}
          {isEditMode && (
            <div className="mb-8">
              <div className="flex items-center gap-2 mb-4">
                <h3 className="text-[11px] font-bold text-slate-900 dark:text-white uppercase tracking-widest">
                  Active Links
                </h3>
                <span className="inline-flex items-center justify-center px-2 py-0.5 bg-slate-100 dark:bg-slate-800 rounded text-[10px] font-bold text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
                  {currentConnections.length}
                </span>
              </div>

              {currentConnections.length === 0 ? (
                <div className="p-4 bg-slate-50 dark:bg-slate-800/30 rounded-lg text-center text-slate-400 dark:text-slate-500 text-xs italic">
                  No active links
                </div>
              ) : (
                <div className="space-y-1">
                  {currentConnections.map((connection) => (
                    <ActiveLinkItem
                      key={connection.id}
                      cardId={card.id}
                      connection={connection}
                      targetCard={getCard(
                        connection.sourceCardId === card.id
                          ? connection.targetCardId
                          : connection.sourceCardId,
                      )}
                      onRemove={handleRemoveConnection}
                      onUpdate={handleUpdateConnection}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Establish New Link Section */}
          {isEditMode && (
            <div className="mb-6">
              <h3 className="text-[11px] font-bold text-slate-900 dark:text-white uppercase tracking-widest mb-4">
                Establish New Link
              </h3>

              {/* Tabs */}
              <div className="flex bg-slate-100 dark:bg-slate-800/50 p-1 rounded-lg mb-5 border border-slate-200/50 dark:border-slate-700/50">
                {(
                  ["TEAMS", "RITUALS", "SOURCES", "WORK", "BOARDS"] as LinkTab[]
                ).map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setActiveTab(tab)}
                    className={`flex-1 py-1.5 text-[9px] font-black uppercase tracking-wider rounded-md transition-all ${
                      activeTab === tab
                        ? "bg-white dark:bg-slate-700 text-primary shadow-sm"
                        : "text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>

              {/* Available Cards List */}
              <div className="max-h-[400px] overflow-y-auto scrollbar-hide">
                {availableCards.length === 0 ? (
                  <div className="p-4 bg-slate-50 dark:bg-slate-800/30 rounded-lg text-center text-slate-400 dark:text-slate-500 text-xs italic">
                    No available {activeTab.toLowerCase()} to link
                  </div>
                ) : (
                  <div className="space-y-2">
                    {availableCards.map((availableCard) => (
                      <AvailableCardItem
                        key={availableCard.id}
                        card={availableCard}
                        onLink={handleLinkCard}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-5 border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 flex justify-end">
          <button
            onClick={handleClose}
            className="px-6 py-2.5 bg-primary hover:bg-blue-600 text-white text-xs font-bold uppercase tracking-widest rounded shadow-lg shadow-blue-500/20 active:scale-95 transition-all"
          >
            {isEditMode ? "Done" : "Create Object"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default CardDrawer;
