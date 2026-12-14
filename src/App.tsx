import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, getStoredToken } from './api';
import { AdminPortal } from './components/AdminPortal';
import { ExploreWalkView } from './components/ExploreWalkView';
import { HouseDetailModal } from './components/HouseDetailModal';
import { FiltersSheetModal, MapExplorerView } from './components/MapExplorerView';
import { OnboardingFlow } from './components/OnboardingFlow';
import { OwnerPortal } from './components/OwnerPortal';
import { ProfileAndQuizView } from './components/ProfileAndQuizView';
import { SavedAndCompareView } from './components/SavedAndCompareView';
import { SolarIcon } from './components/SolarIcon';
import type {
  AppTab,
  AuthUser,
  BoardingHouse,
  FilterState,
  PortalView,
  StudentState,
} from './types';

const DEFAULT_FILTERS: FilterState = {
  search: '',
  minBudget: 1000,
  maxBudget: 6000,
  maxDistanceMeters: 2500,
  onlyOpen: false,
  roomTypes: [],
  inclusions: [],
  houseType: 'Any',
  sortBy: 'near-campus',
};

const STUDENT_STORAGE_KEY = 'csu_bh_student_state_v1';

const isAdminPath = () => window.location.pathname.replace(/\/+$/, '') === '/admin';

const DEFAULT_STUDENT_STATE: StudentState = {
  name: '',
  program: 'CSU Student',
  visitedHouseIds: [],
  contactedHouseIds: [],
  savedHouseIds: [1, 2, 3],
  compareHouseIds: [1, 2, 3],
  kuyaOutfit: 'csu-green',
  quizDone: false,
  onboardingDone: false,
};

export function App() {
  const [houses, setHouses] = useState<BoardingHouse[]>([]);
  const [loadingHouses, setLoadingHouses] = useState(true);
  const [portal, setPortal] = useState<PortalView>(() =>
    isAdminPath() ? 'admin' : 'student'
  );
  const [activeTab, setActiveTab] = useState<AppTab>('explore');
  const [selectedHouseId, setSelectedHouseId] = useState<number | null>(null);
  const [detailHouse, setDetailHouse] = useState<BoardingHouse | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);

  const [student, setStudent] = useState<StudentState>(() => {
    try {
      const raw = localStorage.getItem(STUDENT_STORAGE_KEY);
      if (raw) return { ...DEFAULT_STUDENT_STATE, ...JSON.parse(raw) };
    } catch {
      // ignore
    }
    return DEFAULT_STUDENT_STATE;
  });

  useEffect(() => {
    const handlePopState = () => setPortal(isAdminPath() ? 'admin' : 'student');
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    localStorage.setItem(STUDENT_STORAGE_KEY, JSON.stringify(student));
  }, [student]);

  const loadHouses = useCallback(async () => {
    try {
      const res = await api.getHouses();
      setHouses(res.houses);
      setSelectedHouseId((prev) => prev ?? res.houses[0]?.id ?? null);
    } catch {
      // ignore
    } finally {
      setLoadingHouses(false);
    }
  }, []);

  useEffect(() => {
    loadHouses();
    if (getStoredToken()) {
      api
        .getMe()
        .then((res) => setAuthUser(res.user))
        .catch(() => {});
    }
  }, [loadHouses]);

  const filteredHouses = useMemo(() => {
    return houses.filter((h) => {
      if (filters.search.trim()) {
        const q = filters.search.toLowerCase();
        const hay = `${h.name} ${h.address} ${h.landmark} ${h.ownerName} ${h.inclusions.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (filters.maxBudget < 6000 && h.minPrice > filters.maxBudget) return false;
      if (h.minPrice < filters.minBudget && h.maxPrice < filters.minBudget) return false;
      if (h.distanceMeters > filters.maxDistanceMeters) return false;
      if (filters.onlyOpen && h.roomsOpen <= 0) return false;
      if (filters.houseType !== 'Any' && h.houseType !== filters.houseType) return false;

      if (filters.roomTypes.length > 0) {
        const hasType = h.roomTypes.some((r) => filters.roomTypes.includes(r.category));
        if (!hasType) return false;
      }

      if (filters.inclusions.length > 0) {
        const hasAll = filters.inclusions.every((reqInc) =>
          h.inclusions.some((inc) =>
            inc.toLowerCase().includes(reqInc.replace(' incl.', '').toLowerCase())
          )
        );
        if (!hasAll) return false;
      }

      return true;
    });
  }, [houses, filters]);

  // Keep selectedHouseId pointing at a valid filtered house when possible
  useEffect(() => {
    if (filteredHouses.length > 0 && !filteredHouses.some((h) => h.id === selectedHouseId)) {
      setSelectedHouseId(filteredHouses[0].id);
    }
  }, [filteredHouses, selectedHouseId]);

  const updateFilters = (patch: Partial<FilterState>) => {
    setFilters((prev) => ({ ...prev, ...patch }));
  };

  const updateStudent = (patch: Partial<StudentState>) => {
    setStudent((prev) => ({ ...prev, ...patch }));
  };

  const toggleSaveHouse = (id: number) => {
    setStudent((prev) => {
      const exists = prev.savedHouseIds.includes(id);
      const savedHouseIds = exists
        ? prev.savedHouseIds.filter((x) => x !== id)
        : [...prev.savedHouseIds, id];
      const compareHouseIds = exists
        ? prev.compareHouseIds.filter((x) => x !== id)
        : prev.compareHouseIds.length < 3
          ? [...prev.compareHouseIds, id]
          : prev.compareHouseIds;
      return { ...prev, savedHouseIds, compareHouseIds };
    });
  };

  const toggleCompareHouse = (id: number) => {
    setStudent((prev) => {
      const exists = prev.compareHouseIds.includes(id);
      if (exists) {
        return { ...prev, compareHouseIds: prev.compareHouseIds.filter((x) => x !== id) };
      }
      if (prev.compareHouseIds.length >= 3) {
        return { ...prev, compareHouseIds: [...prev.compareHouseIds.slice(1), id] };
      }
      return { ...prev, compareHouseIds: [...prev.compareHouseIds, id] };
    });
  };

  const markVisited = useCallback((id: number) => {
    setStudent((prev) =>
      prev.visitedHouseIds.includes(id)
        ? prev
        : { ...prev, visitedHouseIds: [...prev.visitedHouseIds, id] }
    );
  }, []);

  const markContacted = (house: BoardingHouse) => {
    setStudent((prev) =>
      prev.contactedHouseIds.includes(house.id)
        ? prev
        : { ...prev, contactedHouseIds: [...prev.contactedHouseIds, house.id] }
    );
  };

  const leaveAdminPortal = () => {
    if (isAdminPath()) window.history.pushState({}, '', '/');
    setPortal('student');
  };

  if (portal === 'owner') {
    return (
      <OwnerPortal
        user={authUser}
        onUserChange={setAuthUser}
        onHousesChanged={loadHouses}
        onBackToStudent={() => setPortal('student')}
      />
    );
  }

  if (portal === 'admin') {
    return (
      <AdminPortal
        user={authUser}
        onUserChange={setAuthUser}
        onHousesChanged={loadHouses}
        onBackToStudent={leaveAdminPortal}
      />
    );
  }

  if (!student.onboardingDone) {
    return (
      <OnboardingFlow
        filters={filters}
        onUpdateFilters={updateFilters}
        onComplete={() => updateStudent({ onboardingDone: true })}
        onOpenOwnerPortal={() => setPortal('owner')}
      />
    );
  }

  const navItems: { id: AppTab; label: string; icon: string }[] = [
    { id: 'explore', label: 'Explore', icon: 'home-2-bold' },
    { id: 'map', label: 'Map', icon: 'map-bold' },
    { id: 'saved', label: 'Saved', icon: 'heart-bold' },
    { id: 'me', label: 'Me', icon: 'user-bold' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#FDFBF3]">
      {/* Desktop / Laptop Top Navigation Bar (hidden on mobile & small tablets) */}
      <header className="hidden lg:flex items-center justify-between h-[72px] px-6 bg-white border-b border-[#E4EBE7] sticky top-0 z-[700]">
        <div
          onClick={() => setActiveTab('explore')}
          className="flex items-center gap-2.5 cursor-pointer"
        >
          <div className="w-9 h-9 rounded-[11px] bg-[#FFC531] p-1.5 flex items-center justify-center shadow-xs">
            <img src="/assets/figma/logo-house.svg" alt="" className="w-full h-full object-contain" />
          </div>
          <div>
            <span className="font-display text-[18px] font-semibold text-[#17302A] block leading-none">
              CSU Boarding House Finder
            </span>
            <span className="text-[11px] font-bold text-[#6B7F78]">
              Caraga State University · Ampayon, Butuan City
            </span>
          </div>
        </div>

        <nav className="flex items-center gap-1.5 bg-[#FDFBF3] p-1.5 rounded-full border border-[#E4EBE7]">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-[13px] font-extrabold transition cursor-pointer ${
                  active
                    ? 'bg-[#0F7B55] text-white shadow-xs'
                    : 'text-[#6B7F78] hover:text-[#17302A]'
                }`}
              >
                <SolarIcon name={item.icon} size={18} />
                {item.label}
                {item.id === 'saved' && student.savedHouseIds.length > 0 && (
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                      active ? 'bg-white/20 text-white' : 'bg-[#DDF2E8] text-[#0A5239]'
                    }`}
                  >
                    {student.savedHouseIds.length}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPortal('owner')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#DDF2E8] hover:bg-[#cdebd9] text-[#0A5239] text-[12px] font-extrabold cursor-pointer transition"
          >
            <SolarIcon name="buildings-2-bold" size={16} />
            Owner Portal
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1">
        {houses.some((house) => house.isDemo) && (
          <div
            role="status"
            className="mx-auto mt-3 max-w-7xl rounded-xl border border-[#F2C572] bg-[#FFF8E6] px-4 py-2 text-center text-[12px] font-extrabold text-[#7A4B00]"
          >
            DEMO DATA: These sample houses, owners, contacts, availability, and photos are not verified. Do not rely on them for real housing decisions.
          </div>
        )}
        {loadingHouses ? (
          <div className="h-[80vh] flex flex-col items-center justify-center gap-3 text-[#6B7F78]">
            <div className="w-10 h-10 rounded-full border-4 border-[#DDF2E8] border-t-[#0F7B55] animate-spin" />
            <p className="font-display text-[16px]">Loading CSU accredited boarding houses...</p>
          </div>
        ) : (
          <>
            {activeTab === 'explore' && (
              <ExploreWalkView
                houses={filteredHouses}
                allHousesCount={houses.length}
                selectedHouseId={selectedHouseId}
                onSelectHouseId={setSelectedHouseId}
                onOpenDetail={(h) => setDetailHouse(h)}
                onOpenFilters={() => setFiltersOpen(true)}
                savedIds={student.savedHouseIds}
                onToggleSave={toggleSaveHouse}
                filters={filters}
                onUpdateFilters={updateFilters}
                onVisitHouse={markVisited}
                onContactOwner={markContacted}
              />
            )}

            {activeTab === 'map' && (
              <MapExplorerView
                houses={filteredHouses}
                selectedHouseId={selectedHouseId}
                onSelectHouseId={setSelectedHouseId}
                onOpenDetail={(h) => setDetailHouse(h)}
                filters={filters}
                onUpdateFilters={updateFilters}
                onOpenFiltersSheet={() => setFiltersOpen(true)}
              />
            )}

            {activeTab === 'saved' && (
              <SavedAndCompareView
                allHouses={houses}
                savedIds={student.savedHouseIds}
                compareIds={student.compareHouseIds}
                onToggleCompare={toggleCompareHouse}
                onToggleSave={toggleSaveHouse}
                onOpenDetail={(h) => setDetailHouse(h)}
                onGoExplore={() => setActiveTab('explore')}
              />
            )}

            {activeTab === 'me' && (
              <ProfileAndQuizView
                houses={houses}
                student={student}
                onUpdateStudent={updateStudent}
                onOpenDetail={(h) => setDetailHouse(h)}
                onSwitchPortal={(p) => setPortal(p)}
              />
            )}
          </>
        )}
      </main>

      {/* Floating Bottom Nav matching Figma for Mobile & Tablet (< lg) */}
      <div className="lg:hidden fixed inset-x-0 bottom-3 z-[800] px-5 flex justify-center pointer-events-none">
        <nav className="pointer-events-auto bg-white/98 backdrop-blur-md rounded-[36px] px-2.5 py-2 shadow-[0_8px_24px_rgba(13,51,38,0.2)] border border-[#E4EBE7] flex items-center gap-1 w-full max-w-[360px] justify-between">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 h-[52px] flex-1 rounded-[26px] transition cursor-pointer ${
                  active ? 'bg-[#0F7B55] text-white shadow-sm' : 'text-[#6B7F78] hover:text-[#17302A]'
                }`}
              >
                <SolarIcon name={item.icon} size={20} />
                <span className="text-[11px] font-extrabold leading-none">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Filters Bottom Sheet */}
      <FiltersSheetModal
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        filters={filters}
        onUpdateFilters={updateFilters}
        onReset={() => setFilters(DEFAULT_FILTERS)}
        resultCount={filteredHouses.length}
      />

      {/* Full House Detail Sheet + Student Comments */}
      <HouseDetailModal
        house={detailHouse}
        isSaved={detailHouse ? student.savedHouseIds.includes(detailHouse.id) : false}
        defaultStudentName={student.name}
        defaultStudentProgram={student.program}
        onClose={() => setDetailHouse(null)}
        onToggleSave={toggleSaveHouse}
        onContactOwner={markContacted}
        onCommentPosted={loadHouses}
        kuyaOutfit={student.kuyaOutfit}
      />
    </div>
  );
}

export default App;
