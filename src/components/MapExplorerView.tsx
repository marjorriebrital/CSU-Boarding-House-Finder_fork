import { useState } from 'react';
import type { BoardingHouse, FilterState, RoomCategory } from '../types';
import {
  computeHaversineMeters,
  formatDistance,
  formatPeso,
  getHouseIconAsset,
} from '../utils/format';
import { RealCampusMap, type MapLayerMode } from './RealCampusMap';
import { SolarIcon } from './SolarIcon';

interface MapExplorerViewProps {
  houses: BoardingHouse[];
  selectedHouseId: number | null;
  onSelectHouseId: (id: number) => void;
  onOpenDetail: (house: BoardingHouse) => void;
  filters: FilterState;
  onUpdateFilters: (next: Partial<FilterState>) => void;
  onOpenFiltersSheet: () => void;
}

export function MapExplorerView({
  houses,
  selectedHouseId,
  onSelectHouseId,
  onOpenDetail,
  filters,
  onUpdateFilters,
  onOpenFiltersSheet,
}: MapExplorerViewProps) {
  const [layerMode, setLayerMode] = useState<MapLayerMode>('google-street');
  const [recenterSignal, setRecenterSignal] = useState(0);
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locatingMsg, setLocatingMsg] = useState('');

  const selectedHouse = houses.find((h) => h.id === selectedHouseId) || houses[0] || null;

  const handleNearMe = () => {
    onUpdateFilters({ sortBy: 'near-me' });
    if (!navigator.geolocation) {
      setLocatingMsg('GPS unavailable — sorted near campus.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocatingMsg('');
      },
      () => {
        setLocatingMsg('Location permission declined — showing CSU Ampayon.');
      },
      { timeout: 5000 }
    );
  };

  const displayDistance = (house: BoardingHouse) => {
    if (filters.sortBy === 'near-me' && userCoords) {
      return formatDistance(
        computeHaversineMeters(house.lat, house.lng, userCoords.lat, userCoords.lng)
      );
    }
    return formatDistance(house.distanceMeters);
  };

  return (
    <div className="relative w-full h-[calc(100vh-0px)] lg:h-[calc(100vh-72px)] overflow-hidden bg-[#EAF6EE]">
      {/* Real Interactive Google / Street Map */}
      <RealCampusMap
        houses={houses}
        selectedHouseId={selectedHouse?.id ?? null}
        onSelectHouse={(h) => onSelectHouseId(h.id)}
        perspective3D={false}
        showHouseIllustrations={false}
        layerMode={layerMode}
        recenterSignal={recenterSignal}
        userCoords={userCoords}
        className="absolute inset-0"
      />

      {/* Top Search + Quick Filter Chips + Near CSU/Near me Toggle matching Figma 05 */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-[500] px-4 pt-3 sm:pt-4 flex flex-col items-center">
        <div className="w-full max-w-4xl flex flex-col gap-2.5">
          {/* Search bar */}
          <div className="pointer-events-auto flex items-center gap-2 bg-white rounded-full pl-4 pr-1.5 py-1.5 shadow-[0_8px_22px_rgba(13,51,38,0.16)] border border-[#E4EBE7]">
            <SolarIcon name="rounded-magnifer-bold" size={20} className="text-[#6B7F78]" />
            <input
              type="text"
              value={filters.search}
              onChange={(e) => onUpdateFilters({ search: e.target.value })}
              placeholder="Search houses, streets, or landmarks..."
              className="flex-1 bg-transparent text-[14px] font-semibold text-[#17302A] placeholder:text-[#6B7F78] focus:outline-none"
            />
            {filters.search && (
              <button
                type="button"
                onClick={() => onUpdateFilters({ search: '' })}
                className="text-[#6B7F78] hover:text-[#17302A] p-1 cursor-pointer"
              >
                <SolarIcon name="close-circle-bold" size={18} />
              </button>
            )}
            <button
              type="button"
              onClick={onOpenFiltersSheet}
              className="w-10 h-10 rounded-full bg-[#0F7B55] hover:bg-[#0c6646] text-white flex items-center justify-center shrink-0 cursor-pointer transition"
              aria-label="Open filters"
            >
              <SolarIcon name="tuning-2-bold" size={18} />
            </button>
          </div>

          {/* Horizontal Quick Filter Chips */}
          <div className="pointer-events-auto flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
            <button
              type="button"
              onClick={() => onUpdateFilters({ onlyOpen: !filters.onlyOpen })}
              className={`shrink-0 px-3.5 py-1.5 rounded-full text-[12px] font-extrabold border shadow-sm cursor-pointer transition ${
                filters.onlyOpen
                  ? 'bg-[#0F7B55] text-white border-[#0F7B55]'
                  : 'bg-white text-[#17302A] border-[#E4EBE7]'
              }`}
            >
              Open rooms
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdateFilters({ maxBudget: filters.maxBudget <= 3000 ? 6000 : 3000 })
              }
              className={`shrink-0 px-3.5 py-1.5 rounded-full text-[12px] font-extrabold border shadow-sm cursor-pointer transition ${
                filters.maxBudget <= 3000
                  ? 'bg-[#0F7B55] text-white border-[#0F7B55]'
                  : 'bg-white text-[#17302A] border-[#E4EBE7]'
              }`}
            >
              ≤ ₱3,000
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdateFilters({
                  maxDistanceMeters: filters.maxDistanceMeters <= 500 ? 2500 : 500,
                })
              }
              className={`shrink-0 px-3.5 py-1.5 rounded-full text-[12px] font-extrabold border shadow-sm cursor-pointer transition ${
                filters.maxDistanceMeters <= 500
                  ? 'bg-[#0F7B55] text-white border-[#0F7B55]'
                  : 'bg-white text-[#17302A] border-[#E4EBE7]'
              }`}
            >
              ≤ 500 m
            </button>
            <button
              type="button"
              onClick={() => {
                const hasSolo = filters.roomTypes.includes('solo');
                onUpdateFilters({
                  roomTypes: hasSolo
                    ? filters.roomTypes.filter((x) => x !== 'solo')
                    : [...filters.roomTypes, 'solo'],
                });
              }}
              className={`shrink-0 px-3.5 py-1.5 rounded-full text-[12px] font-extrabold border shadow-sm cursor-pointer transition ${
                filters.roomTypes.includes('solo')
                  ? 'bg-[#0F7B55] text-white border-[#0F7B55]'
                  : 'bg-white text-[#17302A] border-[#E4EBE7]'
              }`}
            >
              Solo
            </button>
            <button
              type="button"
              onClick={() => {
                const hasWifi = filters.inclusions.includes('Wifi');
                onUpdateFilters({
                  inclusions: hasWifi
                    ? filters.inclusions.filter((x) => x !== 'Wifi')
                    : [...filters.inclusions, 'Wifi'],
                });
              }}
              className={`shrink-0 px-3.5 py-1.5 rounded-full text-[12px] font-extrabold border shadow-sm cursor-pointer transition ${
                filters.inclusions.includes('Wifi')
                  ? 'bg-[#0F7B55] text-white border-[#0F7B55]'
                  : 'bg-white text-[#17302A] border-[#E4EBE7]'
              }`}
            >
              Wifi
            </button>
          </div>

          {/* Near CSU / Near me Toggle + Map Mode switcher */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="pointer-events-auto inline-flex bg-white/95 rounded-full p-1 shadow-md border border-[#E4EBE7]">
              <button
                type="button"
                onClick={() => onUpdateFilters({ sortBy: 'near-campus' })}
                className={`px-3.5 py-1 rounded-full text-[12px] font-extrabold transition cursor-pointer ${
                  filters.sortBy !== 'near-me'
                    ? 'bg-[#17302A] text-white'
                    : 'text-[#6B7F78] hover:text-[#17302A]'
                }`}
              >
                Near CSU
              </button>
              <button
                type="button"
                onClick={handleNearMe}
                className={`px-3.5 py-1 rounded-full text-[12px] font-extrabold transition cursor-pointer ${
                  filters.sortBy === 'near-me'
                    ? 'bg-[#17302A] text-white'
                    : 'text-[#6B7F78] hover:text-[#17302A]'
                }`}
              >
                Near me
              </button>
            </div>

            <div className="pointer-events-auto inline-flex bg-white/95 rounded-full p-1 shadow-md border border-[#E4EBE7]">
              {(
                [
                  { id: 'google-street', label: 'Google Map' },
                  { id: 'google-satellite', label: 'Satellite' },
                  { id: 'google-embed', label: 'Live Embed' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setLayerMode(m.id)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold transition cursor-pointer ${
                    layerMode === m.id
                      ? 'bg-[#0F7B55] text-white'
                      : 'text-[#6B7F78] hover:text-[#17302A]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {locatingMsg && (
            <div className="pointer-events-auto self-start bg-[#FFF1C7] text-[#17302A] text-[11px] font-extrabold px-3 py-1 rounded-full shadow">
              {locatingMsg}
            </div>
          )}
        </div>
      </div>

      {/* Right recenter button */}
      <button
        type="button"
        onClick={() => setRecenterSignal((s) => s + 1)}
        className="absolute right-4 bottom-64 lg:bottom-44 z-[500] w-11 h-11 rounded-full bg-white shadow-[0_6px_16px_rgba(13,51,38,0.2)] border border-[#E4EBE7] flex items-center justify-center text-[#17302A] hover:text-[#0F7B55] cursor-pointer"
        title="Recenter map"
      >
        <SolarIcon name="target-bold" size={22} />
      </button>

      {/* Bottom Selected House Preview Card matching Figma 05 */}
      {selectedHouse && (
        <div className="pointer-events-none absolute inset-x-0 bottom-[96px] lg:bottom-6 z-[500] px-4 flex justify-center">
          <div
            onClick={() => onOpenDetail(selectedHouse)}
            className="pointer-events-auto w-full max-w-[440px] lg:max-w-[500px] bg-white rounded-[24px] p-3 shadow-[0_10px_28px_rgba(13,51,38,0.22)] border border-[#E4EBE7] flex items-center gap-3 cursor-pointer hover:border-[#0F7B55] transition"
          >
            <div className="w-20 h-20 rounded-[16px] bg-gradient-to-b from-[#CBEAFC] to-[#DDF2E8] shrink-0 overflow-hidden p-1.5 flex items-center justify-center">
              <img
                src={selectedHouse.photos[0] || getHouseIconAsset(selectedHouse.iconVariant)}
                alt={selectedHouse.name}
                className="w-full h-full object-cover rounded-[10px]"
              />
            </div>

            <div className="flex-1 min-w-0">
              <h3 className="font-display text-[17px] font-semibold text-[#17302A] truncate">
                {selectedHouse.name}
              </h3>
              <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[#6B7F78] mt-0.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#0F7B55] inline-block shrink-0" />
                <span className="truncate">
                  {selectedHouse.isDemo ? 'Demo sample · not verified' : 'CSU accredited'} ·{' '}
                  {displayDistance(selectedHouse)}
                </span>
              </div>
              <div className="flex items-center gap-2 mt-1.5">
                <span className="font-display text-[18px] font-semibold text-[#0F7B55]">
                  {formatPeso(selectedHouse.minPrice)}
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${
                    selectedHouse.roomsOpen > 0
                      ? 'bg-[#DDF2E8] text-[#0A5239]'
                      : 'bg-[#ECEFED] text-[#8A9892]'
                  }`}
                >
                  {selectedHouse.availabilityLabel}
                </span>
              </div>
            </div>

            <span className="w-11 h-11 rounded-full bg-[#0F7B55] text-white flex items-center justify-center shrink-0 shadow-md">
              <SolarIcon name="alt-arrow-right-bold" size={20} />
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

interface FiltersSheetModalProps {
  open: boolean;
  onClose: () => void;
  filters: FilterState;
  onUpdateFilters: (next: Partial<FilterState>) => void;
  onReset: () => void;
  resultCount: number;
}

export function FiltersSheetModal({
  open,
  onClose,
  filters,
  onUpdateFilters,
  onReset,
  resultCount,
}: FiltersSheetModalProps) {
  if (!open) return null;

  const toggleRoom = (rt: RoomCategory) => {
    const next = filters.roomTypes.includes(rt)
      ? filters.roomTypes.filter((x) => x !== rt)
      : [...filters.roomTypes, rt];
    onUpdateFilters({ roomTypes: next });
  };

  const toggleInc = (inc: string) => {
    const next = filters.inclusions.includes(inc)
      ? filters.inclusions.filter((x) => x !== inc)
      : [...filters.inclusions, inc];
    onUpdateFilters({ inclusions: next });
  };

  return (
    <div className="fixed inset-0 z-[1000] bg-[#17302A]/45 backdrop-blur-[2px] flex items-end sm:items-center justify-center">
      <div className="w-full max-w-[480px] bg-white rounded-t-[28px] sm:rounded-[28px] p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="w-10 h-1 bg-[#D8E2DD] rounded-full mx-auto mb-3 sm:hidden" />

        <div className="flex items-center justify-between">
          <h2 className="font-display text-[22px] font-semibold text-[#17302A]">Filters</h2>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onReset}
              className="text-[13px] font-extrabold text-[#0F7B55] hover:underline cursor-pointer"
            >
              Reset all
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-[#EFF9F3] text-[#17302A] flex items-center justify-center cursor-pointer"
            >
              <SolarIcon name="close-circle-bold" size={20} />
            </button>
          </div>
        </div>

        {/* Monthly budget */}
        <div className="mt-5">
          <div className="flex items-center justify-between">
            <span className="font-display text-[15px] font-semibold text-[#17302A]">
              Monthly budget (max)
            </span>
            <span className="text-[14px] font-extrabold text-[#0F7B55]">
              {formatPeso(filters.minBudget)} –{' '}
              {filters.maxBudget >= 6000 ? '₱6,000+' : formatPeso(filters.maxBudget)}
            </span>
          </div>
          <input
            type="range"
            min={1000}
            max={6000}
            step={200}
            value={filters.maxBudget}
            onChange={(e) => onUpdateFilters({ maxBudget: Number(e.target.value) })}
            className="csu-slider w-full mt-3"
          />
          <div className="flex justify-between text-[11px] font-bold text-[#6B7F78] mt-1">
            <span>₱1,000</span>
            <span>₱6,000+</span>
          </div>
        </div>

        {/* Distance from CSU */}
        <div className="mt-5">
          <div className="flex items-center justify-between">
            <span className="font-display text-[15px] font-semibold text-[#17302A]">
              Distance from CSU
            </span>
            <span className="text-[14px] font-extrabold text-[#0F7B55]">
              within {formatDistance(filters.maxDistanceMeters)}
            </span>
          </div>
          <input
            type="range"
            min={300}
            max={2500}
            step={100}
            value={filters.maxDistanceMeters}
            onChange={(e) => onUpdateFilters({ maxDistanceMeters: Number(e.target.value) })}
            className="csu-slider w-full mt-3"
          />
          <div className="flex justify-between text-[11px] font-bold text-[#6B7F78] mt-1">
            <span>300 m</span>
            <span>2.5 km</span>
          </div>
        </div>

        {/* Only open rooms toggle */}
        <div className="mt-5 flex items-center justify-between gap-4 py-2 border-y border-[#E4EBE7]">
          <div>
            <p className="font-extrabold text-[14px] text-[#17302A]">
              Only houses with open rooms
            </p>
            <p className="text-[12px] font-semibold text-[#6B7F78]">
              Hide full houses from the walk and map
            </p>
          </div>
          <button
            type="button"
            onClick={() => onUpdateFilters({ onlyOpen: !filters.onlyOpen })}
            className={`w-13 h-7 rounded-full p-1 transition cursor-pointer ${
              filters.onlyOpen ? 'bg-[#0F7B55]' : 'bg-[#D8E2DD]'
            }`}
          >
            <span
              className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                filters.onlyOpen ? 'translate-x-6' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        {/* Room type */}
        <div className="mt-4">
          <p className="font-display text-[15px] font-semibold text-[#17302A] mb-2">Room type</p>
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: 'solo', label: 'Solo' },
                { id: 'shared', label: 'Shared' },
                { id: 'bedspace', label: 'Bedspace' },
              ] as const
            ).map((rt) => {
              const active = filters.roomTypes.includes(rt.id);
              return (
                <button
                  key={rt.id}
                  type="button"
                  onClick={() => toggleRoom(rt.id)}
                  className={`px-4 py-1.5 rounded-full text-[13px] font-bold border transition cursor-pointer ${
                    active
                      ? 'bg-[#0F7B55] text-white border-[#0F7B55]'
                      : 'bg-white text-[#17302A] border-[#E4EBE7]'
                  }`}
                >
                  {rt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Inclusions */}
        <div className="mt-4">
          <p className="font-display text-[15px] font-semibold text-[#17302A] mb-2">Inclusions</p>
          <div className="flex flex-wrap gap-2">
            {['Wifi', 'Water incl.', 'Kitchen', 'Parking', 'CCTV', 'Laundry Area'].map((inc) => {
              const active = filters.inclusions.includes(inc);
              return (
                <button
                  key={inc}
                  type="button"
                  onClick={() => toggleInc(inc)}
                  className={`px-3.5 py-1.5 rounded-full text-[13px] font-bold border transition cursor-pointer ${
                    active
                      ? 'bg-[#0F7B55] text-white border-[#0F7B55]'
                      : 'bg-white text-[#17302A] border-[#E4EBE7]'
                  }`}
                >
                  {inc}
                </button>
              );
            })}
          </div>
        </div>

        {/* House type */}
        <div className="mt-4">
          <p className="font-display text-[15px] font-semibold text-[#17302A] mb-2">House type</p>
          <div className="flex flex-wrap gap-2">
            {(['Any', 'Girls only', 'Boys only'] as const).map((ht) => {
              const active = filters.houseType === ht;
              return (
                <button
                  key={ht}
                  type="button"
                  onClick={() => onUpdateFilters({ houseType: ht })}
                  className={`px-4 py-1.5 rounded-full text-[13px] font-bold border transition cursor-pointer ${
                    active
                      ? 'bg-[#0F7B55] text-white border-[#0F7B55]'
                      : 'bg-white text-[#17302A] border-[#E4EBE7]'
                  }`}
                >
                  {ht}
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-6 w-full bg-[#0F7B55] hover:bg-[#0c6646] text-white font-display font-semibold text-[16px] py-3.5 rounded-full shadow-[0_8px_18px_rgba(13,51,38,0.22)] cursor-pointer transition"
        >
          Show {resultCount} {resultCount === 1 ? 'house' : 'houses'}
        </button>
      </div>
    </div>
  );
}
