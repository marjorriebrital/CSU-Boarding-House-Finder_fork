import { useEffect, useState } from 'react';
import type { BoardingHouse, FilterState } from '../types';
import {
  formatDistance,
  formatPeso,
  getGoogleMapsDirectionsUrl,
  getHouseIconAsset,
} from '../utils/format';
import { KuyaCeeMascot } from './KuyaCeeMascot';
import { RealCampusMap, type MapLayerMode } from './RealCampusMap';
import { SolarIcon } from './SolarIcon';

interface ExploreWalkViewProps {
  houses: BoardingHouse[];
  allHousesCount: number;
  selectedHouseId: number | null;
  onSelectHouseId: (id: number) => void;
  onOpenDetail: (house: BoardingHouse) => void;
  onOpenFilters: () => void;
  savedIds: number[];
  onToggleSave: (id: number) => void;
  filters: FilterState;
  onUpdateFilters: (next: Partial<FilterState>) => void;
  kuyaOutfit: 'csu-green' | 'golden-sun' | 'midnight-blue' | 'crimson-scholar';
  onVisitHouse: (id: number) => void;
  onContactOwner: (house: BoardingHouse) => void;
}

const KUYA_PROMPTS = [
  'Hi po! How much is a room per month, and any beds open?',
  'Excuse me po! Are solo or shared rooms available for CSU students?',
  'Kumusta! What inclusions come with the monthly rent here?',
  'Hello po! How many minutes is the walk to CSU Main Gate?',
];

export function ExploreWalkView({
  houses,
  allHousesCount,
  selectedHouseId,
  onSelectHouseId,
  onOpenDetail,
  onOpenFilters,
  savedIds,
  onToggleSave,
  filters,
  onUpdateFilters,
  kuyaOutfit,
  onVisitHouse,
  onContactOwner,
}: ExploreWalkViewProps) {
  const [viewMode, setViewMode] = useState<'walk' | 'list'>('walk');
  const [isWalking, setIsWalking] = useState(false);
  const [layerMode, setLayerMode] = useState<MapLayerMode>('google-street');
  const [recenterSignal, setRecenterSignal] = useState(0);

  const currentIdx = Math.max(
    0,
    houses.findIndex((h) => h.id === selectedHouseId)
  );
  const currentHouse = houses[currentIdx] || houses[0] || null;

  useEffect(() => {
    if (currentHouse) {
      onVisitHouse(currentHouse.id);
    }
  }, [currentHouse?.id]);

  const walkToIndex = (nextIdx: number) => {
    if (houses.length === 0) return;
    const wrapped = (nextIdx + houses.length) % houses.length;
    setIsWalking(true);
    onSelectHouseId(houses[wrapped].id);
    window.setTimeout(() => {
      setIsWalking(false);
    }, 850);
  };

  const cycleLayerMode = () => {
    setLayerMode((prev) =>
      prev === 'google-street'
        ? 'google-satellite'
        : prev === 'google-satellite'
          ? 'google-embed'
          : 'google-street'
    );
  };

  const layerLabel =
    layerMode === 'google-street'
      ? 'Google Map'
      : layerMode === 'google-satellite'
        ? 'Satellite'
        : 'Live Google Embed';

  if (viewMode === 'list') {
    const sorted = [...houses].sort((a, b) => {
      if (filters.sortBy === 'cheapest') return a.minPrice - b.minPrice;
      if (filters.sortBy === 'open-rooms') return b.roomsOpen - a.roomsOpen;
      return a.distanceMeters - b.distanceMeters;
    });

    return (
      <div className="min-h-full bg-[#FDFBF3] pb-28 lg:pb-10">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-4">
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setViewMode('walk')}
              className="inline-flex items-center gap-2 text-[14px] font-extrabold text-[#6B7F78] hover:text-[#17302A] cursor-pointer"
            >
              <span className="w-9 h-9 rounded-full bg-white shadow-sm border border-[#E4EBE7] flex items-center justify-center text-[#17302A]">
                <SolarIcon name="alt-arrow-left-bold" size={18} />
              </span>
              Back to Kuya Cee
            </button>

            <button
              type="button"
              onClick={onOpenFilters}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white border border-[#E4EBE7] text-[13px] font-bold text-[#17302A] shadow-sm cursor-pointer hover:border-[#0F7B55]"
            >
              <SolarIcon name="tuning-2-bold" size={16} className="text-[#0F7B55]" />
              Filters
            </button>
          </div>

          <div className="mt-4">
            <h1 className="font-display text-[26px] sm:text-[30px] font-semibold text-[#17302A]">
              {sorted.length} nearby boarding {sorted.length === 1 ? 'house' : 'houses'}
            </h1>
            <p className="text-[13px] font-semibold text-[#6B7F78]">
              {filters.onlyOpen ? 'Open rooms · ' : ''}up to {formatPeso(filters.maxBudget)}/mo · near CSU Ampayon
            </p>
          </div>

          {/* Sort chips matching Figma 04 */}
          <div className="flex flex-wrap gap-2 mt-4">
            {(
              [
                { id: 'near-campus', label: 'Near campus' },
                { id: 'cheapest', label: 'Cheapest' },
                { id: 'open-rooms', label: 'Rooms open' },
              ] as const
            ).map((s) => {
              const active = filters.sortBy === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onUpdateFilters({ sortBy: s.id })}
                  className={`px-4 py-2 rounded-full text-[13px] font-bold border transition cursor-pointer ${
                    active
                      ? 'bg-[#0F7B55] text-white border-[#0F7B55] shadow-sm'
                      : 'bg-white text-[#17302A] border-[#E4EBE7] hover:border-[#0F7B55]/50'
                  }`}
                >
                  {s.label}
                </button>
              );
            })}
          </div>

          {sorted.length === 0 ? (
            <div className="mt-8 bg-white rounded-[24px] p-8 text-center border border-[#E4EBE7]">
              <p className="font-display text-[18px] text-[#17302A]">No boarding houses match these filters</p>
              <p className="text-[13px] text-[#6B7F78] mt-1">Try raising your monthly budget or adjusting distance.</p>
              <button
                type="button"
                onClick={onOpenFilters}
                className="mt-4 px-5 py-2.5 rounded-full bg-[#0F7B55] text-white font-display text-[14px] cursor-pointer"
              >
                Adjust Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 mt-4">
              {sorted.map((house) => {
                const saved = savedIds.includes(house.id);
                return (
                  <div
                    key={house.id}
                    onClick={() => onOpenDetail(house)}
                    className="bg-white rounded-[22px] p-3.5 border border-[#E4EBE7] shadow-[0_4px_14px_rgba(13,51,38,0.06)] hover:shadow-[0_8px_22px_rgba(13,51,38,0.12)] transition cursor-pointer flex items-center gap-3.5"
                  >
                    <div className="w-24 h-24 rounded-[18px] bg-gradient-to-b from-[#CBEAFC] to-[#DDF2E8] shrink-0 overflow-hidden flex items-center justify-center p-2">
                      <img
                        src={house.photos[0] || getHouseIconAsset(house.iconVariant)}
                        alt={house.name}
                        className="w-full h-full object-cover rounded-[12px]"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-display text-[16px] font-semibold text-[#17302A] truncate">
                          {house.name}
                        </h3>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleSave(house.id);
                          }}
                          className={`p-1.5 rounded-full shrink-0 cursor-pointer ${
                            saved ? 'text-[#E5484D] bg-[#FFF1C7]' : 'text-[#6B7F78] hover:bg-[#EFF9F3]'
                          }`}
                          aria-label="Save boarding house"
                        >
                          <SolarIcon name="heart-bold" size={18} />
                        </button>
                      </div>
                      <div className="flex items-center gap-1.5 mt-0.5 text-[12px] font-semibold text-[#6B7F78]">
                        <span className="w-2.5 h-2.5 rounded-full bg-[#0F7B55] inline-block" />
                        <span>
                          {house.isDemo ? 'Demo sample · not verified' : 'CSU accredited'} ·{' '}
                          {formatDistance(house.distanceMeters)}
                        </span>
                      </div>
                      <div className="flex items-baseline gap-1 mt-1">
                        <span className="font-display text-[19px] font-semibold text-[#0F7B55]">
                          {formatPeso(house.minPrice)}
                        </span>
                        <span className="text-[12px] font-bold text-[#6B7F78]">/mo</span>
                      </div>
                      <div className="mt-1.5 flex items-center gap-2">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${
                            house.roomsOpen > 0
                              ? 'bg-[#DDF2E8] text-[#0A5239]'
                              : 'bg-[#ECEFED] text-[#8A9892]'
                          }`}
                        >
                          {house.availabilityLabel}
                        </span>
                        <span className="text-[11px] font-bold text-[#6B7F78]">
                          💬 {house.commentCount || 0}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-full h-[calc(100vh-0px)] lg:h-[calc(100vh-72px)] overflow-hidden bg-[#EAF6EE]">
      {/* Real 3D Tilted Map centered on Caraga State University, Ampayon */}
      <RealCampusMap
        houses={houses}
        selectedHouseId={currentHouse?.id ?? null}
        onSelectHouse={(h) => {
          const idx = houses.findIndex((item) => item.id === h.id);
          if (idx >= 0) walkToIndex(idx);
        }}
        perspective3D={layerMode !== 'google-embed'}
        showHouseIllustrations={true}
        layerMode={layerMode}
        recenterSignal={recenterSignal}
        className="absolute inset-0"
      />

      {/* Top Overlay Header matching Figma 02 */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-[500] px-4 pt-3 sm:pt-4 flex flex-col items-center gap-2.5">
        <div className="w-full max-w-4xl flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onOpenFilters}
            className="pointer-events-auto inline-flex items-center gap-2 bg-white/95 backdrop-blur-md pl-2 pr-3.5 py-1.5 rounded-full shadow-[0_6px_16px_rgba(13,51,38,0.16)] border border-[#E4EBE7] cursor-pointer hover:border-[#0F7B55] transition"
          >
            <span className="w-7 h-7 rounded-full bg-[#FFC531] text-[#17302A] font-display font-bold text-[14px] flex items-center justify-center">
              ₱
            </span>
            <span className="font-extrabold text-[13px] text-[#17302A]">
              Budget ≤ {filters.maxBudget >= 6000 ? '₱6,000+' : formatPeso(filters.maxBudget)}
            </span>
            <SolarIcon name="alt-arrow-down-bold" size={14} className="text-[#6B7F78]" />
          </button>

          <button
            type="button"
            onClick={() => setViewMode('list')}
            className="pointer-events-auto inline-flex items-center gap-1.5 bg-[#0F7B55] hover:bg-[#0c6646] text-white font-display font-semibold text-[13px] px-4 py-2 rounded-full shadow-[0_6px_16px_rgba(13,51,38,0.22)] cursor-pointer transition"
          >
            <SolarIcon name="list-bold" size={16} />
            Skip to list
          </button>
        </div>

        {/* Progress indicator pill */}
        {currentHouse && (
          <div className="pointer-events-auto inline-flex items-center gap-2.5 bg-white/92 backdrop-blur-md px-4 py-1.5 rounded-full shadow-[0_4px_12px_rgba(13,51,38,0.12)] border border-[#E4EBE7]">
            <div className="flex items-center gap-1">
              {houses.slice(0, 6).map((h, i) => (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => walkToIndex(i)}
                  className={`h-1.5 rounded-full transition-all cursor-pointer ${
                    h.id === currentHouse.id ? 'w-4 bg-[#0F7B55]' : 'w-1.5 bg-[#D8E2DD]'
                  }`}
                  aria-label={`Walk to ${h.name}`}
                />
              ))}
            </div>
            <span className="text-[12px] font-extrabold text-[#17302A]">
              House {currentIdx + 1} of {houses.length || allHousesCount} ·{' '}
              {formatDistance(currentHouse.distanceMeters)} to CSU
            </span>
          </div>
        )}
      </div>

      {/* Floating Right Map Controls */}
      <div className="absolute right-3.5 sm:right-6 top-28 z-[500] flex flex-col gap-2.5 items-end">
        <button
          type="button"
          onClick={() => setRecenterSignal((s) => s + 1)}
          title="Recenter on boarding house & CSU"
          className="w-11 h-11 rounded-full bg-white shadow-[0_4px_14px_rgba(13,51,38,0.18)] border border-[#E4EBE7] flex items-center justify-center text-[#17302A] hover:text-[#0F7B55] cursor-pointer"
        >
          <SolarIcon name="target-bold" size={22} />
        </button>
        <button
          type="button"
          onClick={cycleLayerMode}
          title="Switch map layer (Google Map / Satellite / Live Google Embed)"
          className="inline-flex items-center gap-1.5 h-11 px-3 rounded-full bg-white shadow-[0_4px_14px_rgba(13,51,38,0.18)] border border-[#E4EBE7] text-[#17302A] hover:text-[#0F7B55] cursor-pointer"
        >
          <SolarIcon name="layers-bold" size={20} />
          <span className="hidden sm:inline text-[12px] font-extrabold">{layerLabel}</span>
        </button>
      </div>

      {/* Kuya Cee Walking Character Overlay */}
      {layerMode !== 'google-embed' && (
        <div className="pointer-events-none absolute inset-x-0 bottom-[268px] sm:bottom-[280px] lg:bottom-[235px] z-[450] flex flex-col items-center">
          <div className="relative bg-[#FFC531] text-[#17302A] font-extrabold text-[13px] leading-snug px-4 py-2.5 rounded-[18px] shadow-[0_8px_18px_rgba(13,51,38,0.2)] max-w-[235px] text-center mb-1">
            {isWalking
              ? `Walking to ${currentHouse?.name || 'next house'}...`
              : KUYA_PROMPTS[currentIdx % KUYA_PROMPTS.length]}
            <span className="absolute left-1/2 -translate-x-1/2 -bottom-1.5 w-3.5 h-3.5 bg-[#FFC531] rotate-45 rounded-[2px]" />
          </div>
          <KuyaCeeMascot
            mode={isWalking ? 'walk' : 'ask'}
            outfit={kuyaOutfit}
            className="w-[125px] h-[165px] sm:w-[140px] sm:h-[185px]"
          />
        </div>
      )}

      {/* House Answer Card (Peek) matching Figma 02 */}
      <div className="absolute inset-x-0 bottom-[96px] lg:bottom-6 z-[500] px-4 flex justify-center pointer-events-none">
        {currentHouse ? (
          <div className="pointer-events-auto w-full max-w-[440px] lg:max-w-[520px] bg-white rounded-[28px] shadow-[0_10px_28px_rgba(13,51,38,0.22)] border border-[#E4EBE7] px-4 pt-3 pb-3.5">
            {/* Prev / Handle / Next row */}
            <div className="flex items-center justify-between text-[12px] font-extrabold mb-2">
              <button
                type="button"
                onClick={() => walkToIndex(currentIdx - 1)}
                className="text-[#6B7F78] hover:text-[#17302A] px-2 py-0.5 rounded-full hover:bg-[#EFF9F3] cursor-pointer"
              >
                ‹ Prev
              </button>
              <button
                type="button"
                onClick={() => onOpenDetail(currentHouse)}
                className="w-10 h-1 rounded-full bg-[#D8E2DD] cursor-pointer"
                aria-label="Open house details"
              />
              <button
                type="button"
                onClick={() => walkToIndex(currentIdx + 1)}
                className="text-[#0F7B55] hover:text-[#0A5239] px-2 py-0.5 rounded-full hover:bg-[#DDF2E8] cursor-pointer"
              >
                Next ›
              </button>
            </div>

            {/* Summary Row */}
            <div
              onClick={() => onOpenDetail(currentHouse)}
              className="flex items-start justify-between gap-3 cursor-pointer group"
            >
              <div className="min-w-0 flex-1">
                <h2 className="font-display text-[18px] font-semibold text-[#17302A] truncate group-hover:text-[#0F7B55] transition">
                  {currentHouse.name}
                </h2>
                <div className="flex flex-wrap items-center gap-2 mt-1">
                  {currentHouse.isDemo ? (
                    <span className="inline-flex items-center gap-1 bg-[#FFF1C7] text-[#7A4B00] text-[11px] font-extrabold px-2.5 py-0.5 rounded-full">
                      DEMO · NOT VERIFIED
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 bg-[#DDF2E8] text-[#0A5239] text-[11px] font-extrabold px-2.5 py-0.5 rounded-full">
                      <SolarIcon name="check-circle-bold" size={13} className="text-[#0F7B55]" />
                      CSU Accredited
                    </span>
                  )}
                  <span className="text-[12px] font-semibold text-[#6B7F78]">
                    {formatDistance(currentHouse.distanceMeters)} away
                  </span>
                </div>
              </div>

              <div className="text-right shrink-0">
                <div className="flex items-baseline justify-end gap-0.5">
                  <span className="font-display text-[22px] font-semibold text-[#0F7B55]">
                    {formatPeso(currentHouse.minPrice)}
                  </span>
                  <span className="text-[12px] font-bold text-[#6B7F78]">/mo</span>
                </div>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold mt-0.5 ${
                    currentHouse.roomsOpen > 0
                      ? 'bg-[#EFF9F3] text-[#0A5239]'
                      : 'bg-[#ECEFED] text-[#8A9892]'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      currentHouse.roomsOpen > 0 ? 'bg-[#14A074]' : 'bg-[#8A9892]'
                    }`}
                  />
                  {currentHouse.availabilityLabel}
                </span>
              </div>
            </div>

            {/* Actions Row */}
            <div className="flex items-center gap-2 mt-3">
              <button
                type="button"
                onClick={() => onToggleSave(currentHouse.id)}
                className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 transition cursor-pointer ${
                  savedIds.includes(currentHouse.id)
                    ? 'bg-[#FFE4E6] text-[#E5484D]'
                    : 'bg-[#FFF1C7] text-[#E5484D]'
                }`}
                aria-label="Save boarding house"
              >
                <SolarIcon name="heart-bold" size={20} />
              </button>

              <a
                href={getGoogleMapsDirectionsUrl(currentHouse)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center gap-1.5 bg-[#DDF2E8] hover:bg-[#cdebd9] text-[#0A5239] font-display font-semibold text-[14px] px-4 py-3 rounded-full shrink-0 transition"
              >
                <SolarIcon name="routing-2-bold" size={16} />
                Directions
              </a>

              <button
                type="button"
                onClick={() => onOpenDetail(currentHouse)}
                onDoubleClick={() => onContactOwner(currentHouse)}
                className="flex-1 bg-[#0F7B55] hover:bg-[#0c6646] text-white font-display font-semibold text-[15px] py-3 px-4 rounded-full shadow-[0_6px_14px_rgba(13,51,38,0.22)] cursor-pointer transition truncate"
              >
                View Details &amp; Contact
              </button>
            </div>
          </div>
        ) : (
          <div className="pointer-events-auto w-full max-w-[440px] bg-white rounded-[24px] p-5 text-center shadow-xl border border-[#E4EBE7]">
            <p className="font-display text-[16px] text-[#17302A]">No houses match your current filters.</p>
            <button
              type="button"
              onClick={onOpenFilters}
              className="mt-2 px-4 py-2 rounded-full bg-[#0F7B55] text-white text-[13px] font-display cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
