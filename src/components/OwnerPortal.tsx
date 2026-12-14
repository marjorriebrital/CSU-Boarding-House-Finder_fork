import { useEffect, useState } from 'react';
import { api, setStoredToken } from '../api';
import type { AuthUser, BoardingHouse, DemoAccount, RoomCategory, RoomType, UploadedDoc } from '../types';
import {
  CSU_CAMPUS,
  computeHaversineMeters,
  formatDistance,
  formatPeso,
  getHouseIconAsset,
} from '../utils/format';
import { RealCampusMap, type MapLayerMode } from './RealCampusMap';
import { SolarIcon } from './SolarIcon';

interface OwnerPortalProps {
  user: AuthUser | null;
  onUserChange: (user: AuthUser | null) => void;
  onHousesChanged: () => void;
  onBackToStudent: () => void;
}

const ACCREDITATION_STEPS = ['Submitted', 'Under review', 'Inspection scheduled', 'Accredited'];

export function OwnerPortal({
  user,
  onUserChange,
  onHousesChanged,
  onBackToStudent,
}: OwnerPortalProps) {
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [regName, setRegName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [authError, setAuthError] = useState('');
  const [demoAccounts, setDemoAccounts] = useState<DemoAccount[]>([]);
  const [documentError, setDocumentError] = useState('');

  const [houses, setHouses] = useState<BoardingHouse[]>([]);
  const [loading, setLoading] = useState(false);
  const [houseLoadError, setHouseLoadError] = useState('');
  const [editingHouse, setEditingHouse] = useState<Partial<BoardingHouse> | null>(null);
  const [isNewApplication, setIsNewApplication] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');
  const [formError, setFormError] = useState('');
  const [listingActionError, setListingActionError] = useState('');
  const [busyHouseId, setBusyHouseId] = useState<number | null>(null);
  const [mapLayer, setMapLayer] = useState<MapLayerMode>('google-street');

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    api
      .getDemoAccounts()
      .then((res) => setDemoAccounts(res.accounts.filter((a) => a.role === 'owner')))
      .catch((err) => setAuthError(err instanceof Error ? err.message : 'Failed to load demo accounts.'));
  }, []);

  const loadOwnerHouses = async () => {
    if (!user) return;
    setLoading(true);
    setHouseLoadError('');
    try {
      const res = await api.getOwnerHouses();
      setHouses(res.houses);
    } catch (err) {
      setHouseLoadError(err instanceof Error ? err.message : 'Failed to load your boarding houses.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) loadOwnerHouses();
    else setHouses([]);
  }, [user?.id]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    try {
      if (authMode === 'login') {
        const res = await api.login(email, password);
        setStoredToken(res.token);
        onUserChange(res.user);
      } else {
        const res = await api.register({
          name: regName,
          email,
          password,
          phone: regPhone,
          role: 'owner',
        });
        setStoredToken(res.token);
        onUserChange(res.user);
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
    }
  };

  const handleDemoLogin = async (demoEmail: string) => {
    setAuthError('');
    try {
      const res = await api.demoLogin(demoEmail);
      setStoredToken(res.token);
      onUserChange(res.user);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Demo login failed.');
    }
  };

  const handleLogout = async () => {
    await api.logout().catch(() => {});
    setStoredToken('');
    onUserChange(null);
    setEditingHouse(null);
  };

  const startNewApplication = () => {
    setIsNewApplication(true);
    setFormError('');
    setSaveMessage('');
    setDocumentError('');
    setEditingHouse({
      name: '',
      ownerName: user?.name || '',
      contactNumber: user?.phone || '',
      address: 'Brgy. Ampayon, Butuan City',
      landmark: '',
      lat: 8.9554,
      lng: 125.5958,
      roomTypes: [
        {
          name: 'Shared Room (2 pax)',
          details: 'Bed with foam, study desk, free Wi-Fi',
          price: 1800,
          openCount: 2,
          category: 'shared',
        },
      ],
      inclusions: ['Wifi', 'Water incl.'],
      houseRules: '1 mo advance + 1 mo deposit; 10:00 PM curfew; no smoking or pets.',
      ownerNote: 'Safe, clean boarding house near CSU Main Campus.',
      houseType: 'Any',
      vibe: 'Calm',
      curfew: '10:00 PM',
      photos: ['/assets/houses/house-studio.svg'],
      docs: [],
      iconVariant: 1,
    });
  };

  const startEditHouse = (house: BoardingHouse) => {
    setIsNewApplication(false);
    setFormError('');
    setSaveMessage('');
    setDocumentError('');
    setEditingHouse({ ...house });
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0 || !editingHouse) return;
    try {
      const res = await api.uploadFiles(e.target.files, 'photos');
      const urls = res.files.map((f) => f.url);
      setEditingHouse((prev) =>
        prev ? { ...prev, photos: [...(prev.photos || []), ...urls] } : prev
      );
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Photo upload failed.');
    }
  };

  const handleDocUpload = async (
    docType: string,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    if (!e.target.files || e.target.files.length === 0 || !editingHouse) return;
    try {
      const res = await api.uploadFiles(e.target.files, 'documents');
      const newDocs: UploadedDoc[] = res.files.map((f) => ({
        name: f.name,
        type: docType,
        url: f.url,
      }));
      setEditingHouse((prev) =>
        prev ? { ...prev, docs: [...(prev.docs || []), ...newDocs] } : prev
      );
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Document upload failed.');
    }
  };

  const handleSaveHouse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingHouse) return;
    if (!editingHouse.name?.trim() || !editingHouse.address?.trim()) {
      setFormError('Boarding house name and address are required.');
      return;
    }

    setSaving(true);
    setFormError('');
    setSaveMessage('');
    try {
      if (isNewApplication) {
        await api.createOwnerHouse(editingHouse);
        setSaveMessage(
          'Application submitted! The CSU Office of Student Affairs will review and schedule an inspection.'
        );
      } else if (editingHouse.id) {
        const { house } = await api.updateOwnerHouse(editingHouse.id, {
          ...editingHouse,
          resubmitAccreditation: editingHouse.accreditationStatus === 'Needs changes',
        });
        setSaveMessage(
          editingHouse.accredited && !house.accredited
            ? 'Changes saved. The listing is hidden from students while CSU reviews the updated name, location, or documents.'
            : 'Boarding house details, photos, and map location updated!'
        );
      }
      await loadOwnerHouses();
      onHousesChanged();
      setEditingHouse(null);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save changes.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleListing = async (house: BoardingHouse) => {
    setListingActionError('');
    setBusyHouseId(house.id);
    try {
      const { house: updated } = await api.updateListingStatus(
        house.id,
        house.status === 'hidden' ? 'active' : 'hidden'
      );
      setHouses((prev) => prev.map((item) => (item.id === house.id ? updated : item)));
      onHousesChanged();
    } catch (err) {
      setListingActionError(err instanceof Error ? err.message : 'Failed to update listing status.');
    } finally {
      setBusyHouseId(null);
    }
  };

  // Auth Screen
  if (!user) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#EFF9F3] via-[#FDFBF3] to-[#FFF8E8] py-5 px-4 sm:py-10">
        <div className="max-w-5xl mx-auto">
          <button
            type="button"
            onClick={onBackToStudent}
            className="inline-flex items-center gap-2 text-[14px] font-extrabold text-[#6B7F78] hover:text-[#17302A] cursor-pointer mb-5"
          >
            <SolarIcon name="alt-arrow-left-bold" size={18} />
            Back to Student App
          </button>

          <div className="grid lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] gap-5 items-stretch">
            <section className="hidden lg:flex flex-col justify-between rounded-[28px] bg-gradient-to-br from-[#14A074] to-[#0A5239] p-8 text-white shadow-lg">
              <div>
                <p className="text-[12px] font-extrabold uppercase tracking-wider text-[#FFC531]">
                  CSU Boarding House Finder
                </p>
                <h2 className="font-display text-[32px] leading-tight font-semibold mt-3">
                  Your owner workspace
                </h2>
                <p className="text-[14px] font-semibold leading-relaxed text-white/85 mt-3">
                  Keep your listing accurate, manage room availability, and follow your CSU accreditation application.
                </p>
              </div>
              <div className="space-y-3 mt-8">
                {[
                  'Update photos, prices, and vacancies',
                  'Set your exact map location',
                  'Track CSU review and inspection status',
                ].map((item, index) => (
                  <div key={item} className="flex items-center gap-3 rounded-2xl bg-white/10 px-3.5 py-3">
                    <span className="w-7 h-7 rounded-full bg-[#FFC531] text-[#17302A] flex items-center justify-center text-[12px] font-extrabold shrink-0">
                      {index + 1}
                    </span>
                    <span className="text-[13px] font-bold">{item}</span>
                  </div>
                ))}
              </div>
            </section>

            <div className="bg-white rounded-[28px] p-5 sm:p-7 border border-[#E4EBE7] shadow-sm">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-[#0F7B55] text-white flex items-center justify-center">
                <SolarIcon name="buildings-2-bold" size={24} />
              </div>
              <div>
                <h1 className="font-display text-[21px] sm:text-[24px] leading-tight font-semibold text-[#17302A]">
                  Boarding House Owner Portal
                </h1>
                <p className="text-[13px] font-semibold text-[#6B7F78]">
                  Customize your map pin, photos, prices &amp; apply for CSU accreditation
                </p>
              </div>
            </div>

            {/* Login / Register Switch */}
            <div className="flex bg-[#EFF9F3] rounded-full p-1 mt-5">
              <button
                type="button"
                onClick={() => setAuthMode('login')}
                className={`flex-1 py-2 rounded-full text-[13px] font-extrabold transition cursor-pointer ${
                  authMode === 'login' ? 'bg-[#0F7B55] text-white' : 'text-[#0A5239]'
                }`}
              >
                Owner Log In
              </button>
              <button
                type="button"
                onClick={() => setAuthMode('register')}
                className={`flex-1 py-2 rounded-full text-[13px] font-extrabold transition cursor-pointer ${
                  authMode === 'register' ? 'bg-[#0F7B55] text-white' : 'text-[#0A5239]'
                }`}
              >
                Create Owner Account
              </button>
            </div>

            <form onSubmit={handleAuthSubmit} className="space-y-3 mt-4">
              {authMode === 'register' && (
                <>
                  <div>
                    <label className="block text-[12px] font-extrabold text-[#6B7F78] mb-1">
                      Full Name
                    </label>
                    <input
                      type="text"
                      required
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      placeholder="e.g. Niña May Tayo"
                      className="w-full border border-[#E4EBE7] rounded-xl px-3.5 py-2.5 text-[14px] font-semibold focus:outline-none focus:border-[#0F7B55]"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-extrabold text-[#6B7F78] mb-1">
                      Mobile Number
                    </label>
                    <input
                      type="text"
                      value={regPhone}
                      onChange={(e) => setRegPhone(e.target.value)}
                      placeholder="0917-xxx-xxxx"
                      className="w-full border border-[#E4EBE7] rounded-xl px-3.5 py-2.5 text-[14px] font-semibold focus:outline-none focus:border-[#0F7B55]"
                    />
                  </div>
                </>
              )}

              <div>
                <label className="block text-[12px] font-extrabold text-[#6B7F78] mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="owner@spotmybh.ph"
                  className="w-full border border-[#E4EBE7] rounded-xl px-3.5 py-2.5 text-[14px] font-semibold focus:outline-none focus:border-[#0F7B55]"
                />
              </div>

              <div>
                <label className="block text-[12px] font-extrabold text-[#6B7F78] mb-1">
                  Password
                </label>
                <input
                  type="password"
                  required
                  minLength={authMode === 'register' ? 12 : undefined}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full border border-[#E4EBE7] rounded-xl px-3.5 py-2.5 text-[14px] font-semibold focus:outline-none focus:border-[#0F7B55]"
                />
                {authMode === 'register' && (
                  <p className="text-[11px] font-semibold text-[#6B7F78]">
                    Use at least 12 characters for a new owner account.
                  </p>
                )}
              </div>

              {authError && (
                <p className="text-[12px] font-bold text-[#E5484D] bg-[#FFF5F5] px-3 py-2 rounded-xl">
                  {authError}
                </p>
              )}

              <button
                type="submit"
                className="w-full bg-[#0F7B55] hover:bg-[#0c6646] text-white font-display font-semibold text-[16px] py-3.5 rounded-full shadow-md cursor-pointer"
              >
                {authMode === 'login' ? 'Log In to Owner Dashboard' : 'Register & Apply'}
              </button>
            </form>

            {import.meta.env.DEV && demoAccounts.length > 0 && (
              <div className="mt-6 pt-5 border-t border-[#E4EBE7]">
                <p className="text-[12px] font-extrabold text-[#6B7F78] uppercase tracking-wide mb-2">
                  Demo accounts only — sample profiles, not verified owners
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
                  {demoAccounts.map((acc) => (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => handleDemoLogin(acc.email)}
                      className="text-left p-2.5 rounded-xl bg-[#FDFBF3] hover:bg-[#DDF2E8] border border-[#E4EBE7] transition cursor-pointer"
                    >
                      <p className="text-[12px] font-extrabold text-[#17302A] truncate">
                        {acc.house_name || acc.name}
                      </p>
                      <p className="text-[11px] font-semibold text-[#6B7F78] truncate">
                        {acc.name} · {acc.email}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Edit / New Accreditation Application Form
  if (editingHouse) {
    const rooms = editingHouse.roomTypes || [];
    const lat = editingHouse.lat ?? CSU_CAMPUS.lat;
    const lng = editingHouse.lng ?? CSU_CAMPUS.lng;
    const computedDist = computeHaversineMeters(lat, lng);
    const originalHouse = editingHouse.id
      ? houses.find((house) => house.id === editingHouse.id)
      : undefined;
    const requiresReReview = Boolean(
      originalHouse?.accredited &&
        (editingHouse.name !== originalHouse.name ||
          editingHouse.address !== originalHouse.address ||
          editingHouse.landmark !== originalHouse.landmark ||
          editingHouse.lat !== originalHouse.lat ||
          editingHouse.lng !== originalHouse.lng ||
          JSON.stringify(editingHouse.docs || []) !== JSON.stringify(originalHouse.docs || []))
    );

    const updateRoom = (idx: number, patch: Partial<RoomType>) => {
      const next = [...rooms];
      next[idx] = { ...next[idx], ...patch };
      setEditingHouse({ ...editingHouse, roomTypes: next });
    };

    const addRoom = () => {
      setEditingHouse({
        ...editingHouse,
        roomTypes: [
          ...rooms,
          {
            name: 'Solo Room',
            details: 'Bed with foam, study desk, fan',
            price: 2500,
            openCount: 1,
            category: 'solo' as RoomCategory,
          },
        ],
      });
    };

    const removeRoom = (idx: number) => {
      setEditingHouse({
        ...editingHouse,
        roomTypes: rooms.filter((_, i) => i !== idx),
      });
    };

    const toggleInc = (inc: string) => {
      const curr = editingHouse.inclusions || [];
      setEditingHouse({
        ...editingHouse,
        inclusions: curr.includes(inc) ? curr.filter((x) => x !== inc) : [...curr, inc],
      });
    };

    return (
      <div className="min-h-screen bg-[#FDFBF3] py-6 px-4 pb-16">
        <div className="max-w-4xl mx-auto">
          <div className="flex items-center justify-between mb-4">
            <button
              type="button"
              onClick={() => setEditingHouse(null)}
              className="inline-flex items-center gap-2 text-[14px] font-extrabold text-[#6B7F78] hover:text-[#17302A] cursor-pointer"
            >
              <SolarIcon name="alt-arrow-left-bold" size={18} />
              Back to Owner Dashboard
            </button>
            <span className="text-[12px] font-extrabold bg-[#DDF2E8] text-[#0A5239] px-3 py-1 rounded-full">
              {isNewApplication ? 'New CSU Accreditation Application' : 'Edit Boarding House'}
            </span>
          </div>

          <form onSubmit={handleSaveHouse} className="space-y-5">
            {/* 1. Basic Details */}
            <div className="bg-white rounded-[24px] p-5 border border-[#E4EBE7] shadow-xs space-y-3.5">
              <h2 className="font-display text-[19px] font-semibold text-[#17302A]">
                1. Boarding House Name &amp; Contact
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[12px] font-extrabold text-[#6B7F78] mb-1">
                    Boarding House Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={editingHouse.name || ''}
                    onChange={(e) => setEditingHouse({ ...editingHouse, name: e.target.value })}
                    placeholder="e.g. La Niña Studio Suites"
                    className="w-full border border-[#E4EBE7] rounded-xl px-3.5 py-2.5 text-[14px] font-semibold focus:outline-none focus:border-[#0F7B55]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-extrabold text-[#6B7F78] mb-1">
                    Owner / Caretaker Name
                  </label>
                  <input
                    type="text"
                    value={editingHouse.ownerName || ''}
                    onChange={(e) =>
                      setEditingHouse({ ...editingHouse, ownerName: e.target.value })
                    }
                    className="w-full border border-[#E4EBE7] rounded-xl px-3.5 py-2.5 text-[14px] font-semibold focus:outline-none focus:border-[#0F7B55]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-extrabold text-[#6B7F78] mb-1">
                    Contact Number
                  </label>
                  <input
                    type="text"
                    value={editingHouse.contactNumber || ''}
                    onChange={(e) =>
                      setEditingHouse({ ...editingHouse, contactNumber: e.target.value })
                    }
                    placeholder="0917-xxx-xxxx"
                    className="w-full border border-[#E4EBE7] rounded-xl px-3.5 py-2.5 text-[14px] font-semibold focus:outline-none focus:border-[#0F7B55]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-extrabold text-[#6B7F78] mb-1">
                    Street / Purok Address *
                  </label>
                  <input
                    type="text"
                    required
                    value={editingHouse.address || ''}
                    onChange={(e) => setEditingHouse({ ...editingHouse, address: e.target.value })}
                    placeholder="Purok 4, Brgy. Ampayon, Butuan City"
                    className="w-full border border-[#E4EBE7] rounded-xl px-3.5 py-2.5 text-[14px] font-semibold focus:outline-none focus:border-[#0F7B55]"
                  />
                </div>
              </div>
            </div>

            {/* 2. Real Google Map Location Customizer */}
            <div className="bg-white rounded-[24px] p-5 border border-[#E4EBE7] shadow-xs space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-[19px] font-semibold text-[#17302A]">
                    2. Customize Map Location (Click or Drag Pin)
                  </h2>
                  <p className="text-[12px] font-semibold text-[#6B7F78]">
                    Distance from CSU Main Campus: <strong>{formatDistance(computedDist)}</strong>{' '}
                    ({lat.toFixed(5)}, {lng.toFixed(5)})
                  </p>
                </div>
                <div className="inline-flex bg-[#EFF9F3] rounded-full p-1">
                  {(
                    [
                      { id: 'google-street', label: 'Google Map' },
                      { id: 'google-satellite', label: 'Satellite' },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setMapLayer(m.id)}
                      className={`px-3 py-1 rounded-full text-[11px] font-extrabold cursor-pointer ${
                        mapLayer === m.id ? 'bg-[#0F7B55] text-white' : 'text-[#0A5239]'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="h-[290px] sm:h-[340px] rounded-[20px] overflow-hidden border border-[#E4EBE7]">
                <RealCampusMap
                  houses={[]}
                  selectedHouseId={null}
                  layerMode={mapLayer}
                  pickLocation={{ lat, lng }}
                  onPickLocation={(newLat, newLng) =>
                    setEditingHouse((prev) =>
                      prev ? { ...prev, lat: newLat, lng: newLng } : prev
                    )
                  }
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[12px]">
                {[
                  { label: 'CSU Main Gate', lat: 8.9554, lng: 125.5951 },
                  { label: 'Purok 4 Ampayon', lat: 8.9551, lng: 125.5948 },
                  { label: 'Purok 8 Ridge', lat: 8.9595, lng: 125.596 },
                  { label: 'KM 7 Highway', lat: 8.9544, lng: 125.5994 },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() =>
                      setEditingHouse({ ...editingHouse, lat: preset.lat, lng: preset.lng })
                    }
                    className="px-3 py-1.5 rounded-xl bg-[#FDFBF3] hover:bg-[#DDF2E8] border border-[#E4EBE7] font-bold text-[#17302A] cursor-pointer"
                  >
                    📍 {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {/* 3. Photos & 3D Map Icon */}
            <div className="bg-white rounded-[24px] p-5 border border-[#E4EBE7] shadow-xs space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-[19px] font-semibold text-[#17302A]">
                  3. Photos &amp; Map House Style
                </h2>
                <label className="inline-flex items-center gap-1.5 bg-[#FFC531] hover:bg-[#ffcf4f] text-[#17302A] font-display font-semibold text-[13px] px-4 py-2 rounded-full cursor-pointer shadow-xs">
                  <SolarIcon name="cloud-upload-bold" size={16} />
                  Upload Photos
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {(editingHouse.photos || []).map((url, idx) => (
                  <div
                    key={idx}
                    className="relative h-28 rounded-2xl overflow-hidden border border-[#E4EBE7] bg-[#EFF9F3]"
                  >
                    <img src={url} alt="" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() =>
                        setEditingHouse({
                          ...editingHouse,
                          photos: (editingHouse.photos || []).filter((_, i) => i !== idx),
                        })
                      }
                      className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-[#17302A]/75 text-white flex items-center justify-center cursor-pointer"
                      aria-label="Remove photo"
                    >
                      <SolarIcon name="trash-bin-trash-bold" size={14} />
                    </button>
                  </div>
                ))}
              </div>

              <div className="pt-2">
                <p className="text-[12px] font-extrabold text-[#6B7F78] mb-2">
                  3D Map Building Icon Color
                </p>
                <div className="flex gap-3">
                  {[1, 2, 3, 4].map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setEditingHouse({ ...editingHouse, iconVariant: v })}
                      className={`p-2 rounded-2xl border-2 cursor-pointer ${
                        (editingHouse.iconVariant || 1) === v
                          ? 'border-[#0F7B55] bg-[#EFF9F3]'
                          : 'border-[#E4EBE7]'
                      }`}
                    >
                      <img src={getHouseIconAsset(v)} alt="" className="w-12 h-12 object-contain" />
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* 4. Rooms & Prices */}
            <div className="bg-white rounded-[24px] p-5 border border-[#E4EBE7] shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-[19px] font-semibold text-[#17302A]">
                  4. Rooms, Monthly Rent &amp; Availability
                </h2>
                <button
                  type="button"
                  onClick={addRoom}
                  className="inline-flex items-center gap-1 bg-[#DDF2E8] text-[#0A5239] text-[12px] font-extrabold px-3 py-1.5 rounded-full cursor-pointer"
                >
                  <SolarIcon name="add-circle-bold" size={15} />
                  Add Room Type
                </button>
              </div>

              <div className="space-y-2.5">
                {rooms.map((r, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-2 bg-[#FDFBF3] p-3 rounded-2xl border border-[#E4EBE7] items-center"
                  >
                    <input
                      type="text"
                      value={r.name}
                      onChange={(e) => updateRoom(idx, { name: e.target.value })}
                      placeholder="Room name"
                      className="sm:col-span-3 bg-white border border-[#E4EBE7] rounded-xl px-3 py-2 text-[13px] font-bold"
                    />
                    <input
                      type="text"
                      value={r.details}
                      onChange={(e) => updateRoom(idx, { details: e.target.value })}
                      placeholder="Inclusions / bed details"
                      className="sm:col-span-4 bg-white border border-[#E4EBE7] rounded-xl px-3 py-2 text-[13px] font-semibold"
                    />
                    <select
                      value={r.category}
                      onChange={(e) =>
                        updateRoom(idx, { category: e.target.value as RoomCategory })
                      }
                      className="sm:col-span-2 bg-white border border-[#E4EBE7] rounded-xl px-2 py-2 text-[12px] font-bold"
                    >
                      <option value="solo">Solo</option>
                      <option value="shared">Shared</option>
                      <option value="bedspace">Bedspace</option>
                    </select>
                    <input
                      type="number"
                      value={r.price}
                      onChange={(e) => updateRoom(idx, { price: Number(e.target.value) })}
                      placeholder="₱/mo"
                      className="sm:col-span-1 bg-white border border-[#E4EBE7] rounded-xl px-2 py-2 text-[13px] font-bold"
                    />
                    <div className="sm:col-span-2 flex items-center gap-1.5">
                      <input
                        type="number"
                        min={0}
                        value={r.openCount}
                        onChange={(e) => updateRoom(idx, { openCount: Number(e.target.value) })}
                        title="Open slots"
                        className="w-16 bg-white border border-[#E4EBE7] rounded-xl px-2 py-2 text-[13px] font-bold"
                      />
                      <span className="text-[11px] font-bold text-[#6B7F78]">open</span>
                      {rooms.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeRoom(idx)}
                          className="ml-auto text-[#E5484D] cursor-pointer"
                        >
                          <SolarIcon name="trash-bin-trash-bold" size={16} />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* 5. Inclusions, Rules & CSU Accreditation Requirements */}
            <div className="bg-white rounded-[24px] p-5 border border-[#E4EBE7] shadow-xs space-y-4">
              <h2 className="font-display text-[19px] font-semibold text-[#17302A]">
                5. Inclusions, House Rules &amp; CSU Requirements
              </h2>

              <div className="flex flex-wrap gap-2">
                {[
                  'Wifi',
                  'Water incl.',
                  'Kitchen',
                  'Parking',
                  'CCTV',
                  'Laundry Area',
                  'Study Desk',
                  'Own CR',
                ].map((inc) => {
                  const active = (editingHouse.inclusions || []).includes(inc);
                  return (
                    <button
                      key={inc}
                      type="button"
                      onClick={() => toggleInc(inc)}
                      className={`px-3.5 py-1.5 rounded-full text-[12px] font-extrabold border cursor-pointer ${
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

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[12px] font-extrabold text-[#6B7F78] mb-1">
                    House Type
                  </label>
                  <select
                    value={editingHouse.houseType || 'Any'}
                    onChange={(e) =>
                      setEditingHouse({
                        ...editingHouse,
                        houseType: e.target.value as BoardingHouse['houseType'],
                      })
                    }
                    className="w-full border border-[#E4EBE7] rounded-xl px-3 py-2 text-[13px] font-bold"
                  >
                    <option value="Any">Any (Co-ed / Mixed)</option>
                    <option value="Girls only">Girls only</option>
                    <option value="Boys only">Boys only</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[12px] font-extrabold text-[#6B7F78] mb-1">
                    Curfew
                  </label>
                  <input
                    type="text"
                    value={editingHouse.curfew || '10:00 PM'}
                    onChange={(e) => setEditingHouse({ ...editingHouse, curfew: e.target.value })}
                    className="w-full border border-[#E4EBE7] rounded-xl px-3 py-2 text-[13px] font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-extrabold text-[#6B7F78] mb-1">
                    Atmosphere / Vibe
                  </label>
                  <select
                    value={editingHouse.vibe || 'Calm'}
                    onChange={(e) =>
                      setEditingHouse({
                        ...editingHouse,
                        vibe: e.target.value as BoardingHouse['vibe'],
                      })
                    }
                    className="w-full border border-[#E4EBE7] rounded-xl px-3 py-2 text-[13px] font-bold"
                  >
                    <option value="Quiet">Quiet &amp; study-first</option>
                    <option value="Calm">Calm &amp; friendly</option>
                    <option value="Social">Social &amp; lively</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[12px] font-extrabold text-[#6B7F78] mb-1">
                  Owner Note for Students
                </label>
                <textarea
                  rows={2}
                  value={editingHouse.ownerNote || ''}
                  onChange={(e) => setEditingHouse({ ...editingHouse, ownerNote: e.target.value })}
                  className="w-full border border-[#E4EBE7] rounded-xl px-3.5 py-2 text-[13px] font-semibold"
                />
              </div>

              <div>
                <label className="block text-[12px] font-extrabold text-[#6B7F78] mb-1">
                  House Rules &amp; Terms
                </label>
                <textarea
                  rows={2}
                  value={editingHouse.houseRules || ''}
                  onChange={(e) => setEditingHouse({ ...editingHouse, houseRules: e.target.value })}
                  className="w-full border border-[#E4EBE7] rounded-xl px-3.5 py-2 text-[13px] font-semibold"
                />
              </div>

              {/* CSU Accreditation Document Uploads */}
              <div className="bg-[#EFF9F3] rounded-2xl p-4 space-y-2.5">
                <p className="font-display text-[15px] font-semibold text-[#0A5239]">
                  CSU Accreditation Requirements (Permits &amp; Clearances)
                </p>
                <div className="flex flex-wrap gap-2">
                  {['Business Permit', 'Barangay Clearance', 'Fire Safety Certificate'].map(
                    (docType) => (
                      <label
                        key={docType}
                        className="inline-flex items-center gap-1.5 bg-white border border-[#0F7B55]/30 text-[#0A5239] text-[12px] font-extrabold px-3 py-1.5 rounded-full cursor-pointer hover:bg-[#DDF2E8]"
                      >
                        <SolarIcon name="document-text-bold" size={14} />
                        Attach {docType}
                        <input
                          type="file"
                          accept=".pdf,image/jpeg,image/png"
                          onChange={(e) => handleDocUpload(docType, e)}
                          className="hidden"
                        />
                      </label>
                    )
                  )}
                </div>
                {(editingHouse.docs || []).length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {(editingHouse.docs || []).map((d, i) => (
                      <button
                        key={i}
                        type="button"
                        disabled={!d.url}
                        onClick={() =>
                          api.downloadDocument(d.url, d.name).catch((err) =>
                            setDocumentError(err instanceof Error ? err.message : 'Document download failed.')
                          )
                        }
                        className="inline-flex items-center gap-1.5 bg-white px-3 py-1 rounded-full text-[11px] font-bold text-[#17302A] border border-[#E4EBE7]"
                      >
                        ✓ {d.type}: {d.name} · Open
                      </button>
                    ))}
                  </div>
                )}
                {documentError && <p role="alert" className="text-[12px] font-bold text-[#B91C1C]">{documentError}</p>}
                {requiresReReview && (
                  <p className="rounded-xl border border-[#F2C572] bg-[#FFF8E6] px-3 py-2 text-[12px] font-bold text-[#7A4B00]">
                    Saving these changes will temporarily hide this accredited listing while CSU reviews the updated name, location, or documents. Price and room-availability edits do not require re-review.
                  </p>
                )}
              </div>
            </div>

            {formError && (
              <p className="text-[13px] font-bold text-[#E5484D] bg-[#FFF5F5] px-4 py-3 rounded-2xl">
                {formError}
              </p>
            )}

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setEditingHouse(null)}
                className="px-6 py-3.5 rounded-full bg-white border border-[#E4EBE7] font-display font-semibold text-[#17302A] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="flex-1 px-6 py-3.5 rounded-full bg-[#0F7B55] hover:bg-[#0c6646] text-white font-display font-semibold text-[16px] shadow-md cursor-pointer"
              >
                {saving
                  ? 'Saving...'
                  : isNewApplication
                    ? 'Submit CSU Accreditation Application'
                    : 'Save Changes & Map Location'}
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  // Owner Dashboard
  return (
    <div className="min-h-screen bg-[#FDFBF3] py-5 px-4 pb-20 sm:py-7 sm:px-6">
      <div className="max-w-6xl mx-auto space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBackToStudent}
            className="inline-flex items-center gap-2 text-[14px] font-extrabold text-[#6B7F78] hover:text-[#17302A] cursor-pointer"
          >
            <SolarIcon name="alt-arrow-left-bold" size={18} />
            Student View
          </button>

          <div className="flex items-center gap-2">
            <span className="text-[13px] font-bold text-[#17302A]">
              Signed in as <strong>{user.name}</strong>
            </span>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white border border-[#E4EBE7] text-[12px] font-extrabold text-[#E5484D] cursor-pointer"
            >
              <SolarIcon name="logout-2-bold" size={14} />
              Log out
            </button>
          </div>
        </div>

        <div className="bg-gradient-to-br from-[#14A074] to-[#0A5239] rounded-[28px] p-5 sm:p-7 text-white flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-lg">
          <div>
            <p className="text-[12px] font-extrabold text-[#FFC531] uppercase tracking-wider">
              CSU Boarding House Owner Dashboard
            </p>
            <h1 className="font-display text-[24px] sm:text-[30px] leading-tight font-semibold mt-1">
              Manage Your Properties &amp; CSU Accreditation
            </h1>
            <p className="text-[13px] text-white/90 font-semibold mt-1">
              Update photos, name, rent, room vacancies, and drag your pin on the real Google Map.
            </p>
          </div>
          <button
            type="button"
            onClick={startNewApplication}
            className="w-full sm:w-auto justify-center shrink-0 inline-flex items-center gap-2 bg-[#FFC531] hover:bg-[#ffcf4f] text-[#17302A] font-display font-semibold px-5 py-3.5 rounded-full shadow-md cursor-pointer"
          >
            <SolarIcon name="add-circle-bold" size={20} />
            Apply for CSU Accreditation
          </button>
        </div>

        {saveMessage && (
          <div className="bg-[#DDF2E8] border border-[#0F7B55]/30 text-[#0A5239] rounded-2xl px-4 py-3 text-[13px] font-extrabold">
            {saveMessage}
          </div>
        )}
        {listingActionError && (
          <div role="alert" className="bg-[#FFF5F5] border border-[#FECACA] text-[#B91C1C] rounded-2xl px-4 py-3 text-[13px] font-extrabold">
            {listingActionError}
          </div>
        )}
        {houseLoadError && (
          <div role="alert" className="bg-[#FFF5F5] border border-[#FECACA] text-[#B91C1C] rounded-2xl px-4 py-3 text-[13px] font-extrabold">
            {houseLoadError}
          </div>
        )}

        {loading ? (
          <p className="text-[14px] font-semibold text-[#6B7F78]">Loading your boarding houses...</p>
        ) : houseLoadError ? null : houses.length === 0 ? (
          <div className="bg-white rounded-[24px] p-8 text-center border border-[#E4EBE7]">
            <p className="font-display text-[20px] text-[#17302A]">
              You haven&apos;t registered a boarding house yet
            </p>
            <p className="text-[13px] font-semibold text-[#6B7F78] mt-1">
              Start an application to pin your boarding house on the CSU map and get accredited.
            </p>
            <button
              type="button"
              onClick={startNewApplication}
              className="mt-4 px-6 py-3 rounded-full bg-[#0F7B55] text-white font-display font-semibold cursor-pointer"
            >
              Start CSU Accreditation Application
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {houses.map((h) => {
              const stepIdx = ACCREDITATION_STEPS.indexOf(h.accreditationStatus);
              return (
                <div
                  key={h.id}
                  className="bg-white rounded-[26px] p-4 sm:p-6 border border-[#E4EBE7] shadow-xs space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3.5">
                      <img
                        src={h.photos[0] || getHouseIconAsset(h.iconVariant)}
                        alt={h.name}
                        className="w-18 h-18 rounded-2xl object-cover bg-[#EFF9F3] shrink-0"
                      />
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="font-display text-[20px] font-semibold text-[#17302A]">
                            {h.name}
                          </h2>
                          {h.isDemo && (
                            <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-[#FFF1C7] text-[#7A4B00]">
                              DEMO — NOT VERIFIED
                            </span>
                          )}
                          <span
                            className={`text-[11px] font-extrabold px-2.5 py-0.5 rounded-full ${
                              h.status === 'hidden'
                                ? 'bg-[#E4EBE7] text-[#6B7F78]'
                                : 'bg-[#DDF2E8] text-[#0A5239]'
                            }`}
                          >
                            {h.status === 'hidden' ? 'Hidden from students' : 'Visible to students'}
                          </span>
                          {h.isDemo ? (
                            <span className="text-[11px] font-extrabold text-[#7A4B00]">
                              Sample accreditation state: {h.accreditationStatus}
                            </span>
                          ) : h.accredited ? (
                            <span className="inline-flex items-center gap-1 bg-[#DDF2E8] text-[#0A5239] text-[11px] font-extrabold px-2.5 py-0.5 rounded-full">
                              <SolarIcon name="check-circle-bold" size={13} />
                              CSU Accredited ({h.accreditationRef})
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 bg-[#FFF1C7] text-[#17302A] text-[11px] font-extrabold px-2.5 py-0.5 rounded-full">
                              {h.accreditationStatus}
                            </span>
                          )}
                        </div>
                        <p className="text-[12px] font-semibold text-[#6B7F78] mt-0.5">
                          {h.address} · {formatDistance(h.distanceMeters)} from CSU ·{' '}
                          {formatPeso(h.minPrice)}/mo · {h.availabilityLabel}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => startEditHouse(h)}
                        className="inline-flex items-center justify-center gap-1.5 bg-[#0F7B55] hover:bg-[#0c6646] text-white font-display font-semibold text-[14px] px-4 py-2.5 rounded-full cursor-pointer shrink-0"
                      >
                        <SolarIcon name="pen-new-square-bold" size={16} />
                        Edit Listing
                      </button>
                      <button
                        type="button"
                        disabled={busyHouseId === h.id}
                        onClick={() => handleToggleListing(h)}
                        className="inline-flex items-center justify-center gap-1.5 bg-[#FFF1C7] hover:bg-[#ffe7a0] text-[#17302A] font-display font-semibold text-[13px] px-4 py-2.5 rounded-full cursor-pointer disabled:opacity-60"
                      >
                        {h.status === 'hidden' ? 'Restore Listing' : 'Hide Listing'}
                      </button>
                    </div>
                  </div>

                  {/* Accreditation Status Tracker matching MVP Plan Page 9 */}
                  <div className="bg-[#FDFBF3] rounded-2xl p-3 sm:p-4 border border-[#E4EBE7]">
                    <p className="text-[12px] font-extrabold text-[#6B7F78] mb-3">
                      CSU ACCREDITATION STATUS TRACKER
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {ACCREDITATION_STEPS.map((st, idx) => {
                        const reached =
                          h.accreditationStatus === 'Needs changes'
                            ? idx === 0
                            : stepIdx >= idx;
                        return (
                          <div key={st} className="flex flex-col items-center text-center">
                            <div
                              className={`w-7 h-7 rounded-full flex items-center justify-center text-[12px] font-extrabold ${
                                reached
                                  ? 'bg-[#0F7B55] text-white'
                                  : 'bg-[#E4EBE7] text-[#6B7F78]'
                              }`}
                            >
                              {reached ? '✓' : idx + 1}
                            </div>
                            <span className="text-[11px] font-bold text-[#17302A] mt-1">
                              {st}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    {h.accreditationStatus === 'Needs changes' && (
                      <div className="mt-3 bg-[#FFF5F5] border border-[#FECACA] text-[#B91C1C] rounded-xl px-3 py-2 text-[12px] font-bold">
                        Action requested by CSU Office: {h.adminNotes || 'Please update details and resubmit.'}
                      </div>
                    )}
                    {h.inspectionDate && (
                      <p className="mt-2 text-[12px] font-bold text-[#0A5239]">
                        📅 Inspection scheduled: {h.inspectionDate}
                      </p>
                    )}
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
