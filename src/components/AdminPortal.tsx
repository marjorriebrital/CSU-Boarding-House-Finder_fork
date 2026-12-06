import { useEffect, useState } from 'react';
import { api, setStoredToken } from '../api';
import type { AuthUser, BoardingHouse, ProblemReport } from '../types';
import { formatDistance, formatPeso, getHouseIconAsset } from '../utils/format';
import { SolarIcon } from './SolarIcon';

interface AdminPortalProps {
  user: AuthUser | null;
  onUserChange: (user: AuthUser | null) => void;
  onHousesChanged: () => void;
  onBackToStudent: () => void;
}

export function AdminPortal({
  user,
  onUserChange,
  onHousesChanged,
  onBackToStudent,
}: AdminPortalProps) {
  const [email, setEmail] = useState('admin@carsu.edu.ph');
  const [password, setPassword] = useState('csu2026');
  const [authError, setAuthError] = useState('');

  const [houses, setHouses] = useState<BoardingHouse[]>([]);
  const [reports, setReports] = useState<ProblemReport[]>([]);
  const [loading, setLoading] = useState(false);
  const [notesByHouse, setNotesByHouse] = useState<Record<number, string>>({});
  const [datesByHouse, setDatesByHouse] = useState<Record<number, string>>({});

  const loadApplications = async () => {
    if (!user || user.role !== 'admin') return;
    setLoading(true);
    try {
      const res = await api.getAdminApplications();
      setHouses(res.houses);
      setReports(res.reports);
    } catch {
      setHouses([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?.role === 'admin') loadApplications();
  }, [user?.id, user?.role]);

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    try {
      const res = await api.login(email, password);
      if (res.user.role !== 'admin') {
        setAuthError('This account is not a CSU Accreditation Admin.');
        return;
      }
      setStoredToken(res.token);
      onUserChange(res.user);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Login failed.');
    }
  };

  const handleDecision = async (houseId: number, status: string) => {
    try {
      await api.submitAdminDecision(houseId, {
        status,
        note: notesByHouse[houseId] || `Marked as ${status} by CSU Student Affairs.`,
        inspectionDate: datesByHouse[houseId] || '',
      });
      await loadApplications();
      onHousesChanged();
    } catch {
      // ignore
    }
  };

  if (!user || user.role !== 'admin') {
    return (
      <div className="min-h-screen bg-[#FDFBF3] py-6 px-4">
        <div className="max-w-md mx-auto">
          <button
            type="button"
            onClick={onBackToStudent}
            className="inline-flex items-center gap-2 text-[14px] font-extrabold text-[#6B7F78] hover:text-[#17302A] cursor-pointer mb-4"
          >
            <SolarIcon name="alt-arrow-left-bold" size={18} />
            Back to Student App
          </button>

          <div className="bg-white rounded-[28px] p-6 border border-[#E4EBE7] shadow-sm space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-[#17302A] text-[#FFC531] flex items-center justify-center">
                <SolarIcon name="shield-check-bold" size={24} />
              </div>
              <div>
                <h1 className="font-display text-[22px] font-semibold text-[#17302A]">
                  CSU Accreditation Office
                </h1>
                <p className="text-[12px] font-semibold text-[#6B7F78]">
                  Official Caraga State University Housing Verification Panel
                </p>
              </div>
            </div>

            <form onSubmit={handleAdminLogin} className="space-y-3">
              <div>
                <label className="block text-[12px] font-extrabold text-[#6B7F78] mb-1">
                  CSU Admin Email
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full border border-[#E4EBE7] rounded-xl px-3.5 py-2.5 text-[14px] font-semibold"
                />
              </div>
              <div>
                <label className="block text-[12px] font-extrabold text-[#6B7F78] mb-1">
                  Password
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full border border-[#E4EBE7] rounded-xl px-3.5 py-2.5 text-[14px] font-semibold"
                />
              </div>
              {authError && (
                <p className="text-[12px] font-bold text-[#E5484D]">{authError}</p>
              )}
              <button
                type="submit"
                className="w-full bg-[#17302A] hover:bg-[#0F7B55] text-white font-display font-semibold text-[16px] py-3.5 rounded-full shadow cursor-pointer transition"
              >
                Sign In as CSU Accreditation Admin
              </button>
            </form>
            <p className="text-[11px] font-semibold text-[#6B7F78] text-center">
              Demo credentials pre-filled: <code>admin@carsu.edu.ph</code> / <code>csu2026</code>
            </p>
          </div>
        </div>
      </div>
    );
  }

  const pendingCount = houses.filter((h) => !h.accredited).length;
  const accreditedCount = houses.filter((h) => h.accredited).length;

  return (
    <div className="min-h-screen bg-[#FDFBF3] py-6 px-4 pb-16">
      <div className="max-w-5xl mx-auto space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBackToStudent}
            className="inline-flex items-center gap-2 text-[14px] font-extrabold text-[#6B7F78] hover:text-[#17302A] cursor-pointer"
          >
            <SolarIcon name="alt-arrow-left-bold" size={18} />
            Back to Student App
          </button>

          <button
            type="button"
            onClick={async () => {
              await api.logout().catch(() => {});
              setStoredToken('');
              onUserChange(null);
            }}
            className="px-3.5 py-1.5 rounded-full bg-white border border-[#E4EBE7] text-[12px] font-extrabold text-[#E5484D] cursor-pointer"
          >
            Log out Admin
          </button>
        </div>

        <div className="bg-[#17302A] text-white rounded-[28px] p-6 grid grid-cols-1 md:grid-cols-4 gap-4 items-center">
          <div className="md:col-span-2">
            <p className="text-[12px] font-extrabold text-[#FFC531] uppercase">
              CSU Office of Student Affairs
            </p>
            <h1 className="font-display text-[26px] font-semibold">
              Accreditation Review Panel
            </h1>
            <p className="text-[13px] text-white/80 font-semibold mt-0.5">
              Only approved houses receive the CSU Accredited badge and appear to students.
            </p>
          </div>
          <div className="bg-white/10 rounded-2xl p-3.5 text-center">
            <p className="font-display text-[28px] text-[#FFC531]">{pendingCount}</p>
            <p className="text-[12px] font-bold">Pending Applications</p>
          </div>
          <div className="bg-white/10 rounded-2xl p-3.5 text-center">
            <p className="font-display text-[28px] text-[#4ADE80]">{accreditedCount}</p>
            <p className="text-[12px] font-bold">Official Accredited</p>
          </div>
        </div>

        {/* Applications List */}
        {loading ? (
          <p className="text-[14px] font-semibold text-[#6B7F78]">Loading applications...</p>
        ) : (
          <div className="space-y-4">
            {houses.map((h) => (
              <div
                key={h.id}
                className={`bg-white rounded-[24px] p-5 border-2 shadow-xs space-y-3 ${
                  !h.accredited ? 'border-[#FFC531]' : 'border-[#E4EBE7]'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <img
                      src={h.photos[0] || getHouseIconAsset(h.iconVariant)}
                      alt={h.name}
                      className="w-16 h-16 rounded-2xl object-cover bg-[#EFF9F3]"
                    />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="font-display text-[19px] font-semibold text-[#17302A]">
                          {h.name}
                        </h2>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${
                            h.accredited
                              ? 'bg-[#DDF2E8] text-[#0A5239]'
                              : 'bg-[#FFF1C7] text-[#17302A]'
                          }`}
                        >
                          {h.accreditationStatus}
                          {h.accreditationRef ? ` · ${h.accreditationRef}` : ''}
                        </span>
                      </div>
                      <p className="text-[12px] font-semibold text-[#6B7F78]">
                        Owner: {h.ownerName} ({h.contactNumber}) · {h.address} ·{' '}
                        {formatDistance(h.distanceMeters)} · From {formatPeso(h.minPrice)}/mo
                      </p>
                    </div>
                  </div>
                </div>

                {/* Documents */}
                {h.docs && h.docs.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {h.docs.map((d, i) => (
                      <span
                        key={i}
                        className="bg-[#EFF9F3] text-[#0A5239] text-[11px] font-bold px-3 py-1 rounded-full"
                      >
                        📄 {d.type}: {d.name}
                      </span>
                    ))}
                  </div>
                )}

                {/* Decision Controls */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  <input
                    type="text"
                    value={notesByHouse[h.id] ?? ''}
                    onChange={(e) =>
                      setNotesByHouse((prev) => ({ ...prev, [h.id]: e.target.value }))
                    }
                    placeholder="Reviewer note (e.g. Fire exit checked / Missing permit)"
                    className="border border-[#E4EBE7] rounded-xl px-3 py-2 text-[13px] font-semibold"
                  />
                  <input
                    type="text"
                    value={datesByHouse[h.id] ?? h.inspectionDate ?? ''}
                    onChange={(e) =>
                      setDatesByHouse((prev) => ({ ...prev, [h.id]: e.target.value }))
                    }
                    placeholder="Inspection date (e.g. Dec 12, 2026 9:00 AM)"
                    className="border border-[#E4EBE7] rounded-xl px-3 py-2 text-[13px] font-semibold"
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleDecision(h.id, 'Under review')}
                    className="px-3.5 py-2 rounded-full bg-[#EFF9F3] text-[#0A5239] text-[12px] font-extrabold cursor-pointer"
                  >
                    Mark Under Review
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDecision(h.id, 'Inspection scheduled')}
                    className="px-3.5 py-2 rounded-full bg-[#FFF1C7] text-[#17302A] text-[12px] font-extrabold cursor-pointer"
                  >
                    Schedule Inspection
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDecision(h.id, 'Needs changes')}
                    className="px-3.5 py-2 rounded-full bg-[#FFE4E6] text-[#B91C1C] text-[12px] font-extrabold cursor-pointer"
                  >
                    Request Changes
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDecision(h.id, 'Accredited')}
                    className="px-4 py-2 rounded-full bg-[#0F7B55] text-white text-[12px] font-extrabold cursor-pointer shadow-xs"
                  >
                    ✓ Approve &amp; Grant CSU Accredited Badge
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Flagged Problem Reports */}
        {reports.length > 0 && (
          <div className="bg-white rounded-[24px] p-5 border border-[#E4EBE7] space-y-3">
            <h2 className="font-display text-[19px] font-semibold text-[#17302A]">
              Student Problem Reports ({reports.length})
            </h2>
            <div className="space-y-2">
              {reports.map((r) => (
                <div
                  key={r.id}
                  className="p-3 rounded-xl bg-[#FFF5F5] border border-[#FECACA] text-[13px]"
                >
                  <p className="font-extrabold text-[#17302A]">
                    {r.house_name} — {r.reason}
                  </p>
                  {r.details && <p className="text-[#6B7F78] font-semibold">{r.details}</p>}
                  <p className="text-[11px] font-bold text-[#6B7F78] mt-1">
                    Reported by {r.reporter_name} · {r.created_at}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
