import { useState } from 'react';
import { useCardStore } from '@/stores/cardStore';
import { CardComponent } from '@/components/Card';
import { DEFAULT_TIERS, CATEGORY_LABELS } from '@/constants';
import { Category, GovernanceTier } from '@/types';
import type { Card } from '@/types';

interface ArchitectViewProps {
  onAddCard?: (tierId: string, category: Category) => void;
  onEditCard?: (card: Card) => void;
}

// Diamond icon component using Tailwind
function DiamondIcon({ tier }: { tier: GovernanceTier }) {
  const tierColorClass = {
    [GovernanceTier.STRATEGIC]: 'bg-tier-strategic',
    [GovernanceTier.PORTFOLIO]: 'bg-tier-portfolio',
    [GovernanceTier.TEAM]: 'bg-tier-team',
  }[tier];

  return (
    <div className={`w-3 h-3 rotate-45 ${tierColorClass} mr-2`} />
  );
}

export function ArchitectView({ onAddCard, onEditCard }: ArchitectViewProps) {
  const [hoveredCell, setHoveredCell] = useState<string | null>(null);
  
  const getCardsByTierAndCategory = useCardStore((state) => state.getCardsByCategory);

  const categories: Category[] = [
    Category.SOURCES_OF_DEMAND,
    Category.TEAMS_UNITS,
    Category.RITUALS_MEETINGS,
    Category.DELIVERY_BOARDS,
  ];

  const handleAddCard = (tierId: string, category: Category) => {
    onAddCard?.(tierId, category);
  };

  const handleCardClick = (card: Card) => {
    onEditCard?.(card);
  };

  return (
    <div className="w-full h-full overflow-auto bg-slate-50 dark:bg-slate-900 p-6">
      {/* Three Tier Sections */}
      <div className="space-y-6">
        {DEFAULT_TIERS.map((tier) => (
          <div key={tier.id} className="bg-slate-200/50 dark:bg-slate-800/50 rounded-xl p-4">
            {/* Tier Header */}
            <div className="flex items-center gap-2 mb-4">
              <DiamondIcon tier={tier.name} />
              <h2 className="text-lg font-semibold text-slate-800 dark:text-slate-200">
                {tier.name.replace('_', ' ')} Tier
              </h2>
            </div>
            
            {/* Category Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {categories.map((category) => {
                const cellKey = `${tier.id}-${category}`;
                const cards = getCardsByTierAndCategory(tier.id, category);
                
                return (
                  <div 
                    key={cellKey} 
                    className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden"
                    onMouseEnter={() => setHoveredCell(cellKey)}
                    onMouseLeave={() => setHoveredCell(null)}
                  >
                    {/* Category Header */}
                    <div className="flex items-center justify-between px-3 py-2 bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700">
                      <span className="tier-label dark:text-slate-300">{CATEGORY_LABELS[category]}</span>
                      <button
                        onClick={() => handleAddCard(tier.id, category)}
                        className="flex items-center justify-center w-6 h-6 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-600 hover:text-slate-700 dark:hover:text-slate-200 transition-all duration-200"
                        title="Add card"
                      >
                        <span className="material-icons text-sm">add</span>
                      </button>
                    </div>
                    
                    {/* Cards Container */}
                    <div className="p-3 min-h-[100px] space-y-2">
                      {cards.map((card) => (
                        <CardComponent
                          key={card.id}
                          card={card}
                          onEdit={handleCardClick}
                          showConnections={false}
                          compact={true}
                        />
                      ))}
                      
                      {/* Empty State / Add Button */}
                      {cards.length === 0 && hoveredCell === cellKey && (
                        <button
                          onClick={() => handleAddCard(tier.id, category)}
                          className="w-full py-4 border-2 border-dashed border-slate-300 dark:border-slate-600 rounded-lg text-slate-400 dark:text-slate-500 hover:border-slate-400 dark:hover:border-slate-500 hover:text-slate-500 dark:hover:text-slate-400 transition-all duration-200 flex items-center justify-center gap-2"
                        >
                          <span className="material-icons text-sm">add</span>
                          <span className="text-sm">Add Card</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default ArchitectView;
