import { useState } from 'react';
import type { BoardingHouse } from '../types';
import {
  formatDistance,
  formatPeso,
  getGoogleMapsDirectionsUrl,
  getHouseIconAsset,
} from '../utils/format';
import { SolarIcon } from './SolarIcon';

interface SavedAndCompareViewProps {
  allHouses: BoardingHouse[];
  savedIds: number[];
  compareIds: number[];
  onToggleCompare: (id: number) => void;
  onToggleSave: (id: number) => void;
  onOpenDetail: (house: BoardingHouse) => void;
  onGoExplore: () => void;
}

export function SavedAndCompareView({
  allHouses,
  savedIds,
  compareIds,
  onToggleCompare,
  onToggleSave,
  onOpenDetail,
  onGoExplore,
}: SavedAndCompareViewProps) {
  const [showCompare, setShowCompare] = useState(false);

  const savedHouses = allHouses.filter((h) => savedIds.includes(h.id));
  const selectedCompare = savedHouses.filter((h) => compareIds.includes(h.id)).slice(0, 3);

  if (showCompare && selectedCompare.length >= 2) {
    const cheapestPrice = Math.min(...selectedCompare.map((h) => h.minPrice));
    const closestDist = Math.min(...selectedCompare.map((h) => h.distanceMeters));
    const mostRooms = Math.max(...selectedCompare.map((h) => h.roomsOpen));

    const inclusionChecks = ['Wifi', 'Water incl.', 'Kitchen'];
    const bestHouse =
      selectedCompare.find((h) => h.minPrice === cheapestPrice) || selectedCompare[0];

    return (
      <div className="min-h-full bg-[#FDFBF3] pb-28 lg:pb-10">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-4">
          <div className="flex items-center gap-3 mb-4">
            <button
              type="button"
              onClick={() => setShowCompare(false)}
              className="w-10 h-10 rounded-full bg-white border border-[#E4EBE7] shadow-xs flex items-center justify-center text-[#17302A] cursor-pointer"
            >
              <SolarIcon name="alt-arrow-left-bold" size={20} />
            </button>
            <h1 className="font-display text-[24px] font-semibold text-[#17302A]">
              Compare houses
            </h1>
          </div>

          {/* Comparison Table matching Figma 08 */}
          <div className="bg-white rounded-[26px] border border-[#E4EBE7] shadow-sm overflow-x-auto">
            <table className="w-full min-w-[460px] text-left border-collapse">
              <thead>
                <tr>
                  <th className="p-3 w-28 align-bottom text-[12px] font-extrabold text-[#6B7F78]" />
                  {selectedCompare.map((h) => (
                    <th key={h.id} className="p-3 text-center align-top">
                      <div
                        onClick={() => onOpenDetail(h)}
                        className="cursor-pointer flex flex-col items-center"
                      >
                        <div className="w-16 h-16 rounded-2xl bg-gradient-to-b from-[#CBEAFC] to-[#DDF2E8] p-1.5 overflow-hidden mb-1.5">
                          <img
                            src={h.photos[0] || getHouseIconAsset(h.iconVariant)}
                            alt={h.name}
                            className="w-full h-full object-cover rounded-xl"
                          />
                        </div>
                        <span className="font-display text-[13px] font-semibold text-[#17302A] line-clamp-1">
                          {h.name}
                        </span>
                        {h.distanceMeters === closestDist && (
                          <span className="mt-1 px-2.5 py-0.5 rounded-full bg-[#FFF1C7] text-[#17302A] text-[10px] font-extrabold">
                            Closest
                          </span>
                        )}
                        {h.minPrice === cheapestPrice && h.distanceMeters !== closestDist && (
                          <span className="mt-1 px-2.5 py-0.5 rounded-full bg-[#DDF2E8] text-[#0A5239] text-[10px] font-extrabold">
                            Cheapest
                          </span>
                        )}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="text-[13px] font-bold">
                <tr className="bg-[#F8FAF9]">
                  <td className="p-3 text-[#6B7F78] font-extrabold">Price / mo</td>
                  {selectedCompare.map((h) => (
                    <td
                      key={h.id}
                      className={`p-3 text-center font-display text-[15px] ${
                        h.minPrice === cheapestPrice
                          ? 'bg-[#DDF2E8] text-[#0A5239]'
                          : 'text-[#17302A]'
                      }`}
                    >
                      {formatPeso(h.minPrice)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="p-3 text-[#6B7F78] font-extrabold">Distance</td>
                  {selectedCompare.map((h) => (
                    <td
                      key={h.id}
                      className={`p-3 text-center ${
                        h.distanceMeters === closestDist
                          ? 'bg-[#DDF2E8] text-[#0A5239]'
                          : 'text-[#17302A]'
                      }`}
                    >
                      {formatDistance(h.distanceMeters)}
                    </td>
                  ))}
                </tr>
                <tr className="bg-[#F8FAF9]">
                  <td className="p-3 text-[#6B7F78] font-extrabold">Rooms open</td>
                  {selectedCompare.map((h) => (
                    <td
                      key={h.id}
                      className={`p-3 text-center ${
                        h.roomsOpen === mostRooms && mostRooms > 0
                          ? 'bg-[#DDF2E8] text-[#0A5239]'
                          : 'text-[#17302A]'
                      }`}
                    >
                      {h.roomsOpen}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="p-3 text-[#6B7F78] font-extrabold">Room types</td>
                  {selectedCompare.map((h) => (
                    <td key={h.id} className="p-3 text-center text-[#17302A] text-[12px]">
                      {h.roomTypes.map((r) => r.category).join(', ')}
                    </td>
                  ))}
                </tr>
                {inclusionChecks.map((inc, idx) => (
                  <tr key={inc} className={idx % 2 === 0 ? 'bg-[#F8FAF9]' : ''}>
                    <td className="p-3 text-[#6B7F78] font-extrabold">{inc}</td>
                    {selectedCompare.map((h) => {
                      const has = h.inclusions.some((x) =>
                        x.toLowerCase().includes(inc.replace(' incl.', '').toLowerCase())
                      );
                      return (
                        <td key={h.id} className="p-3 text-center">
                          {has ? (
                            <SolarIcon
                              name="check-circle-bold"
                              size={20}
                              className="text-[#0F7B55]"
                            />
                          ) : (
                            <span className="inline-flex w-5 h-5 rounded-full bg-[#ECEFED] text-[#8A9892] items-center justify-center text-[12px]">
                              –
                            </span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
                <tr>
                  <td className="p-3 text-[#6B7F78] font-extrabold">Curfew</td>
                  {selectedCompare.map((h) => (
                    <td key={h.id} className="p-3 text-center text-[#17302A]">
                      {h.curfew}
                    </td>
                  ))}
                </tr>
                <tr className="bg-[#F8FAF9]">
                  <td className="p-3 text-[#6B7F78] font-extrabold">House type</td>
                  {selectedCompare.map((h) => (
                    <td key={h.id} className="p-3 text-center text-[#17302A]">
                      {h.houseType}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>

          <div className="mt-5 flex items-center gap-3">
            <a
              href={getGoogleMapsDirectionsUrl(bestHouse)}
              target="_blank"
              rel="noreferrer"
              className="px-6 py-3.5 rounded-full bg-[#DDF2E8] text-[#0A5239] font-display font-semibold text-[15px]"
            >
              Directions
            </a>
            <button
              type="button"
              onClick={() => onOpenDetail(bestHouse)}
              className="flex-1 px-6 py-3.5 rounded-full bg-[#0F7B55] text-white font-display font-semibold text-[15px] shadow-md cursor-pointer"
            >
              View {bestHouse.name}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-full bg-[#FDFBF3] pb-28 lg:pb-10">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-5">
        <h1 className="font-display text-[28px] font-semibold text-[#17302A]">Saved houses</h1>
        <p className="text-[13px] font-semibold text-[#6B7F78] mt-0.5">
          {savedHouses.length} saved · pick up to 3 to compare side by side
        </p>

        {savedHouses.length === 0 ? (
          <div className="mt-8 bg-white rounded-[26px] p-8 text-center border border-[#E4EBE7] shadow-xs">
            <SolarIcon name="heart-bold" size={40} className="text-[#FFC531] mx-auto" />
            <h2 className="font-display text-[19px] text-[#17302A] mt-3">
              No saved boarding houses yet
            </h2>
            <p className="text-[13px] font-semibold text-[#6B7F78] mt-1">
              Tap the heart on any boarding house while walking with Kuya Cee to shortlist it.
            </p>
            <button
              type="button"
              onClick={onGoExplore}
              className="mt-4 px-6 py-3 rounded-full bg-[#0F7B55] text-white font-display text-[14px] cursor-pointer"
            >
              Explore Boarding Houses
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 mt-4">
              {savedHouses.map((house) => {
                const checked = compareIds.includes(house.id);
                return (
                  <div
                    key={house.id}
                    className={`bg-white rounded-[22px] p-3.5 border-2 transition flex items-center gap-3 shadow-xs ${
                      checked ? 'border-[#0F7B55]' : 'border-[#E4EBE7]'
                    }`}
                  >
                    <div
                      onClick={() => onOpenDetail(house)}
                      className="w-20 h-20 rounded-[16px] bg-gradient-to-b from-[#CBEAFC] to-[#DDF2E8] shrink-0 overflow-hidden p-1.5 cursor-pointer"
                    >
                      <img
                        src={house.photos[0] || getHouseIconAsset(house.iconVariant)}
                        alt={house.name}
                        className="w-full h-full object-cover rounded-[10px]"
                      />
                    </div>

                    <div onClick={() => onOpenDetail(house)} className="flex-1 min-w-0 cursor-pointer">
                      <h3 className="font-display text-[16px] font-semibold text-[#17302A] truncate">
                        {house.name}
                      </h3>
                      <p className="text-[12px] font-semibold text-[#6B7F78]">
                        {formatDistance(house.distanceMeters)} from CSU
                      </p>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="font-display text-[18px] font-semibold text-[#0F7B55]">
                          {formatPeso(house.minPrice)}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${
                            house.roomsOpen > 0
                              ? 'bg-[#DDF2E8] text-[#0A5239]'
                              : 'bg-[#ECEFED] text-[#8A9892]'
                          }`}
                        >
                          {house.availabilityLabel}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onToggleCompare(house.id)}
                        className="cursor-pointer"
                        aria-label="Select for comparison"
                      >
                        {checked ? (
                          <SolarIcon
                            name="check-circle-bold"
                            size={28}
                            className="text-[#0F7B55]"
                          />
                        ) : (
                          <span className="block w-6 h-6 rounded-full border-2 border-[#D8E2DD] bg-white" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleSave(house.id)}
                        className="text-[11px] font-bold text-[#6B7F78] hover:text-[#E5484D] cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-6 flex justify-center">
              <button
                type="button"
                disabled={selectedCompare.length < 2}
                onClick={() => setShowCompare(true)}
                className="w-full max-w-[380px] bg-[#0F7B55] hover:bg-[#0c6646] disabled:bg-[#CBD5E1] text-white font-display font-semibold text-[16px] py-3.5 px-6 rounded-full shadow-md cursor-pointer transition"
              >
                {selectedCompare.length < 2
                  ? `Select at least 2 to compare (${selectedCompare.length}/3)`
                  : `Compare ${selectedCompare.length} houses`}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
