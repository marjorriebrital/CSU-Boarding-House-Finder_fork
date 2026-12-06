import { useState } from 'react';
import type { BoardingHouse, PortalView, StudentState } from '../types';
import { formatDistance, formatPeso, getHouseIconAsset } from '../utils/format';
import { KuyaCeeMascot } from './KuyaCeeMascot';
import { SolarIcon } from './SolarIcon';

interface ProfileAndQuizViewProps {
  houses: BoardingHouse[];
  student: StudentState;
  onUpdateStudent: (next: Partial<StudentState>) => void;
  onOpenDetail: (house: BoardingHouse) => void;
  onSwitchPortal: (portal: PortalView) => void;
}

export function ProfileAndQuizView({
  houses,
  student,
  onUpdateStudent,
  onOpenDetail,
  onSwitchPortal,
}: ProfileAndQuizViewProps) {
  const [quizOpen, setQuizOpen] = useState(false);
  const [quizStep, setQuizStep] = useState(0);
  const [quizAnswers, setQuizAnswers] = useState<{
    budget: number;
    vibe: 'Quiet' | 'Social' | 'Calm';
    roomType: 'solo' | 'shared' | 'bedspace';
    maxDist: number;
  }>({
    budget: 2500,
    vibe: 'Calm',
    roomType: 'shared',
    maxDist: 600,
  });
  const [quizResults, setQuizResults] = useState<BoardingHouse[] | null>(null);

  const visitedCount = student.visitedHouseIds.length;
  const savedCount = student.savedHouseIds.length;
  const contactedCount = student.contactedHouseIds.length;

  const badges = [
    {
      id: 'first-stroll',
      title: 'Campus Stroller',
      desc: 'Explore 3 boarding houses with Kuya Cee',
      unlocked: visitedCount >= 3,
      icon: 'routing-2-bold',
    },
    {
      id: 'shortlister',
      title: 'Smart Shortlister',
      desc: 'Save 2+ accredited houses to shortlist',
      unlocked: savedCount >= 2,
      icon: 'heart-bold',
    },
    {
      id: 'connector',
      title: 'Direct Connector',
      desc: 'Contact a boarding house owner',
      unlocked: contactedCount >= 1,
      icon: 'phone-calling-bold',
    },
    {
      id: 'quiz-pro',
      title: 'Match Finder',
      desc: 'Complete Kuya Cee’s Find My Match quiz',
      unlocked: student.quizDone,
      icon: 'medal-ribbon-star-bold',
    },
  ];

  const outfits: {
    id: StudentState['kuyaOutfit'];
    label: string;
    swatch: string;
    unlocked: boolean;
    req: string;
  }[] = [
    { id: 'csu-green', label: 'CSU Green', swatch: '#0F7B55', unlocked: true, req: 'Starter' },
    {
      id: 'golden-sun',
      label: 'Ampayon Gold',
      swatch: '#FFC531',
      unlocked: visitedCount >= 2,
      req: 'Visit 2 houses',
    },
    {
      id: 'midnight-blue',
      label: 'Night Owl Blue',
      swatch: '#1D67C2',
      unlocked: savedCount >= 2,
      req: 'Save 2 houses',
    },
    {
      id: 'crimson-scholar',
      label: 'Scholar Red',
      swatch: '#C94132',
      unlocked: student.quizDone || visitedCount >= 5,
      req: 'Finish Quiz',
    },
  ];

  const computeQuizMatches = () => {
    const scored = houses
      .map((h) => {
        let score = 0;
        if (h.minPrice <= quizAnswers.budget) score += 3;
        if (h.vibe === quizAnswers.vibe) score += 3;
        if (h.roomTypes.some((r) => r.category === quizAnswers.roomType && r.openCount > 0))
          score += 3;
        if (h.distanceMeters <= quizAnswers.maxDist) score += 2;
        if (h.roomsOpen > 0) score += 1;
        return { house: h, score };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .map((item) => item.house);

    onUpdateStudent({ quizDone: true });
    setQuizResults(scored);
  };

  if (quizOpen) {
    return (
      <div className="min-h-full bg-[#FDFBF3] pb-28 lg:pb-10">
        <div className="max-w-xl mx-auto px-4 sm:px-6 pt-5">
          {quizResults ? (
            <div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setQuizOpen(false);
                    setQuizResults(null);
                    setQuizStep(0);
                  }}
                  className="w-10 h-10 rounded-full bg-white border border-[#E4EBE7] flex items-center justify-center cursor-pointer"
                >
                  <SolarIcon name="close-circle-bold" size={20} />
                </button>
                <h1 className="font-display text-[24px] font-semibold text-[#17302A]">
                  Kuya Cee&apos;s Top 3 Picks
                </h1>
              </div>

              <div className="flex items-center gap-3 mt-4 bg-[#FFF8E8] rounded-[22px] p-3.5 border border-[#FFC531]/40">
                <KuyaCeeMascot
                  mode="ask"
                  outfit={student.kuyaOutfit}
                  className="w-20 h-24 shrink-0"
                />
                <p className="text-[14px] font-bold text-[#17302A]">
                  These 3 CSU-accredited boarding houses match your budget, vibe, and room style!
                </p>
              </div>

              <div className="space-y-3 mt-4">
                {quizResults.map((h, i) => (
                  <div
                    key={h.id}
                    onClick={() => onOpenDetail(h)}
                    className="bg-white rounded-[22px] p-3.5 border border-[#E4EBE7] shadow-sm flex items-center gap-3 cursor-pointer hover:border-[#0F7B55]"
                  >
                    <div className="w-8 h-8 rounded-full bg-[#FFC531] text-[#17302A] font-display font-bold flex items-center justify-center shrink-0">
                      #{i + 1}
                    </div>
                    <img
                      src={h.photos[0] || getHouseIconAsset(h.iconVariant)}
                      alt={h.name}
                      className="w-16 h-16 rounded-xl object-cover shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <h3 className="font-display text-[16px] font-semibold text-[#17302A] truncate">
                        {h.name}
                      </h3>
                      <p className="text-[12px] font-semibold text-[#6B7F78]">
                        {formatDistance(h.distanceMeters)} · {h.vibe} vibe
                      </p>
                      <p className="font-display text-[16px] text-[#0F7B55]">
                        {formatPeso(h.minPrice)}/mo ·{' '}
                        <span className="text-[12px] font-body font-bold text-[#0A5239]">
                          {h.availabilityLabel}
                        </span>
                      </p>
                    </div>
                    <SolarIcon name="alt-arrow-right-bold" size={20} className="text-[#0F7B55]" />
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div>
              {/* Progress bar matching Figma 09 */}
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setQuizOpen(false)}
                  className="w-10 h-10 rounded-full bg-white border border-[#E4EBE7] flex items-center justify-center cursor-pointer"
                >
                  <SolarIcon name="close-circle-bold" size={20} />
                </button>
                <div className="flex-1 flex gap-1.5">
                  {[0, 1, 2, 3].map((s) => (
                    <div
                      key={s}
                      className={`h-2 flex-1 rounded-full ${
                        s <= quizStep ? 'bg-[#0F7B55]' : 'bg-[#DDF2E8]'
                      }`}
                    />
                  ))}
                </div>
                <span className="text-[12px] font-extrabold text-[#6B7F78]">
                  {quizStep + 1} / 4
                </span>
              </div>

              {/* Kuya Cee question prompt */}
              <div className="flex items-center gap-3 mt-6">
                <KuyaCeeMascot
                  mode="ask"
                  outfit={student.kuyaOutfit}
                  className="w-[100px] h-[135px] shrink-0"
                />
                <div className="relative bg-[#FFC531] text-[#17302A] font-extrabold text-[15px] px-4 py-3 rounded-[20px] shadow-sm">
                  {quizStep === 0 && 'What monthly rent feels comfortable?'}
                  {quizStep === 1 && 'How lively do you like your house?'}
                  {quizStep === 2 && 'What room setup do you prefer?'}
                  {quizStep === 3 && 'How close to CSU Ampayon Gate?'}
                  <span className="absolute -left-1.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 bg-[#FFC531] rotate-45 rounded-[2px]" />
                </div>
              </div>

              {/* Options */}
              <div className="space-y-3 mt-6">
                {quizStep === 0 &&
                  [
                    { val: 1500, title: '₱1,000 – ₱1,500', sub: 'Budget bedspace & dorm' },
                    { val: 2500, title: '₱1,600 – ₱2,500', sub: 'Shared rooms & starter solo' },
                    { val: 4000, title: '₱2,600 – ₱4,000+', sub: 'Private studio or suite w/ CR' },
                  ].map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => setQuizAnswers((p) => ({ ...p, budget: opt.val }))}
                      className={`w-full text-left bg-white rounded-[20px] p-4 border-2 flex items-center justify-between cursor-pointer transition ${
                        quizAnswers.budget === opt.val ? 'border-[#0F7B55]' : 'border-[#E4EBE7]'
                      }`}
                    >
                      <div>
                        <p className="font-display text-[17px] font-semibold text-[#17302A]">
                          {opt.title}
                        </p>
                        <p className="text-[12px] font-semibold text-[#6B7F78]">{opt.sub}</p>
                      </div>
                      {quizAnswers.budget === opt.val ? (
                        <SolarIcon name="check-circle-bold" size={24} className="text-[#0F7B55]" />
                      ) : (
                        <span className="w-6 h-6 rounded-full border-2 border-[#D8E2DD]" />
                      )}
                    </button>
                  ))}

                {quizStep === 1 &&
                  (
                    [
                      {
                        val: 'Quiet',
                        title: 'Quiet & focused',
                        sub: 'Study-first house, early curfew',
                        tint: 'bg-[#DDF2E8]',
                      },
                      {
                        val: 'Social',
                        title: 'Social & lively',
                        sub: 'Common area, kitchen, housemates',
                        tint: 'bg-[#FFF1C7]',
                      },
                      {
                        val: 'Calm',
                        title: 'A bit of both',
                        sub: 'Calm rooms, friendly vibe',
                        tint: 'bg-[#E2ECFF]',
                      },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => setQuizAnswers((p) => ({ ...p, vibe: opt.val }))}
                      className={`w-full text-left bg-white rounded-[20px] p-4 border-2 flex items-center gap-3.5 cursor-pointer transition ${
                        quizAnswers.vibe === opt.val ? 'border-[#0F7B55]' : 'border-[#E4EBE7]'
                      }`}
                    >
                      <span className={`w-11 h-11 rounded-2xl ${opt.tint} shrink-0`} />
                      <div className="flex-1">
                        <p className="font-display text-[17px] font-semibold text-[#17302A]">
                          {opt.title}
                        </p>
                        <p className="text-[12px] font-semibold text-[#6B7F78]">{opt.sub}</p>
                      </div>
                      {quizAnswers.vibe === opt.val ? (
                        <SolarIcon name="check-circle-bold" size={24} className="text-[#0F7B55]" />
                      ) : (
                        <span className="w-6 h-6 rounded-full border-2 border-[#D8E2DD]" />
                      )}
                    </button>
                  ))}

                {quizStep === 2 &&
                  (
                    [
                      { val: 'bedspace', title: 'Bedspace', sub: 'Lowest cost, shared dorm' },
                      { val: 'shared', title: 'Shared (2 pax)', sub: 'Balance of budget & space' },
                      { val: 'solo', title: 'Solo room', sub: 'Private room for deep study' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => setQuizAnswers((p) => ({ ...p, roomType: opt.val }))}
                      className={`w-full text-left bg-white rounded-[20px] p-4 border-2 flex items-center justify-between cursor-pointer transition ${
                        quizAnswers.roomType === opt.val ? 'border-[#0F7B55]' : 'border-[#E4EBE7]'
                      }`}
                    >
                      <div>
                        <p className="font-display text-[17px] font-semibold text-[#17302A]">
                          {opt.title}
                        </p>
                        <p className="text-[12px] font-semibold text-[#6B7F78]">{opt.sub}</p>
                      </div>
                      {quizAnswers.roomType === opt.val ? (
                        <SolarIcon name="check-circle-bold" size={24} className="text-[#0F7B55]" />
                      ) : (
                        <span className="w-6 h-6 rounded-full border-2 border-[#D8E2DD]" />
                      )}
                    </button>
                  ))}

                {quizStep === 3 &&
                  [
                    { val: 350, title: 'Right beside CSU (≤ 350 m)', sub: '3–5 min walk' },
                    { val: 600, title: 'Short walk (≤ 600 m)', sub: 'Around Ampayon Puroks' },
                    { val: 1500, title: 'Anywhere in Ampayon (≤ 1.5 km)', sub: 'More choices' },
                  ].map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => setQuizAnswers((p) => ({ ...p, maxDist: opt.val }))}
                      className={`w-full text-left bg-white rounded-[20px] p-4 border-2 flex items-center justify-between cursor-pointer transition ${
                        quizAnswers.maxDist === opt.val ? 'border-[#0F7B55]' : 'border-[#E4EBE7]'
                      }`}
                    >
                      <div>
                        <p className="font-display text-[17px] font-semibold text-[#17302A]">
                          {opt.title}
                        </p>
                        <p className="text-[12px] font-semibold text-[#6B7F78]">{opt.sub}</p>
                      </div>
                      {quizAnswers.maxDist === opt.val ? (
                        <SolarIcon name="check-circle-bold" size={24} className="text-[#0F7B55]" />
                      ) : (
                        <span className="w-6 h-6 rounded-full border-2 border-[#D8E2DD]" />
                      )}
                    </button>
                  ))}
              </div>

              <div className="mt-7 flex flex-col items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    if (quizStep < 3) setQuizStep((s) => s + 1);
                    else computeQuizMatches();
                  }}
                  className="w-full bg-[#0F7B55] hover:bg-[#0c6646] text-white font-display font-semibold text-[16px] py-4 rounded-full shadow-md cursor-pointer"
                >
                  {quizStep < 3 ? 'Next question' : 'See my 3 matches'}
                </button>
                <button
                  type="button"
                  onClick={() => setQuizOpen(false)}
                  className="text-[14px] font-extrabold text-[#6B7F78] cursor-pointer"
                >
                  Skip quiz
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-full bg-[#FDFBF3] pb-28 lg:pb-10">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-5 space-y-5">
        {/* Student Header + Profile */}
        <div className="bg-gradient-to-br from-[#14A074] to-[#0A5239] rounded-[28px] p-5 text-white shadow-lg flex flex-col sm:flex-row items-center gap-4">
          <div className="bg-white/15 rounded-[22px] p-2 shrink-0">
            <KuyaCeeMascot
              mode="ask"
              outfit={student.kuyaOutfit}
              className="w-24 h-28"
            />
          </div>
          <div className="flex-1 w-full text-center sm:text-left">
            <p className="text-[12px] font-extrabold text-[#FFC531] uppercase tracking-wider">
              CSU Student Explorer
            </p>
            <div className="mt-1 flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={student.name}
                onChange={(e) => onUpdateStudent({ name: e.target.value })}
                placeholder="Your student name"
                className="bg-white/15 text-white placeholder:text-white/70 rounded-xl px-3 py-1.5 text-[15px] font-display font-semibold focus:outline-none focus:bg-white/25"
              />
              <input
                type="text"
                value={student.program}
                onChange={(e) => onUpdateStudent({ program: e.target.value })}
                placeholder="Course & Year"
                className="bg-white/15 text-white placeholder:text-white/70 rounded-xl px-3 py-1.5 text-[13px] font-bold focus:outline-none focus:bg-white/25"
              />
            </div>
            <div className="flex flex-wrap justify-center sm:justify-start gap-3 mt-3 text-[12px] font-extrabold">
              <span className="bg-white/15 px-3 py-1 rounded-full">
                🏠 {visitedCount} visited
              </span>
              <span className="bg-white/15 px-3 py-1 rounded-full">
                ❤️ {savedCount} saved
              </span>
              <span className="bg-white/15 px-3 py-1 rounded-full">
                📞 {contactedCount} contacted
              </span>
            </div>
          </div>
        </div>

        {/* Find My Match Quiz Card */}
        <div className="bg-[#FFF1C7] rounded-[24px] p-5 border border-[#FFC531]/50 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-[20px] font-semibold text-[#17302A]">
              Not sure which house fits best?
            </h2>
            <p className="text-[13px] font-semibold text-[#6B7F78] mt-0.5">
              Take Kuya Cee&apos;s 4-question &ldquo;Find my match&rdquo; quiz for 3 tailored recommendations.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setQuizResults(null);
              setQuizStep(0);
              setQuizOpen(true);
            }}
            className="shrink-0 bg-[#0F7B55] hover:bg-[#0c6646] text-white font-display font-semibold px-5 py-3 rounded-full shadow cursor-pointer"
          >
            Start Quiz
          </button>
        </div>

        {/* Kuya Cee Outfit Customization */}
        <div className="bg-white rounded-[24px] p-5 border border-[#E4EBE7] shadow-xs">
          <h2 className="font-display text-[18px] font-semibold text-[#17302A]">
            Customize Kuya Cee
          </h2>
          <p className="text-[12px] font-semibold text-[#6B7F78] mt-0.5">
            Unlock outfit colors by exploring CSU-accredited boarding houses!
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-3">
            {outfits.map((o) => {
              const selected = student.kuyaOutfit === o.id;
              return (
                <button
                  key={o.id}
                  type="button"
                  disabled={!o.unlocked}
                  onClick={() => onUpdateStudent({ kuyaOutfit: o.id })}
                  className={`p-3 rounded-2xl border-2 text-left transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                    selected ? 'border-[#0F7B55] bg-[#EFF9F3]' : 'border-[#E4EBE7] bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className="w-6 h-6 rounded-full border border-black/10"
                      style={{ backgroundColor: o.swatch }}
                    />
                    {!o.unlocked && (
                      <SolarIcon name="lock-bold" size={14} className="text-[#6B7F78]" />
                    )}
                  </div>
                  <p className="font-extrabold text-[13px] text-[#17302A] mt-2">{o.label}</p>
                  <p className="text-[11px] font-semibold text-[#6B7F78]">{o.req}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Explorer Badges */}
        <div className="bg-white rounded-[24px] p-5 border border-[#E4EBE7] shadow-xs">
          <h2 className="font-display text-[18px] font-semibold text-[#17302A]">Explorer Badges</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
            {badges.map((b) => (
              <div
                key={b.id}
                className={`p-3.5 rounded-2xl border flex items-center gap-3 ${
                  b.unlocked
                    ? 'bg-[#EFF9F3] border-[#0F7B55]/30'
                    : 'bg-[#F8FAF9] border-[#E4EBE7] opacity-65'
                }`}
              >
                <div
                  className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                    b.unlocked ? 'bg-[#0F7B55] text-white' : 'bg-[#E4EBE7] text-[#6B7F78]'
                  }`}
                >
                  <SolarIcon name={b.icon} size={22} />
                </div>
                <div>
                  <p className="font-extrabold text-[14px] text-[#17302A]">{b.title}</p>
                  <p className="text-[12px] font-semibold text-[#6B7F78]">{b.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Owner & CSU Admin Entry Points */}
        <div className="bg-white rounded-[24px] p-5 border border-[#E4EBE7] shadow-xs space-y-3">
          <h2 className="font-display text-[18px] font-semibold text-[#17302A]">
            Boarding House Owners &amp; CSU Office
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => onSwitchPortal('owner')}
              className="p-4 rounded-2xl bg-[#DDF2E8] hover:bg-[#cdebd9] text-left transition cursor-pointer flex items-center gap-3"
            >
              <div className="w-11 h-11 rounded-2xl bg-[#0F7B55] text-white flex items-center justify-center shrink-0">
                <SolarIcon name="buildings-2-bold" size={22} />
              </div>
              <div>
                <p className="font-display text-[15px] font-semibold text-[#0A5239]">
                  Owner Portal
                </p>
                <p className="text-[12px] font-semibold text-[#0A5239]/80">
                  Log in, apply for CSU accreditation, edit name, photos &amp; map pin
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onSwitchPortal('admin')}
              className="p-4 rounded-2xl bg-[#FFF1C7] hover:bg-[#ffe8a3] text-left transition cursor-pointer flex items-center gap-3"
            >
              <div className="w-11 h-11 rounded-2xl bg-[#17302A] text-[#FFC531] flex items-center justify-center shrink-0">
                <SolarIcon name="shield-check-bold" size={22} />
              </div>
              <div>
                <p className="font-display text-[15px] font-semibold text-[#17302A]">
                  CSU Accreditation Office
                </p>
                <p className="text-[12px] font-semibold text-[#17302A]/80">
                  Review applications, schedule inspections &amp; grant CSU badges
                </p>
              </div>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
