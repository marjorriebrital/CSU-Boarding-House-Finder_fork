import { useState } from 'react';
import type { FilterState, RoomCategory } from '../types';
import { formatPeso } from '../utils/format';
import { KuyaCeeMascot } from './KuyaCeeMascot';
import { SolarIcon } from './SolarIcon';

interface OnboardingFlowProps {
  filters: FilterState;
  onUpdateFilters: (next: Partial<FilterState>) => void;
  onComplete: () => void;
  onOpenOwnerPortal: () => void;
}

export function OnboardingFlow({
  filters,
  onUpdateFilters,
  onComplete,
  onOpenOwnerPortal,
}: OnboardingFlowProps) {
  const [step, setStep] = useState<'meet' | 'budget'>('meet');
  const [budget, setBudget] = useState(filters.maxBudget || 3000);
  const [roomTypes, setRoomTypes] = useState<RoomCategory[]>(filters.roomTypes);
  const [inclusions, setInclusions] = useState<string[]>(filters.inclusions);
  const [nearCampus, setNearCampus] = useState(filters.maxDistanceMeters <= 800);
  const [girlsOnly, setGirlsOnly] = useState(filters.houseType === 'Girls only');

  const toggleRoomType = (rt: RoomCategory) => {
    setRoomTypes((prev) => (prev.includes(rt) ? prev.filter((x) => x !== rt) : [...prev, rt]));
  };

  const toggleInclusion = (inc: string) => {
    setInclusions((prev) => (prev.includes(inc) ? prev.filter((x) => x !== inc) : [...prev, inc]));
  };

  const handleFinish = () => {
    onUpdateFilters({
      maxBudget: budget,
      roomTypes,
      inclusions,
      maxDistanceMeters: nearCampus ? 800 : 2500,
      houseType: girlsOnly ? 'Girls only' : 'Any',
    });
    onComplete();
  };

  if (step === 'meet') {
    return (
      <div className="min-h-screen w-full bg-gradient-to-b from-[#14A074] to-[#0A5239] flex items-center justify-center p-0 sm:p-6">
        <div className="relative w-full max-w-[430px] min-h-screen sm:min-h-[780px] sm:rounded-[36px] bg-gradient-to-b from-[#14A074] to-[#0A5239] sm:shadow-2xl overflow-hidden flex flex-col justify-between px-6 py-8 text-white">
          {/* Sun glow backdrop */}
          <img
            src="/assets/figma/sun-glow.svg"
            alt=""
            className="pointer-events-none absolute -left-4 top-20 w-[420px] max-w-none opacity-95"
          />

          {/* Top Wordmark */}
          <div className="relative z-10 flex items-center justify-center gap-2.5 pt-2">
            <div className="w-8 h-8 rounded-[10px] bg-[#FFC531] flex items-center justify-center p-1 shadow-md">
              <img src="/assets/figma/logo-house.svg" alt="" className="w-full h-full object-contain" />
            </div>
            <span className="font-display text-[17px] font-semibold tracking-tight text-white">
              CSU Boarding House Finder
            </span>
          </div>

          {/* Kuya Cee + Speech Bubble + Houses */}
          <div className="relative z-10 flex flex-col items-center my-4">
            <div className="relative flex items-center justify-center w-full h-[310px]">
              <img
                src="/assets/figma/house-2.svg"
                alt=""
                className="absolute left-0 bottom-6 w-24 h-24 object-contain drop-shadow-lg animate-float-slow"
              />
              <img
                src="/assets/figma/house-4.svg"
                alt=""
                className="absolute right-0 bottom-16 w-22 h-22 object-contain drop-shadow-lg animate-float-slow"
              />

              <div className="relative flex flex-col items-center">
                <div className="relative z-20 -mb-4 ml-20 bg-[#FFC531] text-[#17302A] font-extrabold text-[14px] px-4 py-2 rounded-[18px] shadow-md whitespace-nowrap">
                  Kumusta! Ako si Kuya Cee.
                  <span className="absolute left-5 -bottom-1.5 w-3.5 h-3.5 bg-[#FFC531] rotate-45 rounded-[2px]" />
                </div>
                <KuyaCeeMascot mode="onboarding" className="w-[225px] h-[290px]" />
              </div>
            </div>

            <h1 className="font-display text-[30px] leading-[1.18] font-semibold text-center mt-2 max-w-[330px]">
              Find your home near CSU, one stroll at a time.
            </h1>
            <p className="mt-3 text-[15px] leading-[1.45] font-semibold text-white/90 text-center max-w-[330px]">
              I walk you past every CSU-accredited boarding house around Ampayon. See prices, open rooms and real maps, then call the owner.
            </p>
          </div>

          {/* Bottom Actions */}
          <div className="relative z-10 flex flex-col items-center gap-4 pb-2">
            <button
              type="button"
              onClick={() => setStep('budget')}
              className="w-full bg-[#FFC531] hover:bg-[#ffcf4f] active:scale-[0.99] transition text-[#17302A] font-display font-semibold text-[17px] py-4 px-6 rounded-full shadow-[0_8px_20px_rgba(10,52,38,0.3)] cursor-pointer"
            >
              Let&apos;s start walking
            </button>
            <button
              type="button"
              onClick={onOpenOwnerPortal}
              className="text-white font-extrabold text-[14px] underline underline-offset-4 hover:text-[#FFC531] transition cursor-pointer flex items-center gap-1.5"
            >
              <SolarIcon name="buildings-2-bold" size={16} />
              I own a boarding house
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full bg-[#FDFBF3] flex items-center justify-center p-0 sm:p-6">
      <div className="w-full max-w-[430px] min-h-screen sm:min-h-[780px] sm:rounded-[36px] bg-[#FDFBF3] sm:shadow-xl sm:border sm:border-[#E4EBE7] flex flex-col justify-between px-6 py-7">
        <div>
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setStep('meet')}
              className="inline-flex items-center gap-1 text-[13px] font-extrabold text-[#6B7F78] hover:text-[#17302A] cursor-pointer"
            >
              <SolarIcon name="alt-arrow-left-bold" size={16} />
              Back
            </button>
            <span className="text-[12px] font-extrabold text-[#6B7F78]">Step 2 of 2</span>
          </div>

          {/* Kuya Cee asking budget */}
          <div className="flex items-center gap-3 mt-4">
            <KuyaCeeMascot mode="ask" className="w-[105px] h-[140px] shrink-0" />
            <div className="relative bg-[#FFC531] text-[#17302A] font-extrabold text-[15px] leading-snug px-4 py-3 rounded-[20px] shadow-sm">
              What&apos;s your budget per month?
              <span className="absolute -left-1.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 bg-[#FFC531] rotate-45 rounded-[2px]" />
            </div>
          </div>

          {/* Budget Card */}
          <div className="mt-3 bg-white rounded-[24px] p-5 text-center shadow-[0_6px_20px_rgba(13,51,38,0.08)] border border-[#E4EBE7]">
            <p className="text-[12px] font-extrabold text-[#6B7F78] uppercase tracking-wide">My budget</p>
            <p className="font-display text-[40px] font-semibold text-[#0F7B55] leading-tight mt-0.5">
              {budget >= 6000 ? '₱6,000+' : formatPeso(budget)}
            </p>
            <p className="text-[13px] font-semibold text-[#6B7F78]">per month</p>
          </div>

          {/* Slider */}
          <div className="mt-5">
            <input
              type="range"
              min={1000}
              max={6000}
              step={200}
              value={budget}
              onChange={(e) => setBudget(Number(e.target.value))}
              className="csu-slider w-full"
            />
            <div className="flex justify-between text-[12px] font-bold text-[#6B7F78] mt-2">
              <span>₱1,000</span>
              <span>₱6,000+</span>
            </div>
          </div>

          {/* Room type chips */}
          <div className="mt-6">
            <p className="font-display text-[16px] font-semibold text-[#17302A] mb-2.5">Room type</p>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: 'solo', label: 'Solo room' },
                  { id: 'shared', label: 'Shared' },
                  { id: 'bedspace', label: 'Bedspace' },
                ] as const
              ).map((item) => {
                const active = roomTypes.includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => toggleRoomType(item.id)}
                    className={`px-4 py-2 rounded-full text-[13px] font-bold border transition cursor-pointer ${
                      active
                        ? 'bg-[#0F7B55] text-white border-[#0F7B55] shadow-sm'
                        : 'bg-white text-[#17302A] border-[#E4EBE7] hover:border-[#0F7B55]/50'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Must have chips */}
          <div className="mt-5">
            <p className="font-display text-[16px] font-semibold text-[#17302A] mb-2.5">Must have</p>
            <div className="flex flex-wrap gap-2">
              {['Wifi', 'Water incl.', 'Kitchen'].map((inc) => {
                const active = inclusions.includes(inc);
                return (
                  <button
                    key={inc}
                    type="button"
                    onClick={() => toggleInclusion(inc)}
                    className={`px-4 py-2 rounded-full text-[13px] font-bold border transition cursor-pointer ${
                      active
                        ? 'bg-[#0F7B55] text-white border-[#0F7B55] shadow-sm'
                        : 'bg-white text-[#17302A] border-[#E4EBE7] hover:border-[#0F7B55]/50'
                    }`}
                  >
                    {inc}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => setNearCampus((v) => !v)}
                className={`px-4 py-2 rounded-full text-[13px] font-bold border transition cursor-pointer ${
                  nearCampus
                    ? 'bg-[#0F7B55] text-white border-[#0F7B55] shadow-sm'
                    : 'bg-white text-[#17302A] border-[#E4EBE7] hover:border-[#0F7B55]/50'
                }`}
              >
                Near campus
              </button>
              <button
                type="button"
                onClick={() => setGirlsOnly((v) => !v)}
                className={`px-4 py-2 rounded-full text-[13px] font-bold border transition cursor-pointer ${
                  girlsOnly
                    ? 'bg-[#0F7B55] text-white border-[#0F7B55] shadow-sm'
                    : 'bg-white text-[#17302A] border-[#E4EBE7] hover:border-[#0F7B55]/50'
                }`}
              >
                Girls only
              </button>
            </div>
          </div>
        </div>

        {/* CTAs */}
        <div className="mt-7 flex flex-col items-center gap-3">
          <button
            type="button"
            onClick={handleFinish}
            className="w-full bg-[#0F7B55] hover:bg-[#0c6646] active:scale-[0.99] transition text-white font-display font-semibold text-[16px] py-4 px-6 rounded-full shadow-[0_8px_18px_rgba(13,51,38,0.25)] cursor-pointer"
          >
            Start walking
          </button>
          <button
            type="button"
            onClick={onComplete}
            className="text-[14px] font-extrabold text-[#6B7F78] hover:text-[#17302A] cursor-pointer py-1"
          >
            Skip for now
          </button>
        </div>
      </div>
    </div>
  );
}
